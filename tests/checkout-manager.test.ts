import assert from "node:assert/strict";
import { mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { CheckoutManager, LEGACY_URL, MAGLEV_URL } from "../extensions/checkout-manager.ts";
import type { CheckoutRequest } from "../extensions/checkout-core.ts";
import { Storage } from "../extensions/storage.ts";

test("manager derives all four conventional paths and structured clone policies", async () => {
	const temp = await mkdtemp(join(tmpdir(), "checkout-manager-"));
	try {
		const requests: CheckoutRequest[] = [];
		const storage = new Storage(join(temp, "root"));
		const manager = new CheckoutManager(storage, { core: async (request) => {
			requests.push(request);
			return { path: request.destination, url: request.url, outcome: "missing", ok: true, ready: false, errors: [] };
		} });
		await manager.checkoutMaglev();
		await manager.checkoutBench("pr-123");
		await manager.checkoutCompanionRepo("wayfinder");
		await manager.checkoutLegacySource("2.6.0");
		assert.deepEqual(requests.map((r) => [r.destination, r.url, r.clone]), [
			[join(storage.checkoutRoot, "maglev"), MAGLEV_URL, undefined],
			[join(storage.checkoutRoot, "pr-123"), MAGLEV_URL, { backend: "gh" }],
			[join(storage.companionRepoRoot, "wayfinder"), "https://github.com/onebusaway/wayfinder.git", { depth: 1 }],
			[join(storage.legacySourceRoot, "oba-2.6.0"), LEGACY_URL, { depth: 1, branch: "v2.6.0" }],
		]);
		assert.deepEqual(await readdir(temp), []);
	} finally { await rm(temp, { recursive: true, force: true }); }
});

test("manager provisions only authorized missing targets and stops on storage errors", async () => {
	const temp = await mkdtemp(join(tmpdir(), "checkout-provision-"));
	try {
		const storage = new Storage(join(temp, "root"));
		const calls: string[] = [];
		const ensure = storage.ensureDirectory.bind(storage);
		storage.ensureDirectory = async (path) => { calls.push(path); await ensure(path); };
		let coreCalls = 0;
		const manager = new CheckoutManager(storage, { core: async (r) => {
			coreCalls++;
			return { path: r.destination, url: r.url, outcome: "missing", ok: true, ready: false, errors: [] };
		} });
		await manager.checkoutMaglev();
		assert.deepEqual(calls, []);
		assert.deepEqual(await readdir(temp), []);
		await manager.checkoutMaglev({ apply: true });
		assert.deepEqual(calls, [storage.checkoutRoot]);
		assert.deepEqual(await readdir(storage.checkoutRoot), []);
		await mkdir(manager.maglevPath);
		await manager.checkoutMaglev({ apply: true });
		assert.equal(calls.length, 1);
		storage.ensureDirectory = async () => { throw new Error("injected storage denial"); };
		const before = coreCalls;
		const failed = await manager.checkoutLegacySource("2.6.0", { apply: true });
		assert.equal(failed.ready, false);
		assert.match(failed.errors.join(), /storage denial/);
		assert.equal(coreCalls, before);
		// Real core reuse invokes only inspection, never update or config writes.
		const commands: string[][] = [];
		const inspecting = new CheckoutManager(storage, { execute: async (_cmd, args) => {
			commands.push(args);
			return { ok: true, stdout: args.includes("--show-toplevel") ? manager.maglevPath : MAGLEV_URL, stderr: "" };
		} });
		assert.equal((await inspecting.checkoutMaglev({ apply: true })).outcome, "existing");
		assert.deepEqual(commands.map((args) => args.slice(2)), [
			["rev-parse", "--show-toplevel"],
			["config", "--get", "remote.origin.url"],
			["rev-parse", "--verify", "HEAD^{commit}"],
			["status", "--porcelain", "--untracked-files=all"],
			["symbolic-ref", "--short", "HEAD"],
		]);
	} finally { await rm(temp, { recursive: true, force: true }); }
});

test("manager reuses canonical aliases/URLs and rejects unsafe identifiers", async () => {
	const manager = new CheckoutManager(new Storage("/isolated"));
	const alias = await manager.checkoutCompanionRepo("oba-java");
	const canonical = await manager.checkoutCompanionRepo("onebusaway-application-modules");
	const byUrl = await manager.checkoutCompanionRepo(canonical.url);
	assert.equal(alias.path, canonical.path);
	assert.equal(byUrl.path, canonical.path);
	assert.equal(alias.path, "/isolated/companion-repos/onebusaway-application-modules");
	for (const id of ["../escape", "pr-0", "arbitrary"]) assert.throws(() => manager.checkoutBench(id), /Invalid Bench ID/);
	for (const version of ["../escape", "-bad", "1/2"]) assert.throws(() => manager.checkoutLegacySource(version), /Invalid legacy source version/);
	assert.throws(() => manager.checkoutCompanionRepo("unknown"), /Unknown companion/);
});
