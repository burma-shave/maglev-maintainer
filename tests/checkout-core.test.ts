import assert from "node:assert/strict";
import { chmod, mkdir, mkdtemp, readFile, readdir, rename, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { nativeFilesystem } from "../extensions/storage-filesystem.ts";
import { checkoutCore, cloneCommand, executeCheckout } from "../extensions/checkout-core.ts";

const url = "https://github.com/OneBusAway/maglev.git";

test("both clone backends forward structured flags and local sharing", () => {
	const options = { depth: 1, branch: "v1.2", noCheckout: true };
	const flags = ["--config", "core.sharedRepository=group", "--depth", "1", "--branch", "v1.2", "--no-checkout"];
	assert.deepEqual(cloneCommand(url, "/target", options), { command: "git", args: ["clone", ...flags, "--", url, "/target"] });
	assert.deepEqual(cloneCommand(url, "/target", { ...options, backend: "gh" }), { command: "gh", args: ["repo", "clone", url, "/target", "--", ...flags] });
	for (const invalid of [{ depth: 0 }, { branch: "--bad" }]) assert.throws(() => cloneCommand(url, "/target", invalid));
	assert.throws(() => cloneCommand("--bad", "/target"));
});

test("local clone persists group sharing before staged preparation and after publication", async () => {
	const temp = await mkdtemp(join(tmpdir(), "checkout-sharing-"));
	try {
		const source = join(temp, "source");
		await fixture(source);
		let prepared = false;
		const destination = join(temp, "destination");
		const result = await checkoutCore({ destination, url: source, apply: true, prepare: async (staged) => {
			assert.notEqual(staged, destination);
			assert.equal(await git(["-C", staged, "config", "--local", "--get", "core.sharedRepository"]), "group");
			prepared = true;
		} });
		assert.equal(result.outcome, "created", result.errors.join());
		assert.equal(prepared, true);
		assert.equal(await git(["-C", destination, "config", "--local", "--get", "core.sharedRepository"]), "group");
	} finally { await rm(temp, { recursive: true, force: true }); }
});
async function git(args: string[]) {
	const result = await executeCheckout("git", args);
	assert.equal(result.ok, true, result.stderr);
	return result.stdout.trim();
}

async function fixture(path: string) {
	await git(["init", "--initial-branch=main", path]);
	await git(["-C", path, "config", "user.email", "test@example.com"]);
	await git(["-C", path, "config", "user.name", "Test"]);
	await git(["-C", path, "remote", "add", "origin", url]);
	await writeFile(join(path, "tracked"), "original");
	await git(["-C", path, "add", "."]);
	await git(["-C", path, "commit", "-m", "initial"]);
}

test("existing checkout inspection preserves work and config and refuses unusable destinations", async () => {
	const temp = await mkdtemp(join(tmpdir(), "checkout-existing-"));
	try {
		const destination = join(temp, "repo");
		await fixture(destination);
		await writeFile(join(destination, "tracked"), "dirty");
		const config = await readFile(join(destination, ".git", "config"), "utf8");
		const result = await checkoutCore({ destination, url, apply: true });
		assert.equal(result.outcome, "existing");
		assert.equal(result.ready, true);
		assert.equal(await readFile(join(destination, "tracked"), "utf8"), "dirty");
		assert.equal(await readFile(join(destination, ".git", "config"), "utf8"), config);
		const file = join(temp, "file");
		await writeFile(file, "keep");
		const empty = join(temp, "empty");
		await mkdir(empty);
		const nested = join(destination, "nested");
		await mkdir(nested);
		for (const path of [file, empty, nested]) {
			const refused = await checkoutCore({ destination: path, url, apply: true });
			assert.equal(refused.outcome, "refused");
		}
		const wrong = await checkoutCore({ destination, url: "https://github.com/other/repo.git", apply: true });
		assert.match(wrong.errors.join(), /expected origin/);
		assert.equal(await readFile(file, "utf8"), "keep");
		assert.deepEqual(await readdir(empty), []);
		assert.equal(await readFile(join(destination, ".git", "config"), "utf8"), config);
	} finally { await rm(temp, { recursive: true, force: true }); }
});
test("preparation only runs on staged new clones; failures remove only owned staging", async () => {
	const temp = await mkdtemp(join(tmpdir(), "checkout-failures-"));
	try {
		const source = join(temp, "source");
		await fixture(source);
		const unrelated = join(temp, ".checkout-clone-unrelated");
		await mkdir(unrelated);
		await writeFile(join(unrelated, "keep"), "keep");
		for (const failure of ["clone", "sharing", "prepare"]) {
			const destination = join(temp, failure);
			let prepared = false;
			const execute = async (command: string, args: string[]) => {
				if (failure === "clone" && args[0] === "clone") return { ok: false, stdout: "", stderr: "clone rejected" };
				if (failure === "sharing" && args.includes("--local")) return { ok: false, stdout: "", stderr: "configuration denied" };
				return executeCheckout(command, args);
			};
			const result = await checkoutCore({ destination, url: source, apply: true, prepare: async () => {
				prepared = true;
				throw new Error("preparation rejected");
			} }, { execute });
			assert.equal(result.outcome, "refused");
			assert.equal(result.ready, false);
			assert.equal(prepared, failure === "prepare");
			assert.deepEqual((await readdir(temp)).sort(), [".checkout-clone-unrelated", "source"]);
		}
		let prepared = false;
		const existing = await checkoutCore({ destination: source, url, apply: true, prepare: async () => { prepared = true; } });
		assert.equal(existing.outcome, "existing");
		assert.equal(prepared, false);
		assert.equal(await readFile(join(unrelated, "keep"), "utf8"), "keep");
	} finally { await rm(temp, { recursive: true, force: true }); }
});

test("publication preserves competing empty/populated targets and partial destinations", async () => {
	const temp = await mkdtemp(join(tmpdir(), "checkout-publication-"));
	try {
		const source = join(temp, "source");
		await fixture(source);
		for (const populated of [false, true]) {
			const destination = join(temp, populated ? "populated" : "empty");
			const result = await checkoutCore({ destination, url: source, apply: true, prepare: async () => {
				await mkdir(destination);
				if (populated) await writeFile(join(destination, "keep"), "competing");
			} });
			assert.equal(result.outcome, "refused");
			assert.match(result.errors.join(), /Target appeared/);
			assert.deepEqual(await readdir(destination), populated ? ["keep"] : []);
		}
		const successful = join(temp, "successful");
		let reserved = false;
		const publicationFs = {
			...nativeFilesystem,
			mkdir: (async (path, options) => {
				if (path === successful) {
					assert.equal(options, undefined, "reserve with native cooperative defaults");
					reserved = true;
				}
				return nativeFilesystem.mkdir(path, options);
			}) as typeof nativeFilesystem.mkdir,
			chmod: async () => { assert.fail("publication must not reset inherited permissions"); },
		};
		const published = await checkoutCore({ destination: successful, url: source, apply: true, prepare: async (staged) => { await chmod(staged, 0o700); } }, { fs: publicationFs });
		assert.equal(published.outcome, "created", published.errors.join());
		assert.equal(reserved, true);
		const partial = join(temp, "partial");
		let moved = 0;
		const result = await checkoutCore({ destination: partial, url: source, apply: true }, { moveEntry: async (from, to) => {
			if (moved++) throw new Error("injected publication failure");
			await rename(from, to);
		} });
		assert.equal(result.ready, false);
		assert.match(result.errors.join(), /Partial destination .*partial preserved/);
		const contents = await readdir(partial);
		assert.equal(contents.length, 2);
		assert.ok(contents.includes(".checkout-incomplete"));
		const retry = await checkoutCore({ destination: partial, url: source, apply: true });
		// A partially published Git directory alone is not a complete checkout.
		assert.equal(retry.outcome, "refused");
		assert.deepEqual(await readdir(partial), contents);
		assert.equal((await readdir(temp)).some((entry) => entry.startsWith(".checkout-clone-")), false);
	} finally { await rm(temp, { recursive: true, force: true }); }
});

test("trust/configuration failures are reported without global or existing-repository changes", async () => {
	const temp = await mkdtemp(join(tmpdir(), "checkout-trust-"));
	try {
		const destination = join(temp, "existing");
		await fixture(destination);
		const config = await readFile(join(destination, ".git", "config"), "utf8");
		const before = await stat(destination);
		for (const failure of ["trust", "configuration"]) {
			const calls: string[][] = [];
			const result = await checkoutCore({ destination, url, apply: true }, { execute: async (command, args) => {
				calls.push(args);
				if (failure === "trust" || args.includes("config")) return { ok: false, stdout: "", stderr: failure === "trust" ? "fatal: detected dubious ownership; configure safe.directory explicitly" : "configuration access denied" };
				return executeCheckout(command, args);
			} });
			assert.equal(result.ready, false);
			assert.match(result.errors.join(), failure === "trust" ? /dubious ownership/ : /configuration access denied/);
			assert.ok(calls.every((args) => args.includes("--show-toplevel") || args.includes("--get")));
			assert.ok(calls.every((args) => !args.includes("--global") && !args.includes("-c")));
		}
		assert.equal(await readFile(join(destination, ".git", "config"), "utf8"), config);
		const after = await stat(destination);
		assert.deepEqual([after.mode, after.uid, after.gid], [before.mode, before.uid, before.gid]);
	} finally { await rm(temp, { recursive: true, force: true }); }
});

test("root-independent plans are read-only and applied core refuses a missing parent", async () => {
	const temp = await mkdtemp(join(tmpdir(), "checkout-core-"));
	try {
		const destination = join(temp, "missing", "repository");
		const execute = async () => { throw new Error("must not execute"); };
		const planned = await checkoutCore({ destination, url }, { execute });
		assert.equal(planned.outcome, "missing");
		assert.equal(planned.ready, false);
		const applied = await checkoutCore({ destination, url, apply: true }, { execute });
		assert.equal(applied.outcome, "refused");
		assert.match(applied.errors.join(), /ENOENT/);
		assert.deepEqual(await readdir(temp), []);
	} finally { await rm(temp, { recursive: true, force: true }); }
});
