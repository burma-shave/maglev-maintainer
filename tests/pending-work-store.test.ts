import assert from "node:assert/strict";
import { nativeFilesystem } from "../extensions/storage-filesystem.ts";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { access, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { createPendingProposal, loadPendingWork, localEditToken, mutatePendingWork, replacePendingProposal, updatePendingProposal } from "../extensions/pending-work-store.ts";
import type { PendingRevision } from "../extensions/pending-work-schema.ts";

const input: PendingRevision = { kind: "issue-comment", target: { repo: "owner/repo", type: "issue", number: 1 }, payload: { body: "literal $(false)" }, rationale: "Private reason", context: ["/durable/evidence"], activities: [], disposition: "pending", notes: [] };
async function fixture(t: any) {
	const root = await mkdtemp(join(tmpdir(), "pending-work-"));
	t.after(() => rm(root, { recursive: true, force: true }));
	return { root, file: join(root, "state", "pending-work.json") };
}
const run = promisify(execFile);
const moduleUrl = new URL("../extensions/pending-work-store.ts", import.meta.url).href;
async function childUpdate(file: string, id: string, token: string, body: string) {
	const code = `import {loadPendingWork,replacePendingProposal} from ${JSON.stringify(moduleUrl)};
	const [file,id,token,body] = process.argv.slice(1); const p = (await loadPendingWork(file)).proposals.find(p=>p.id===id);
	const {id:_,history,...input}=p; input.payload={body};
	try { await replacePendingProposal(file,id,token,input); console.log('accepted'); } catch(e) { if(!e.message.includes('Stale local edit')) throw e; console.log('stale'); }`;
	return (await run(process.execPath, ["--input-type=module", "-e", code, file, id, token, body])).stdout.trim();
}
test("stable IDs and cross-process updates preserve distinct proposals, activities, and evidence", async t => {
	const { file } = await fixture(t);
	const a = await createPendingProposal(file, input), b = await createPendingProposal(file, input);
	assert.notEqual(a.proposal.id, b.proposal.id);
	await mutatePendingWork(file, doc => { doc.activities.push({ id: "no-change", summary: "No change needed", context: ["evidence"], notes: [] }); });
	assert.deepEqual(await Promise.all([childUpdate(file, a.proposal.id, a.editToken, "A"), childUpdate(file, b.proposal.id, b.editToken, "B")]), ["accepted", "accepted"]);
	const doc = await loadPendingWork(file);
	assert.deepEqual(doc.proposals.map(p => p.payload.body), ["A", "B"]);
	assert.deepEqual(doc.proposals.map(p => p.context), [input.context, input.context]);
	assert.equal(doc.activities[0].summary, "No change needed");
	assert.equal(doc.proposals[0].id, a.proposal.id);
	assert.equal(doc.proposals[0].history[0].payload.body, input.payload.body);
});
test("same-proposal concurrent writers reject the stale full-proposal token", async t => {
	const { file } = await fixture(t); const a = await createPendingProposal(file, input);
	const results = await Promise.all([childUpdate(file, a.proposal.id, a.editToken, "A"), childUpdate(file, a.proposal.id, a.editToken, "B")]);
	assert.deepEqual(results.sort(), ["accepted", "stale"]);
	const doc = await loadPendingWork(file); assert.equal(doc.proposals[0].history.length, 1);
	assert.notEqual(localEditToken(doc.proposals[0]), a.editToken);
});
test("manual edits detected both before and during transactions; invalid documents untouched", async t => {
	const { file, root } = await fixture(t); const a = await createPendingProposal(file, input);
	const doc = await loadPendingWork(file); doc.proposals[0].rationale = "Manual edit";
	await writeFile(file, JSON.stringify(doc));
	await assert.rejects(replacePendingProposal(file, a.proposal.id, a.editToken, input), /Stale local edit/);
	await assert.rejects(mutatePendingWork(file, async next => { next.activities = []; await writeFile(file, JSON.stringify(doc) + "\n"); }), /Stale pending-work file/);
	await writeFile(file, "{malformed");
	await assert.rejects(createPendingProposal(file, input), /Malformed/);
	assert.equal(await readFile(file, "utf8"), "{malformed");
	assert.deepEqual(await readdir(join(root, "state")), ["pending-work.json"]);
});
test("cancellation and exceptions do not write or leak locks; readers never create directories", async t => {
	const { root, file } = await fixture(t);
	assert.equal((await loadPendingWork(file)).proposals.length, 0);
	await assert.rejects(access(join(root, "state")), { code: "ENOENT" });
	const controller = new AbortController(); controller.abort();
	await assert.rejects(createPendingProposal(file, input, { signal: controller.signal }), { name: "AbortError" });
	await assert.rejects(access(join(root, "state")), { code: "ENOENT" });
	await assert.rejects(mutatePendingWork(file, () => { throw new Error("fixture failure"); }), /fixture failure/);
	await assert.rejects(mutatePendingWork(file, () => controller.signal.throwIfAborted()), { name: "AbortError" });
	await assert.rejects(access(`${file}.lock`), { code: "ENOENT" });
	await assert.rejects(access(file), { code: "ENOENT" });
});
test("old or unknown lock ownership is not stolen; waiting cancellation preserves owner", async t => {
	const { file } = await fixture(t);
	await mkdir(`${file}.lock`, { recursive: true });
	const owner = JSON.stringify({ token: "other", acquiredAt: "1970-01-01T00:00:00Z", pid: 99999999 });
	await writeFile(`${file}.lock/owner.json`, owner);
	await assert.rejects(createPendingProposal(file, input, { timeoutMs: 5, pollMs: 1 }), /Timed out/);
	const controller = new AbortController();
	const waiting = createPendingProposal(file, input, { signal: controller.signal });
	setTimeout(() => controller.abort(), 10);
	await assert.rejects(waiting, { name: "AbortError" });
	assert.equal(await readFile(`${file}.lock/owner.json`, "utf8"), owner);
});
test("interrupted writes and rename failures preserve state and remove exclusive mode-0600 temporary files", async t => {
	const { file, root } = await fixture(t);
	await createPendingProposal(file, input);
	const original = await readFile(file, "utf8");
	for (const stage of ["write", "rename", "cancel"]) {
		const controller = new AbortController();
		let observed = false;
		const fs = { ...nativeFilesystem,
			writeFile: (async (path, data, options) => {
				assert.deepEqual(options, { flag: "wx", mode: 0o600 });
				await nativeFilesystem.writeFile(path, data, options);
				assert.equal((await nativeFilesystem.stat(path)).mode & 0o777, 0o600);
				observed = true;
				if (stage === "write") throw new Error("interrupted write");
				if (stage === "cancel") controller.abort();
			}) as typeof nativeFilesystem.writeFile,
			rename: (async () => { throw new Error("interrupted rename"); }) as typeof nativeFilesystem.rename,
		};
		await assert.rejects(createPendingProposal(file, input, { fs, signal: controller.signal }), stage === "cancel" ? { name: "AbortError" } : /interrupted/);
		assert.equal(observed, true);
		assert.equal(await readFile(file, "utf8"), original);
		assert.deepEqual(await readdir(join(root, "state")), ["pending-work.json"]);
	}
});

test("replacement lock ownership refuses release", async t => {
	const { file } = await fixture(t);
	await assert.rejects(mutatePendingWork(file, async () => { await writeFile(`${file}.lock/owner.json`, JSON.stringify({ token: "replacement" })); throw new Error("stop before commit"); }), /owner changed.*refusing release/);
	assert.equal(JSON.parse(await readFile(`${file}.lock/owner.json`, "utf8")).token, "replacement");
	await assert.rejects(access(file), { code: "ENOENT" });
});
