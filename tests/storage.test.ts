import assert from "node:assert/strict";
import { lstat, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { Storage } from "../extensions/storage.ts";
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
