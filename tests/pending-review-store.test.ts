import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, writeFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { clearPendingReview, listPendingReviews, loadPendingReview, reviewFromProposal, savePendingReview as saveReview } from "../extensions/pending-review-store.ts";
import { createPendingProposal, loadPendingWork, updatePendingProposal } from "../extensions/pending-work-store.ts";

const validation = { runJson: async () => ({ number: 7, headRefOid: "a".repeat(40) }), runText: async () => "diff --git a/a.ts b/a.ts\n--- a/a.ts\n+++ b/a.ts\n@@ -1 +1 @@\n-old\n+new\n" };
const savePendingReview = (file: string, input: ReturnType<typeof review>) => saveReview(file, input, validation as any);
const review = (owner = "OneBusAway") => ({ owner, repo: "maglev", pr: 7, commit: "a".repeat(40), event: "COMMENT" as const, body: "Settled findings", comments: [{ path: "a.ts", line: 1, side: "RIGHT" as const, body: "Please fix" }] });
async function fixture(fn: (file: string, dir: string) => Promise<void>) {
	const dir = await mkdtemp(join(tmpdir(), "pending-review-"));
	try { await fn(join(dir, "pending-work.json"), dir); } finally { await rm(dir, { recursive: true, force: true }); }
}

test("review save/load/list share canonical proposals, retain history, and never touch legacy files", async () => fixture(async (file, dir) => {
	const legacy = join(dir, "pr-7.json");
	await writeFile(legacy, "legacy data untouched");
	assert.deepEqual(await listPendingReviews(file), []);
	const first = await savePendingReview(file, review());
	for (let i = 0; i < 3; i++) assert.equal((await loadPendingReview(file, { pr: 7 })).proposal.id, first.proposalId);
	const second = await savePendingReview(file, { ...review(), body: "Revised finding" });
	assert.equal(second.proposalId, first.proposalId);
	assert.equal(second.proposal.history[0].payload.body, "Settled findings");
	assert.equal(second.proposal.notes.length, 2);
	assert.deepEqual(reviewFromProposal(second.proposal), { ...review(), body: "Revised finding" });
	assert.equal((await listPendingReviews(file)).length, 1);
	assert.deepEqual((await readdir(dir)).sort(), ["pending-work.json", "pr-7.json"]);
	await clearPendingReview(file, { pr: 7 });
	assert.equal(await readFile(legacy, "utf8"), "legacy data untouched");
	assert.deepEqual(await listPendingReviews(file), []);
	assert.equal((await loadPendingWork(file)).proposals[0].history.length, 2);
}));

test("repository/PR identity and proposal selection distinguish targets, clear only current pending review", async () => fixture(async file => {
	const a = await savePendingReview(file, review());
	const b = await savePendingReview(file, review("other"));
	assert.equal((await listPendingReviews(file, { repo: "other/maglev" }))[0].id, b.proposalId);
	assert.equal((await loadPendingReview(file, { proposalId: b.proposalId })).proposal.id, b.proposalId);
	await createPendingProposal(file, { target: { repo: "OneBusAway/maglev", type: "pr", number: 7 }, kind: "pr-comment", payload: { body: "Separate" }, rationale: "Follow-up", context: [], activities: [], disposition: "pending", notes: [] });
	await clearPendingReview(file, { pr: 7 });
	assert.equal((await loadPendingReview(file, { repo: "other/maglev", pr: 7 })).proposal.id, b.proposalId);
	const doc = await loadPendingWork(file);
	assert.equal(doc.proposals.find(p => p.id === a.proposalId)!.disposition, "discarded");
	assert.equal(doc.proposals.find(p => p.kind === "pr-comment")!.disposition, "pending");
	assert.equal((await clearPendingReview(file, { pr: 7 })).discarded, false);
	const next = await savePendingReview(file, review());
	assert.notEqual(next.proposalId, a.proposalId);
}));

test("pending-work edits appear immediately and malformed canonical comments fail closed", async () => fixture(async file => {
	const saved = await savePendingReview(file, review());
	await updatePendingProposal(file, saved.proposalId, saved.editToken, { changes: { payload: { ...saved.proposal.payload, body: "Edited in pending tools" } }, note: { at: "2026-12-10T10:00:00Z", source: "agent", text: "Refined" } });
	assert.equal((await loadPendingReview(file, { pr: 7 })).proposal.payload.body, "Edited in pending tools");
	const doc = await loadPendingWork(file);
	(doc.proposals[0].payload.comments as any[]).push({ path: "oops", line: 0, side: "RIGHT", body: "Bad" });
	const raw = JSON.stringify(doc);
	await writeFile(file, raw);
	await assert.rejects(listPendingReviews(file), /comments\[1\].line/);
	await assert.rejects(savePendingReview(file, review()), /comments\[1\].line/);
	await assert.rejects(clearPendingReview(file, { pr: 7 }), /comments\[1\].line/);
	assert.equal(await readFile(file, "utf8"), raw);
}));

test("concurrent saves do not duplicate reviews and ambiguous canonical targets report an error", async () => fixture(async file => {
	await Promise.all([savePendingReview(file, review()), savePendingReview(file, review())]);
	const [saved] = await listPendingReviews(file);
	assert.equal((await listPendingReviews(file)).length, 1);
	const { id, history, ...input } = saved;
	await createPendingProposal(file, input);
	await assert.rejects(loadPendingReview(file, { pr: 7 }), /Multiple pending reviews/);
	assert.equal((await loadPendingReview(file, { proposalId: id })).proposal.id, id);
}));
