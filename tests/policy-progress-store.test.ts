import assert from "node:assert/strict";
import test from "node:test";
import { mkdtemp, readFile, readdir, rm, writeFile, mkdir, access } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Storage } from "../extensions/storage.ts";
import { loadPolicyProgress, checkStoredPolicyProgress, recordStoredPolicyProgress, resetStoredPolicyProgress } from "../extensions/policy-progress-store.ts";

const A = "2026-12-12T12:00:00Z", B = "2026-12-12T13:00:00Z";
const input = { repo: "OneBusAway/maglev", targetType: "issue" as const, number: 123, policy: { policy_id: "cache-policy-triage", applicability: ["issue", "pr"] }, evaluatedUpdatedAt: A, completed: true, accepted: true, requiredRecordsSaved: true };
async function fixture(t: test.TestContext) {
	const root = await mkdtemp(join(tmpdir(), "policy-progress-"));
	t.after(() => rm(root, { recursive: true, force: true }));
	return { root, file: join(root, "missing", "progress.json"), fs: new Storage(root).fs };
}
test("missing-state checks and invalid records never provision", async t => {
	const { root, file } = await fixture(t);
	assert.deepEqual(await loadPolicyProgress(file), { version: 1, checkpoints: [] });
	assert.equal((await checkStoredPolicyProgress(file, { ...input, updatedAt: A })).status, "assess");
	await assert.rejects(recordStoredPolicyProgress(file, { ...input, requiredRecordsSaved: false }), /requiredRecordsSaved/);
	assert.deepEqual(await readdir(root), []);
});
test("durable record preserves unrelated entries and retries; scoped resets", async t => {
	const { file, fs } = await fixture(t);
	const first = await recordStoredPolicyProgress(file, input, { fs, now: () => B });
	const raw = await readFile(file, "utf8");
	const retry = await recordStoredPolicyProgress(file, input, { fs, now: () => "2026-12-13T00:00:00Z" });
	assert.equal(retry.status, "unchanged"); assert.deepEqual(retry.checkpoint, first.checkpoint);
	assert.equal(await readFile(file, "utf8"), raw);
	await recordStoredPolicyProgress(file, { ...input, number: 124 });
	await recordStoredPolicyProgress(file, { ...input, policy: { ...input.policy, policy_id: "other" } });
	assert.equal((await resetStoredPolicyProgress(file, { repo: input.repo, policy_id: input.policy.policy_id, target: { targetType: "issue", number: 123 } })).removed, 1);
	assert.equal((await loadPolicyProgress(file)).checkpoints.length, 2);
	assert.equal((await resetStoredPolicyProgress(file, { repo: input.repo, policy_id: input.policy.policy_id })).removed, 1);
	assert.equal((await loadPolicyProgress(file)).checkpoints[0].policy_id, "other");
});
test("malformed documents fail closed without replacing original bytes", async t => {
	const { file } = await fixture(t);
	await recordStoredPolicyProgress(file, input);
	const valid = JSON.parse(await readFile(file, "utf8"));
	for (const raw of ["{", "null", JSON.stringify({ ...valid, version: 2 }), JSON.stringify({ version: 1, checkpoints: {} }),
		JSON.stringify({ ...valid, checkpoints: [null] }), JSON.stringify({ ...valid, checkpoints: [ { ...valid.checkpoints[0], number: 0 } ] }),
		JSON.stringify({ ...valid, checkpoints: [{ ...valid.checkpoints[0], evaluatedUpdatedAt: "bad" }] }),
		JSON.stringify({ ...valid, checkpoints: [valid.checkpoints[0], { ...valid.checkpoints[0], repo: "onebusaway/MAGLEV" }] })]) {
		await writeFile(file, raw);
		await assert.rejects(loadPolicyProgress(file), /Invalid policy progress.*repair/);
		await assert.rejects(recordStoredPolicyProgress(file, input), /Invalid policy progress/);
		await assert.rejects(resetStoredPolicyProgress(file, { repo: input.repo, policy_id: input.policy.policy_id }), /Invalid policy progress/);
		assert.equal(await readFile(file, "utf8"), raw);
	}
});
test("cancellation before and during mutation and failed publication preserve state", async t => {
	const { root, file, fs } = await fixture(t);
	const controller = new AbortController(); controller.abort();
	await assert.rejects(recordStoredPolicyProgress(file, input, { signal: controller.signal }), /abort/i);
	assert.deepEqual(await readdir(root), []);
	await recordStoredPolicyProgress(file, input);
	const original = await readFile(file, "utf8");
	await assert.rejects(recordStoredPolicyProgress(file, { ...input, evaluatedUpdatedAt: B }, { fs: { ...fs, rename: async () => { throw new Error("publication failed"); } } }), /publication failed/);
	assert.equal(await readFile(file, "utf8"), original);
	const during = new AbortController();
	await assert.rejects(recordStoredPolicyProgress(file, { ...input, evaluatedUpdatedAt: B }, { signal: during.signal, fs: { ...fs, writeFile: async (...args) => { await fs.writeFile(...args); during.abort(); } } }), /abort/i);
	assert.equal(await readFile(file, "utf8"), original);
	assert.deepEqual(await readdir(join(root, "missing")), ["progress.json"]);
});
test("cancellation during the final state comparison prevents publication and cleans up", async t => {
	const { root, file, fs } = await fixture(t);
	await recordStoredPolicyProgress(file, input);
	const original = await readFile(file, "utf8");
	const controller = new AbortController();
	let reads = 0;
	await assert.rejects(recordStoredPolicyProgress(file, { ...input, evaluatedUpdatedAt: B }, {
		signal: controller.signal,
		fs: {
			...fs,
			readFile: async (...args) => {
				const contents = await fs.readFile(...args);
				if (args[0] === file && ++reads === 2) controller.abort();
				return contents;
			},
			rename: async () => assert.fail("rename started after cancellation"),
		},
	}), { name: "AbortError" });
	assert.equal(await readFile(file, "utf8"), original);
	assert.deepEqual(await readdir(join(root, "missing")), ["progress.json"]);
});
test("progress creation requests cooperative modes without permission repair", async t => {
	const { root, fs } = await fixture(t);
	const storage = new Storage(join(root, "configured"));
	const calls: { kind: string; mode: number | undefined; flag?: string }[] = [];
	await recordStoredPolicyProgress(storage.policyProgressFile, input, { fs: {
		...fs,
		mkdir: (async (path, options) => { calls.push({ kind: "directory", mode: options?.mode }); return fs.mkdir(path, options); }) as typeof fs.mkdir,
		open: (async (path, flag, mode) => { calls.push({ kind: "owner", mode, flag }); return fs.open(path, flag, mode); }) as typeof fs.open,
		writeFile: (async (path, data, options) => { calls.push({ kind: "document", mode: options?.mode, flag: options?.flag }); return fs.writeFile(path, data, options); }) as typeof fs.writeFile,
	} });
	assert.ok(calls.some(c => c.kind === "directory" && c.mode === 0o777));
	assert.ok(calls.some(c => c.kind === "owner" && c.mode === 0o666 && c.flag === "wx"));
	assert.ok(calls.some(c => c.kind === "document" && c.mode === 0o666 && c.flag === "wx"));
	assert.ok(calls.every(c => c.mode === undefined || c.mode === 0o666 || c.mode === 0o777));
});
test("waiting for an active progress lock is cancellable and never steals it", async t => {
	const { file, fs } = await fixture(t);
	const { lockPaths } = await import("../extensions/storage-layout.ts");
	const lock = lockPaths(file).directory;
	await mkdir(lock, { recursive: true });
	const controller = new AbortController();
	const pending = recordStoredPolicyProgress(file, input, { fs, signal: controller.signal, pollMs: 5 });
	setTimeout(() => controller.abort(), 20);
	await assert.rejects(pending, /abort/i);
	await access(lock);
});
