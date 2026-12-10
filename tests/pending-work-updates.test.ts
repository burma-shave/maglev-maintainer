import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { createPendingProposal, loadPendingWork, updatePendingProposal } from "../extensions/pending-work-store.ts";
import type { PendingNote, PendingRevision } from "../extensions/pending-work-schema.ts";
const note = (text: string, outcome?: PendingNote["outcome"]): PendingNote => ({ at: "2026-12-10T12:00:00Z", source: "user", text, ...(outcome ? { outcome } : {}) });
const input: PendingRevision = { kind: "labels", target: { repo: "owner/repo", type: "issue", number: 7 }, payload: { add: ["bug", "confirmed"], remove: ["question"] }, rationale: "Triage evidence", context: ["/durable/child/evidence.md"], activities: [], disposition: "pending", notes: [] };

test("partial user confirmation retains earlier content and notes; explicit judgment closes without results", async t => {
	const root = await mkdtemp(join(tmpdir(), "pending-update-")); t.after(() => rm(root, { recursive: true, force: true }));
	const file = join(root, "pending-work.json");
	let saved = await createPendingProposal(file, input);
	saved = await updatePendingProposal(file, saved.proposal.id, saved.editToken, { changes: { payload: { add: ["confirmed"], remove: [] } }, note: note("User added bug and removed question; confirmed remains pending", "succeeded") });
	assert.equal(saved.proposal.disposition, "pending");
	assert.deepEqual(saved.proposal.history[0].payload, input.payload);
	assert.equal(saved.proposal.revision, undefined);
	saved = await updatePendingProposal(file, saved.proposal.id, saved.editToken, { note: note("Interrupted output; confirmed may have been added. Investigate before repeating.", "unknown") });
	assert.equal(saved.proposal.disposition, "pending");
	assert.equal(saved.proposal.notes.at(-1)?.outcome, "unknown");
	saved = await updatePendingProposal(file, saved.proposal.id, saved.editToken, { changes: { disposition: "completed" }, note: note("User clearly confirmed confirmed label was added; no output supplied") });
	assert.equal(saved.proposal.disposition, "completed");
	assert.equal(saved.proposal.history.length, 3);
	assert.equal(saved.proposal.notes.length, 3);
	assert.deepEqual(saved.proposal.context, input.context);
	assert.deepEqual(await loadPendingWork(file), { schemaVersion: 1, proposals: [saved.proposal], activities: [] });
	saved = await updatePendingProposal(file, saved.proposal.id, saved.editToken, { changes: { disposition: "pending" }, note: note("Reopened after new evidence") });
	saved = await updatePendingProposal(file, saved.proposal.id, saved.editToken, { changes: { disposition: "discarded" }, note: note("User no longer wants this change") });
	assert.equal(saved.proposal.disposition, "discarded");
	assert.equal(saved.proposal.history[3].disposition, "completed");
	assert.equal(saved.proposal.history[4].disposition, "pending");
	const before = await loadPendingWork(file);
	for (const bad of [undefined, note(""), { ...note("Bad date"), at: "yesterday" }]) {
		await assert.rejects(updatePendingProposal(file, saved.proposal.id, saved.editToken, { note: bad as any }));
	}
	assert.deepEqual(await loadPendingWork(file), before);
});
