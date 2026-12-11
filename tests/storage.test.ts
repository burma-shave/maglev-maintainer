import assert from "node:assert/strict";
import { lstat, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { Storage, scopedChild, lockPaths, temporarySibling, checkoutStagingPrefix, stagedCheckout, incompleteCheckoutMarker, benchContextPath } from "../extensions/storage.ts";
import { DEFAULT_MAINTAINER_ROOT, resolveMaintainerRoot } from "../extensions/identity.ts";
import { MAINTAINER_ROOT, BENCH_CHECKOUTS_DIR, COMPANION_REPOS_DIR } from "../extensions/paths.ts";

test("storage derives conventional paths from the existing root resolver", async () => {
	assert.equal(resolveMaintainerRoot({}), DEFAULT_MAINTAINER_ROOT);
	const configured = new Storage(resolveMaintainerRoot({ MAGLEV_MAINTAINER_ROOT: "/custom/root" }));
	assert.equal(configured.checkoutRoot, "/custom/root/checkouts");
	assert.equal(configured.companionRepoRoot, "/custom/root/companion-repos");
	assert.equal(configured.legacySourceRoot, "/custom/root/runtimes/source");
	const storage = new Storage();
	assert.equal(storage.root, MAINTAINER_ROOT);
	assert.equal(storage.checkoutRoot, BENCH_CHECKOUTS_DIR);
	assert.equal(storage.companionRepoRoot, COMPANION_REPOS_DIR);
	const temp = await mkdtemp(join(tmpdir(), "storage-"));
	try {
		const isolated = new Storage(join(temp, "missing"));
		assert.equal(isolated.checkoutRoot, join(temp, "missing", "checkouts"));
		assert.equal(isolated.companionRepoRoot, join(temp, "missing", "companion-repos"));
		assert.equal(isolated.legacySourceRoot, join(temp, "missing", "runtimes", "source"));
		assert.deepEqual(await readdir(temp), []);
		await assert.rejects(lstat(isolated.root), { code: "ENOENT" });
	} finally { await rm(temp, { recursive: true, force: true }); }
});

test("complete managed layout preserves conventional locations at alternate roots without writes", async () => {
	const temp = await mkdtemp(join(tmpdir(), "storage-layout-"));
	try {
		for (const root of [join(temp, "missing"), join(temp, "alternate", "root")]) {
			const storage = new Storage(root);
			for (const [key, relative] of Object.entries({ stateDir: "state", snapshotFile: "state/github-snapshot.json", decisionsFile: "state/decisions.json", pendingWorkFile: "state/pending-work.json", checkoutRoot: "checkouts", companionRepoRoot: "companion-repos", benchStateDir: "benches", pendingContextDir: "pending-work/context", runtimeDir: "runtimes", legacySourceRoot: "runtimes/source", scriptsDir: "scripts", plansDir: "plans", maglevPath: "checkouts/maglev" })) {
				assert.equal(storage[key], join(root, relative));
			}
			for (const id of ["pr-42", "branch-feature-123456abcdef"]) {
				assert.deepEqual(storage.bench(id), { directory: join(root, "benches", id), checkout: join(root, "checkouts", id), definition: join(root, "benches", id, "bench.json"), reports: join(root, "benches", id, "reports") });
			}
			assert.equal(storage.companion("maglev.wiki"), join(root, "companion-repos/maglev.wiki"));
			assert.equal(storage.legacySource("2.5.0"), join(root, "runtimes/source/oba-2.5.0"));
			const contributionId = "contribution-12345678-1234-1234-1234-123456789abc";
			assert.deepEqual(storage.contribution(contributionId), { directory: join(root, "pending-work/context", contributionId), note: join(root, "pending-work/context", contributionId, "contribution.md") });
			for (const id of ["legacy", "maglev-123456abcdef"]) {
				assert.deepEqual(storage.runtime(id), { directory: join(root, "runtimes", id), manifest: join(root, "runtimes", id, "runtime.json"), compose: join(root, "runtimes", id, "compose.json"), config: join(root, "runtimes", id, "config.json"), log: join(root, "runtimes", id, "runtime.log") });
			}
			await assert.rejects(lstat(root), { code: "ENOENT" });
		}
		assert.deepEqual(await readdir(temp), []);
	} finally { await rm(temp, { recursive: true, force: true }); }
});

test("resource and child resolvers reject escaping inputs without provisioning", async () => {
	const temp = await mkdtemp(join(tmpdir(), "storage-scope-"));
	try {
		const storage = new Storage(join(temp, "missing"));
		for (const value of ["/outside", "../outside", "a/../../outside", "", "..", "a\\outside", "a\0b"]) {
			for (const resolveResource of [id => storage.bench(id), id => storage.companion(id), id => storage.legacySource(id), id => storage.contribution(id), id => storage.runtime(id)]) assert.throws(() => resolveResource(value));
			assert.throws(() => scopedChild(storage.plansDir, value));
		}
		assert.throws(() => storage.companion("oba-java")); // aliases belong to workflow selection
		assert.equal(scopedChild(storage.plansDir, "nested/report.md"), join(storage.plansDir, "nested/report.md"));
		assert.equal(storage.benchContext("pr-42", "abc-123"), join(storage.bench("pr-42").directory, "context-abc-123.md"));
		assert.deepEqual(lockPaths(storage.decisionsFile), { directory: `${storage.decisionsFile}.lock`, owner: `${storage.decisionsFile}.lock/owner.json` });
		assert.equal(temporarySibling(storage.pendingWorkFile, "abc-123"), `${storage.pendingWorkFile}.abc-123.tmp`);
		assert.equal(checkoutStagingPrefix(storage.maglevPath), join(storage.checkoutRoot, ".checkout-clone-"));
		assert.equal(stagedCheckout("/stage"), "/stage/checkout");
		assert.equal(incompleteCheckoutMarker(storage.maglevPath), join(storage.maglevPath, ".checkout-incomplete"));
		assert.throws(() => temporarySibling(storage.pendingWorkFile, "../escape"));
		assert.throws(() => benchContextPath(storage.bench("pr-42").directory, "/escape"));
		assert.deepEqual(await readdir(temp), []);
	} finally { await rm(temp, { recursive: true, force: true }); }
});

test("explicit provisioning creates ancestors, preserves contents, and never creates repository destinations", async () => {
	const temp = await mkdtemp(join(tmpdir(), "storage-"));
	try {
		const storage = new Storage(join(temp, "missing", "root"));
		await storage.ensureDirectory(storage.checkoutRoot);
		assert.deepEqual(await readdir(storage.checkoutRoot), []);
		await writeFile(join(storage.checkoutRoot, "keep"), "local");
		await storage.ensureDirectory(storage.checkoutRoot);
		assert.deepEqual(await readdir(storage.checkoutRoot), ["keep"]);
		await storage.ensureDirectory(storage.legacySourceRoot);
		assert.deepEqual(await readdir(storage.legacySourceRoot), []);
		await assert.rejects(storage.ensureDirectory(join(storage.checkoutRoot, "maglev")), /Not a managed repository parent/);
		await writeFile(storage.companionRepoRoot, "blocked");
		await assert.rejects(storage.ensureDirectory(storage.companionRepoRoot), /Could not provision managed directory/);
		const blocked = new Storage(join(storage.companionRepoRoot, "nested"));
		await assert.rejects(blocked.ensureDirectory(blocked.checkoutRoot), /Could not provision managed directory/);
	} finally { await rm(temp, { recursive: true, force: true }); }
});
