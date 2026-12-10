import assert from "node:assert/strict";
import { access, mkdir, mkdtemp, readFile, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { createPendingContext, listPendingContexts, cleanupPendingContext } from "../extensions/pending-work-context.ts";
import { createPendingProposal, updatePendingProposal } from "../extensions/pending-work-store.ts";

test("unique discoverable child contributions survive Bench close; cleanup requires explicit evidence judgments", async t => {
	const root = await mkdtemp(join(tmpdir(), "pending-context-")); t.after(() => rm(root, { recursive: true, force: true }));
	const contextRoot = join(root, "pending-work", "context"), file = join(root, "state", "pending.json");
	assert.deepEqual(await listPendingContexts(contextRoot, file), []);
	await assert.rejects(access(contextRoot), { code: "ENOENT" });
	const [a, b] = await Promise.all([createPendingContext(contextRoot, "Child A: issue 7 evidence and uncertainty"), createPendingContext(contextRoot, "Child B: independent evidence")]);
	assert.notEqual(a.id, b.id);
	let saved = await createPendingProposal(file, { target: { repo: "owner/repo", type: "issue", number: 7 }, kind: "issue-comment", payload: { body: "Please reproduce" }, rationale: "Evidence from child", context: [a.notePath], activities: [], disposition: "pending", notes: [] });
	const bench = join(root, "benches", "pr-7"); await mkdir(bench, { recursive: true }); await rm(bench, { recursive: true });
	assert.match(await readFile(a.notePath, "utf8"), /Child A/);
	assert.equal((await listPendingContexts(contextRoot, file)).find(c => c.id === a.id)?.references[0], `proposal:${saved.proposal.id}`);
	const judgments = { incorporated: true, noUnresolvedOrUniqueEvidence: true, explanation: "Parent incorporated all useful evidence and coordinated child shutdown" };
	await assert.rejects(cleanupPendingContext(contextRoot, file, { id: a.id, apply: true, ...judgments }), /Referenced/);
	saved = await updatePendingProposal(file, saved.proposal.id, saved.editToken, { changes: { context: [], disposition: "discarded" }, note: { at: "2026-12-10T12:00:00Z", source: "agent", text: "Superseded but earlier evidence stays referenced" } });
	await assert.rejects(cleanupPendingContext(contextRoot, file, { id: a.id, apply: true, ...judgments }), /Referenced/);
	for (const missing of ["incorporated", "noUnresolvedOrUniqueEvidence", "explanation"]) {
		await assert.rejects(cleanupPendingContext(contextRoot, file, { id: b.id, apply: true, ...judgments, [missing]: undefined }), /refused/);
	}
	assert.equal((await cleanupPendingContext(contextRoot, file, { id: b.id, ...judgments })).removed, false);
	await access(b.notePath);
	assert.equal((await cleanupPendingContext(contextRoot, file, { id: b.id, apply: true, ...judgments })).removed, true);
	await assert.rejects(access(b.path), { code: "ENOENT" });
	await assert.rejects(cleanupPendingContext(contextRoot, file, { id: "../../escape", apply: true, ...judgments }), /Invalid contribution/);
	await symlink(a.path, join(contextRoot, `contribution-${"b".repeat(36)}`));
	await assert.rejects(listPendingContexts(contextRoot, file), /not a link/);
});
