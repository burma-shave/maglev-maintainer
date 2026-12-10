import assert from "node:assert/strict";
import test from "node:test";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseUnifiedDiff, validateCommentsAgainstDiff, writeReviewJson } from "../extensions/review-json.ts";
import { createProposal, updateProposal } from "../extensions/pending-work-operations.ts";
import { loadPendingWork } from "../extensions/pending-work-store.ts";
import type { ReviewValidationDeps } from "../extensions/review-validation.ts";
const sha = "a".repeat(40);
const diff = `diff --git a/internal/foo.go b/internal/foo.go
--- a/internal/foo.go
+++ b/internal/foo.go
@@ -10,3 +10,4 @@
 keep
-old
+new
+extra
 context
`;
const remote = (head = sha): ReviewValidationDeps => ({ runJson: async <T>() => ({ number: 7, headRefOid: head }) as T, runText: async () => diff });
async function fixture(fn: (file: string) => Promise<void>) {
	const root = await mkdtemp(join(tmpdir(), "review-validation-"));
	try { await fn(join(root, "pending.json")); } finally { await rm(root, { recursive: true, force: true }); }
}

test("diff parser validates LEFT/RIGHT and context lines", () => {
	assert.equal(parseUnifiedDiff(diff)[0].newPath, "internal/foo.go");
	validateCommentsAgainstDiff([{ path: "internal/foo.go", line: 11, side: "LEFT", body: "x" }, { path: "internal/foo.go", line: 12, side: "RIGHT", body: "x" }], diff);
	assert.throws(() => validateCommentsAgainstDiff([{ path: "missing", line: 1, side: "RIGHT", body: "x" }], diff), /does not appear/);
	assert.throws(() => validateCommentsAgainstDiff([{ path: "internal/foo.go", line: 99, side: "RIGHT", body: "x" }], diff), /not a commentable line/);
});

test("spaced, quoted, octal UTF-8, literal Unicode, and renamed paths", () => {
	for (const [oldPath, newPath, expectedOld, expectedNew] of [
		['a/old name.ts', 'b/new name.ts', 'old name.ts', 'new name.ts'],
		['"a/old \\"name\\".ts"', '"b/new \\"name\\".ts"', 'old "name".ts', 'new "name".ts'],
		['"a/\\303\\251.ts"', '"b/\\303\\251.ts"', 'é.ts', 'é.ts'],
		['a/日本.ts', 'b/日本.ts', '日本.ts', '日本.ts'],
	]) {
		const patch = `diff --git ${oldPath} ${newPath}\n--- ${oldPath}\n+++ ${newPath}\n@@ -1 +1 @@\n-old\n+new\n`;
		validateCommentsAgainstDiff([{ path: expectedOld, line: 1, side: "LEFT", body: "Old" }, { path: expectedNew, line: 1, side: "RIGHT", body: "New" }], patch);
		if (expectedOld !== expectedNew) assert.throws(() => validateCommentsAgainstDiff([{ path: expectedOld, line: 1, side: "RIGHT", body: "Wrong side" }], patch), /selected side/);
	}
});

test("review wrapper validates and attributes a canonical proposal", async () => fixture(async file => {
	let views = 0;
	const deps = { ...remote(), pendingWorkFile: file, runJson: async <T>() => { views++; return { number: 7, headRefOid: sha } as T; } };
	const saved = await writeReviewJson({ pr: 7, event: "REQUEST_CHANGES", body: "Finding", comments: [{ path: "internal/foo.go", line: 11, body: "Fix" }] }, deps);
	assert.equal(views, 2);
	assert.equal(saved.review.commit, sha);
	assert.equal(saved.review.comments![0].side, "RIGHT");
	assert.equal(saved.pendingWorkFile, file);
	assert.equal("outputPath" in saved, false);
}));

test("head movement, mismatched reviewed SHA, and every invalid comment prevent persistence through either interface", async () => fixture(async file => {
	let views = 0;
	const moving: ReviewValidationDeps = { ...remote(), runJson: async <T>() => ({ number: 7, headRefOid: ++views === 1 ? sha : "b".repeat(40) }) as T };
	await assert.rejects(writeReviewJson({ pr: 7, event: "COMMENT", body: "Finding", comments: [{ path: "internal/foo.go", line: 11, body: "Fix" }] }, { ...moving, pendingWorkFile: file }), /head moved/);
	assert.equal((await loadPendingWork(file)).proposals.length, 0);
	const input = { target: { repo: "OneBusAway/maglev", type: "pr" as const, number: 7 }, kind: "pr-review" as const, payload: { event: "COMMENT", body: "Finding", comments: [{ path: "internal/foo.go", line: 11, side: "RIGHT", body: "Fix" }], commit_id: "b".repeat(40) }, rationale: "Evidence", context: [], activities: [], disposition: "pending" as const, notes: [] };
	await assert.rejects(createProposal(file, input, remote()), /differs from the current/);
	const saved = await createProposal(file, { ...input, payload: { ...input.payload, commit_id: sha } }, remote());
	const original = await readFile(file, "utf8");
	for (const invalid of [{ path: "internal/foo.go", line: 0, side: "RIGHT", body: "Fix" }, { path: "internal/foo.go", line: 11, side: "BOGUS", body: "Fix" }, { path: "missing", line: 1, side: "LEFT", body: "Fix" }, { path: "internal/foo.go", line: 11, side: "RIGHT", body: "" }]) {
		await assert.rejects(updateProposal(file, saved.proposal.id, saved.editToken, { changes: { payload: { ...saved.proposal.payload, comments: [...input.payload.comments, invalid] } }, note: { at: "2026-12-10T10:00:00Z", source: "agent", text: "Refined" } }, remote()), /comments\[1\]/);
		assert.equal(await readFile(file, "utf8"), original);
	}
}));
