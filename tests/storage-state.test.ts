import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { Storage } from "../extensions/storage.ts";
import { nativeFilesystem } from "../extensions/storage-filesystem.ts";
import { atomicWriteJson } from "../extensions/utils.ts";
import { loadDecisionsFromFile, loadSnapshotFromFile, loadSnapshotOptionalFromFile } from "../extensions/state-core.ts";

test("state readers preserve absent and malformed document behavior through injected reads", async () => {
	const missing = { readFile: async () => { throw Object.assign(new Error("missing"), { code: "ENOENT" }); } } as never;
	assert.deepEqual((await loadDecisionsFromFile("/decisions", missing)).file.decisions, []);
	await assert.rejects(loadSnapshotFromFile("/snapshot", missing), /refresh_metadata/);
	assert.match((await loadSnapshotOptionalFromFile("/snapshot", missing)).warning!, /refresh_metadata/);
	for (const reader of [loadDecisionsFromFile, loadSnapshotFromFile]) {
		await assert.rejects(reader("/malformed", { readFile: async () => "{" } as never), SyntaxError);
		await assert.rejects(reader("/denied", { readFile: async () => { throw Object.assign(new Error("denied"), { code: "EACCES" }); } } as never), { code: "EACCES" });
	}
});

test("atomic persistence preserves the destination on write/rename failures", async () => {
	const temp = await mkdtemp(join(tmpdir(), "storage-atomic-"));
	try {
		const storage = new Storage(temp);
		await atomicWriteJson(storage.decisionsFile, { original: true }, storage.fs);
		for (const operation of ["writeFile", "rename"]) {
			const fs = { ...nativeFilesystem, [operation]: async () => { throw Object.assign(new Error(operation), { code: "EIO" }); } };
			await assert.rejects(atomicWriteJson(storage.decisionsFile, { replacement: true }, fs), { code: "EIO" });
			assert.deepEqual(JSON.parse(await readFile(storage.decisionsFile, "utf8")), { original: true });
		}
		// Generic writer intentionally retains its existing failure semantics;
		// transaction-specific exclusive temp creation/cleanup lives in pending work.
		assert.ok((await readdir(storage.stateDir)).some(name => name.endsWith(".tmp")));
		await atomicWriteJson(storage.decisionsFile, { replacement: true }, storage.fs);
		assert.deepEqual(JSON.parse(await readFile(storage.decisionsFile, "utf8")), { replacement: true });
	} finally { await rm(temp, { recursive: true, force: true }); }
});
