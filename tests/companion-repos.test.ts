import assert from "node:assert/strict";
import { Storage } from "../extensions/storage.ts";
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { formatCompanionReposReport, resolveCompanionRepos } from "../extensions/companion-repos.ts";
import { executeCheckout } from "../extensions/checkout-core.ts";

async function fixture(t: { after: (fn: () => Promise<void>) => void }) {
	const root = await mkdtemp(join(tmpdir(), "companion-test-"));
	t.after(() => rm(root, { recursive: true, force: true }));
	const source = join(root, "source");
	const git = async (args: string[]) => {
		const result = await executeCheckout("git", args);
		assert.equal(result.ok, true, result.stderr);
		return result.stdout.trim();
	};
	await git(["init", "--initial-branch=main", source]);
	await git(["-C", source, "config", "user.name", "Test"]);
	await git(["-C", source, "config", "user.email", "test@example.com"]);
	await writeFile(join(source, "tracked"), "original");
	await git(["-C", source, "add", "."]);
	await git(["-C", source, "commit", "-m", "initial"]);
	const calls: string[][] = [];
	const runGit = async (args: string[]) => {
		calls.push(args);
		if (args[0] === "clone") {
			const result = await executeCheckout("git", args.map((arg) => arg.startsWith("https://github.com/") ? `file://${source}` : arg));
			if (result.ok) await git(["-C", args.at(-1)!, "config", "remote.origin.url", args.at(-2)!]);
			return result;
		}
		// Workflow updates are recorded, not sent to a network remote.
		if (args[2] === "pull" || args[2] === "fetch") return { ok: true, stdout: "", stderr: "" };
		return executeCheckout("git", args);
	};
	return { root, source, calls, runGit, git, options: { storage: new Storage(root), companionReposDir: join(root, "companion-repos") } };
}

test("companion resolution creates shallow shared checkouts and retains clean reference updates", async (t) => {
	const f = await fixture(t);
	const result = await resolveCompanionRepos({ repos: ["js-sdk"] }, f.options, { runGit: f.runGit });
	assert.equal(result.ok, true, JSON.stringify(result));
	const repo = result.repos[0];
	assert.equal(repo.path, join(f.options.companionReposDir, "js-sdk"));
	assert.equal(repo.source, "maintainer-root");
	assert.equal(repo.cloned, true);
	assert.equal(repo.updated, true);
	const clone = f.calls.find((args) => args[0] === "clone")!;
	assert.deepEqual(clone.slice(1, 5), ["--config", "core.sharedRepository=group", "--depth", "1"]);
	assert.equal(await f.git(["-C", repo.path, "config", "--local", "--get", "core.sharedRepository"]), "group");
	assert.equal(await f.git(["-C", repo.path, "rev-parse", "--is-shallow-repository"]), "true");
	assert.ok(f.calls.some((args) => args.join(" ").includes("pull --ff-only --quiet origin main")));
});

test("companion alias reuses one canonical checkout and external workspace is untouched", async (t) => {
	const f = await fixture(t);
	const external = join(f.root, "external");
	await mkdir(external);
	await writeFile(join(external, "keep"), "external work");
	const previous = process.env.OBA_WORKSPACE;
	process.env.OBA_WORKSPACE = external;
	t.after(() => { if (previous === undefined) delete process.env.OBA_WORKSPACE; else process.env.OBA_WORKSPACE = previous; });
	const options = { ...f.options, obaWorkspace: external };
	const result = await resolveCompanionRepos({ repos: ["oba-java", "onebusaway-application-modules"] }, options, { runGit: f.runGit });
	assert.equal(result.ok, true, JSON.stringify(result));
	assert.equal(result.repos[0].inputName, "oba-java");
	assert.equal(result.repos[0].path, result.repos[1].path);
	assert.equal(result.repos[1].cloned, false);
	assert.equal(result.repos[0].path, join(f.options.companionReposDir, "onebusaway-application-modules"));
	assert.equal(f.calls.filter((args) => args[0] === "clone").length, 1);
	assert.deepEqual(await readdir(external), ["keep"]);
	assert.equal(await readFile(join(external, "keep"), "utf8"), "external work");
});

test("dirty reference repos are preserved and not pulled", async (t) => {
	const f = await fixture(t);
	const created = await resolveCompanionRepos({ repos: ["wayfinder"] }, f.options, { runGit: f.runGit });
	const path = created.repos[0].path;
	await writeFile(join(path, "tracked"), "local work");
	f.calls.length = 0;
	const result = await resolveCompanionRepos({ repos: ["wayfinder"] }, f.options, { runGit: f.runGit });
	assert.equal(result.ok, true);
	assert.equal(result.repos[0].dirty, true);
	assert.equal(f.calls.some((args) => args.includes("pull") || args[0] === "clone"), false);
	assert.match(formatCompanionReposReport(result), /warning: Reference repo wayfinder has local changes/);
	assert.equal(await readFile(join(path, "tracked"), "utf8"), "local work");
});

test("companion caller authorizes creation; post-resolution update conditions remain workflow-owned", async () => {
	for (const scenario of [
		{ name: "js-sdk", branch: "master", pull: true },
		{ name: "js-sdk", branch: "topic", pull: false },
		{ name: "js-sdk", branch: "", pull: false },
		{ name: "maglev.wiki", branch: "main", pull: false },
	] as const) {
		const calls: string[][] = [];
		let authorized = false;
		const result = await resolveCompanionRepos({ repos: [scenario.name] }, { storage: new Storage("/isolated") }, {
			checkoutManager: { checkoutCompanionRepo: async (name, options) => {
				assert.equal(name, scenario.name);
				authorized = options?.apply === true;
				return { path: `/isolated/companion-repos/${name}`, url: "unused", outcome: "existing", ok: true, ready: true, errors: [] };
			} },
			runGit: async (args) => {
				calls.push(args);
				const stdout = args[2] === "symbolic-ref" ? scenario.branch : args[2] === "rev-list" ? "0 2" : args[2] === "status" ? "" : "head";
				return { ok: true, stdout, stderr: "" };
			},
		});
		assert.equal(authorized, true);
		assert.equal(result.ok, true);
		assert.equal(calls.some((args) => args[2] === "pull"), scenario.pull);
		assert.equal(calls.some((args) => args[0] === "clone"), false);
		if (scenario.name === "maglev.wiki") assert.match(result.repos[0].anomalies[0].message, /ahead: 0, behind: 2/);
	}
});

test("creation failures stop companion updates and report the manager error", async () => {
	const result = await resolveCompanionRepos({ repos: ["js-sdk"] }, { storage: new Storage("/isolated") }, {
		checkoutManager: { checkoutCompanionRepo: async () => ({ path: "/isolated/companion-repos/js-sdk", url: "unused", outcome: "refused", ok: false, ready: false, errors: ["configuration denied"] }) },
		runGit: async () => { throw new Error("must not update an unavailable checkout"); },
	});
	assert.equal(result.ok, false);
	assert.match(result.repos[0].anomalies[0].message, /configuration denied/);
});

test("editable wiki is created but never automatically pulled", async (t) => {
	const f = await fixture(t);
	const result = await resolveCompanionRepos({ repos: ["maglev.wiki"] }, f.options, { runGit: f.runGit });
	assert.equal(result.ok, true, JSON.stringify(result));
	assert.equal(result.repos[0].cloned, true);
	assert.equal(result.repos[0].updated, false);
	assert.ok(f.calls.some((args) => args[2] === "fetch"));
	assert.equal(f.calls.some((args) => args[2] === "pull"), false);
});
