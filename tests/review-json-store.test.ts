import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { clearReviewJsonArtifact, listReviewJsonArtifacts, loadReviewJsonArtifact, parseReviewJsonCommandArgs } from "../extensions/review-json-store.ts";
import { writeReviewJson } from "../extensions/review-json.ts";
import { createProposal, updateProposal } from "../extensions/pending-work-operations.ts";
import { loadPendingWork } from "../extensions/pending-work-store.ts";
const remote = { runJson: async () => ({ number: 7, headRefOid: "a".repeat(40) }), runText: async () => "" };
const offline = { runJson: async () => { throw Error("offline"); }, runText: async () => { throw Error("offline"); } };

test("draft and generic operations share one proposal/history with no file export or decision mutation", async t => {
	const root = await mkdtemp(join(tmpdir(), "review-adapter-")); t.after(() => rm(root, { recursive: true, force: true }));
	const pendingWorkFile = join(root, "pending-work.json"), deps = { pendingWorkFile, ...remote } as any;
	const first = await writeReviewJson({ pr: 7, event: "COMMENT", body: "Finding" }, deps);
	assert.equal("outputPath" in first, false);
	const loaded = await loadReviewJsonArtifact({ pr: 7 }, deps);
	assert.equal(loaded.proposalId, first.proposalId);
	assert.match(loaded.markdown, /Finding/);
	assert.match(loaded.markdown, /Commit: a{40}/);
	const { id, history, ...input } = loaded.proposal;
	const second = await createProposal(pendingWorkFile, { ...input, payload: { ...input.payload, body: "Refined" } }, remote as any);
	assert.equal(second.proposal.id, id);
	const updated = await updateProposal(pendingWorkFile, id, second.editToken, { changes: { payload: { ...second.proposal.payload, body: "Generic update" } }, note: { at: "2026-12-10T10:00:00Z", source: "agent", text: "Updated content" } }, remote as any);
	assert.equal((await loadReviewJsonArtifact({ proposalId: id }, deps)).review.body, "Generic update");
	assert.equal((await listReviewJsonArtifacts({}, deps)).length, 1);
	await updateProposal(pendingWorkFile, id, updated.editToken, { changes: { disposition: "completed" }, note: { at: "2026-12-10T10:00:00Z", source: "user", text: "User confirmed posted" } }, offline);
	assert.equal((await listReviewJsonArtifacts({}, deps)).length, 0);
	await writeReviewJson({ pr: 7, event: "COMMENT", body: "Next review" }, deps);
	await clearReviewJsonArtifact({ pr: 7 }, deps);
	assert.equal((await listReviewJsonArtifacts({}, deps)).length, 0);
	assert.equal((await loadPendingWork(pendingWorkFile)).proposals.length, 2);
	assert.deepEqual(await readdir(root), ["pending-work.json"]);
});

test("viewer accepts PR/repository or proposal identity and rejects file paths", () => {
	assert.deepEqual(parseReviewJsonCommandArgs(""), {});
	assert.deepEqual(parseReviewJsonCommandArgs("#7"), { pr: 7 });
	assert.deepEqual(parseReviewJsonCommandArgs("7 other/repo"), { pr: 7, repo: "other/repo" });
	assert.deepEqual(parseReviewJsonCommandArgs("proposal-abc"), { proposalId: "proposal-abc" });
	for (const arg of ["/tmp/review.json", "pr-7.json", "0", "7 other/repo extra"]) assert.ok(parseReviewJsonCommandArgs(arg).error);
});
