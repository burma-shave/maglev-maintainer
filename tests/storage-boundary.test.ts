import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { filesystemImports, managedLayoutRecipes, shellFilesystemBypasses } from "../testdata/storage-boundary.ts";

async function productionSources(directory = fileURLToPath(new URL("../extensions/", import.meta.url))): Promise<Array<{ path: string; source: string }>> {
	const result: Array<{ path: string; source: string }> = [];
	for (const entry of await readdir(directory, { withFileTypes: true })) {
		const path = join(directory, entry.name);
		if (entry.isDirectory()) result.push(...await productionSources(path));
		else if (/\.(?:[cm]?[jt]s)$/.test(entry.name)) result.push({ path, source: await readFile(path, "utf8") });
	}
	return result;
}

test("filesystem import boundary rejects static, bare, require and dynamic bypass fixtures", () => {
	for (const module of ["fs", "fs/promises", "node:fs", "node:fs/promises"]) {
		for (const source of [`import { readFile } from '${module}';`, `import fs from "${module}";`, `import '${module}';`, `const fs = require('${module}');`, `const fs = await import(\n '${module}'\n);`, `export { readFile } from '${module}';`]) {
			assert.ok(filesystemImports(source).length, source);
		}
	}
	for (const source of [`import { nativeFilesystem } from './storage-filesystem.ts';`, `import { join } from 'node:path';`, `const x = await import('node:crypto');`]) assert.deepEqual(filesystemImports(source), []);
});

test("focused layout checks detect conventional-directory and auxiliary-path duplication", () => {
	for (const source of [`join(root, 'state', 'decisions.json')`, `resolve(root, "checkouts", id)`, `join(checkout, '.checkout-incomplete')`, `const p = '/custom/benches/pr-7';`, `const p = 'pending-work/context/child';`]) assert.ok(managedLayoutRecipes(source).length, source);
	for (const source of [`storage.bench(id).checkout`, `storage.pendingWorkFile`, `join(sourcePath, 'Dockerfile')`, `const state = 'ready';`]) assert.deepEqual(managedLayoutRecipes(source), []);
});

test("shell guard detects straightforward filesystem bypasses without banning Git, Docker or tmux", () => {
	for (const source of [`execFile('mkdir', ['-p', root])`, `spawn('/bin/rm', ['-rf', path])`, `runText('test', ['-w', root])`, `run(['chmod', '0755', file])`, `exec('mkdir -p /managed')`, `execFile('bash', ['-c', 'cat /managed/state'])`, `exec('printf hello > /managed/file')`]) assert.ok(shellFilesystemBypasses(source).length, source);
	for (const source of [`execute('git', ['clone', url, path])`, `run(['docker', 'compose', '-f', composePath, 'up'])`, `runText('tmux', ['new-session', command])`, `Pick<StorageFilesystem, 'mkdir' | 'stat'>`, `fs.mkdir(path)`, `config['api-keys'] = ['test'];`]) assert.deepEqual(shellFilesystemBypasses(source), []);
});

test("all production sources use the native filesystem boundary and storage-owned layout", async () => {
	const sources = await productionSources();
	assert.ok(sources.length > 40);
	for (const { path, source } of sources) {
		assert.deepEqual(shellFilesystemBypasses(source), [], `Shell filesystem bypass in ${path}`);
		if (!path.endsWith("/storage-filesystem.ts")) assert.deepEqual(filesystemImports(source), [], `Direct filesystem import in ${path}`);
		if (!path.endsWith("/storage.ts") && !path.endsWith("/storage-layout.ts")) assert.deepEqual(managedLayoutRecipes(source), [], `Duplicated managed layout in ${path}`);
	}
});
