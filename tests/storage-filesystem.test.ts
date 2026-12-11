import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { nativeFilesystem as fs } from "../extensions/storage-filesystem.ts";
import { Storage } from "../extensions/storage.ts";

test("native adapter preserves errors, exclusive handles, modes, reads and moves", async () => {
	const temp = await mkdtemp(join(tmpdir(), "storage-native-"));
	try {
		const path = join(temp, "document");
		await assert.rejects(fs.readFile(path, "utf8"), { code: "ENOENT" });
		await assert.rejects(fs.lstat(path), { code: "ENOENT" });
		assert.throws(() => fs.readFileSync(path, "utf8"), { code: "ENOENT" });
		const handle = await fs.open(path, "wx", 0o600);
		try { await handle.writeFile("first"); } finally { await handle.close(); }
		await assert.rejects(fs.open(path, "wx", 0o600), { code: "EEXIST" });
		await assert.rejects(fs.writeFile(path, "overwrite", { flag: "wx" }), { code: "EEXIST" });
		assert.equal((await fs.stat(path)).mode & 0o777, 0o600);
		await fs.appendFile(path, " second");
		assert.equal(fs.readFileSync(path, "utf8"), "first second");
		await fs.chmod(path, 0o640);
		assert.equal((await fs.stat(path)).mode & 0o777, 0o640);
		const moved = join(temp, "moved");
		await fs.rename(path, moved);
		await fs.access(moved);
		assert.equal(await fs.realpath(moved), moved);
		assert.equal(await fs.readFile(moved, "utf8"), "first second");
		await fs.unlink(moved);
		await assert.rejects(fs.unlink(moved), { code: "ENOENT" });
		const directory = await fs.mkdtemp(join(temp, "stage-"));
		assert.ok((await fs.readdir(temp, { withFileTypes: true }))[0].isDirectory());
		await fs.rmdir(directory);
		await fs.mkdir(join(temp, "nested", "child"), { recursive: true });
		await fs.rm(join(temp, "nested"), { recursive: true });
		assert.deepEqual(await fs.readdir(temp), []);
	} finally { await rm(temp, { recursive: true, force: true }); }
});

test("fresh-process identity and paths imports remain cycle-free and read-only for root aliases", async () => {
	const temp = await mkdtemp(join(tmpdir(), "storage-bootstrap-"));
	try {
		for (const alias of ["MAGLEV_MAINTAINER_ROOT", "MAGLEV_PR_MAINTAINER_ROOT"]) {
			const root = join(temp, alias);
			const env = { ...process.env, MAGLEV_MAINTAINER_ROOT: "", MAGLEV_PR_MAINTAINER_ROOT: "", [alias]: root };
			for (const modules of [["identity", "paths"], ["paths", "identity"]]) {
				const urls = modules.map(name => new URL(`../extensions/${name}.ts`, import.meta.url).href);
				const output = execFileSync(process.execPath, ["--input-type=module", "-e", `await import(${JSON.stringify(urls[0])}); await import(${JSON.stringify(urls[1])}); const { STORAGE, STATE_DIR } = await import(${JSON.stringify(new URL("../extensions/paths.ts", import.meta.url).href)}); console.log(JSON.stringify([STORAGE.root, STATE_DIR]));`], { env, encoding: "utf8" });
				assert.deepEqual(JSON.parse(output), [root, join(root, "state")]);
				await assert.rejects(fs.lstat(root), { code: "ENOENT" });
			}
		}
	} finally { await rm(temp, { recursive: true, force: true }); }
});

test("Storage provisions through its injected filesystem without touching the native root", async () => {
	const calls: unknown[] = [];
	const storage = new Storage("/not-provisioned", { ...fs,
		mkdir: async (...args) => { calls.push(args); return undefined; },
		stat: async path => { calls.push(path); return { isDirectory: () => true } as never; },
	});
	assert.deepEqual(calls, []);
	await storage.ensureDirectory(storage.checkoutRoot);
	assert.deepEqual(calls, [[storage.checkoutRoot, { recursive: true }], storage.checkoutRoot]);
});
