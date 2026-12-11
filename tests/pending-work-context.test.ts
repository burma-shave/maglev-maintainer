import assert from "node:assert/strict";
import { access, mkdir, mkdtemp, readFile, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { Storage } from "../extensions/storage.ts";
import { createPendingContext, listPendingContexts, cleanupPendingContext } from "../extensions/pending-work-context.ts";
import { createPendingProposal, updatePendingProposal } from "../extensions/pending-work-store.ts";

test("unique discoverable child contributions survive Bench close; cleanup requires explicit evidence judgments", async t => {
	const root = await mkdtemp(join(tmpdir(), "pending-context-")); t.after(() => rm(root, { recursive: true, force: true }));
	const storage = new Storage(root), file = storage.pendingWorkFile;
	assert.deepEqual(await listPendingContexts(storage), []);
	await assert.rejects(access(storage.pendingContextDir), { code: "ENOENT" });
	const [a, b] = await Promise.all([createPendingContext(storage, "Child A: issue 7 evidence and uncertainty"), createPendingContext(storage, "Child B: independent evidence")]);
	assert.notEqual(a.id, b.id);
	let saved = await createPendingProposal(file, { target: { repo: "owner/repo", type: "issue", number: 7 }, kind: "issue-comment", payload: { body: "Please reproduce" }, rationale: "Evidence from child", context: [a.notePath], activities: [], disposition: "pending", notes: [] });
	const bench = storage.bench("pr-7").directory; await mkdir(bench, { recursive: true }); await rm(bench, { recursive: true });
	assert.match(await readFile(a.notePath, "utf8"), /Child A/);
	assert.equal((await listPendingContexts(storage)).find(c => c.id === a.id)?.references[0], `proposal:${saved.proposal.id}`);
	const judgments = { incorporated: true, noUnresolvedOrUniqueEvidence: true, explanation: "Parent incorporated all useful evidence and coordinated child shutdown" };
	await assert.rejects(cleanupPendingContext(storage, { id: a.id, apply: true, ...judgments }), /Referenced/);
	saved = await updatePendingProposal(file, saved.proposal.id, saved.editToken, { changes: { context: [], disposition: "discarded" }, note: { at: "2026-12-10T12:00:00Z", source: "agent", text: "Superseded but earlier evidence stays referenced" } });
	await assert.rejects(cleanupPendingContext(storage, { id: a.id, apply: true, ...judgments }), /Referenced/);
	for (const missing of ["incorporated", "noUnresolvedOrUniqueEvidence", "explanation"]) {
		await assert.rejects(cleanupPendingContext(storage, { id: b.id, apply: true, ...judgments, [missing]: undefined }), /refused/);
	}
	assert.equal((await cleanupPendingContext(storage, { id: b.id, ...judgments })).removed, false);
	await access(b.notePath);
	assert.equal((await cleanupPendingContext(storage, { id: b.id, apply: true, ...judgments })).removed, true);
	await assert.rejects(access(b.path), { code: "ENOENT" });
	await assert.rejects(cleanupPendingContext(storage, { id: "../../escape", apply: true, ...judgments }), /Invalid contribution/);
	await symlink(a.path, storage.contribution(`contribution-${"b".repeat(36)}`).directory);
	await assert.rejects(listPendingContexts(storage), /not a link/);
	await assert.rejects(cleanupPendingContext(storage, { id: `contribution-${"b".repeat(36)}`, apply: true, ...judgments }), /not a link/);
	await access(a.notePath);
});
