import assert from "node:assert/strict";
import { access, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import test from "node:test";
import { createPendingProposal } from "../extensions/pending-work-store.ts";
import { listPendingProposals, loadPendingProposals, savePendingActivity } from "../extensions/pending-work.ts";
import type { PendingRevision } from "../extensions/pending-work-schema.ts";
import { makeDecision, makeDecisionsFile } from "../testdata/fixtures.ts";

const input: PendingRevision = { kind: "issue-comment", target: { repo: "owner/repo", type: "issue", number: 7 }, payload: { body: "A large public body must not appear in compact summaries" }, rationale: "Private reason", context: [], activities: [], disposition: "pending", notes: [] };

test("filtered summaries, selected full content, activities without proposals, and history", async t => {
	const root = await mkdtemp(join(tmpdir(), "pending-query-")); t.after(() => rm(root, { recursive: true, force: true }));
	const file = join(root, "pending.json");
	const a = await savePendingActivity(file, { summary: "Bulk triage; issue 8 needs no change", context: ["source"], notes: [{ at: "2026-12-10T12:00:00Z", text: "No change to issue 8" }] });
	const p = await createPendingProposal(file, { ...input, activities: [a.activity.id] });
	await createPendingProposal(file, { ...input, target: { repo: "other/repo", type: "pr", number: 7 }, kind: "pr-description" });
	for (const filter of [{ repo: "OWNER/REPO" }, { target: { type: "issue" as const, number: 7 } }, { activity: a.activity.id }, { kind: "issue-comment" as const }]) {
		const result = await listPendingProposals(file, filter);
		assert.equal(result.total, 1); assert.equal(result.proposals[0].id, p.proposal.id);
		assert.ok(!JSON.stringify(result).includes(input.payload.body as string));
	}
	assert.equal((await listPendingProposals(file, { limit: 1 })).nextOffset, 1);
	const full = await loadPendingProposals(file, [p.proposal.id]);
	assert.equal(full.proposals[0].proposal.payload.body, input.payload.body);
	assert.equal(full.activities[0].activity.notes.length, 1);
	assert.deepEqual((await loadPendingProposals(file, [], [a.activity.id])).activities[0].activity, a.activity);
	await assert.rejects(loadPendingProposals(file, ["unknown"]), /Unknown/);
	await assert.rejects(savePendingActivity(file, { id: a.activity.id, expectedToken: "stale", summary: "No", context: [], notes: [] }), /Stale/);
});

test("Pi loads adapters with namespace/capabilities and exercises create/load/update/discard/complete", async t => {
	const install = process.env.PI_MANAGED_INSTALL_ROOT;
	if (!install) { t.skip("Pi managed installation not available; run isolated extension loading separately"); return; }
	const version = (await readFile(join(install, "current-version"), "utf8")).trim();
	const loaderPath = join(install, "releases", version, "node_modules/@earendil-works/pi-coding-agent/dist/core/extensions/loader.js");
	const { loadExtensions } = await import(pathToFileURL(loaderPath).href);
	const root = await mkdtemp(join(tmpdir(), "pending-adapters-")); t.after(() => rm(root, { recursive: true, force: true }));
	const oldRoot = process.env.MAGLEV_MAINTAINER_ROOT; process.env.MAGLEV_MAINTAINER_ROOT = root;
	t.after(() => { if (oldRoot === undefined) delete process.env.MAGLEV_MAINTAINER_ROOT; else process.env.MAGLEV_MAINTAINER_ROOT = oldRoot; });
	const loaded = await loadExtensions([new URL("../extensions/index.ts", import.meta.url).pathname], root);
	assert.deepEqual(loaded.errors, []);
	const tools = loaded.extensions[0].tools;
	assert.equal([...tools.keys()].filter(n => n.startsWith("maglev_pending_work_")).length, 6);
	await assert.rejects(access(join(root, "state")), { code: "ENOENT" });
	const decisionPath = join(root, "state", "decisions.json");
	const originalDecisions = JSON.stringify(makeDecisionsFile([makeDecision(7, { bucket: "pinned", observations: ["analysis: at=2026-12-10T12:00:00Z; preserved earlier analysis"] })]), null, 2);
	await mkdir(join(root, "state"));
	await writeFile(decisionPath, originalDecisions);
	async function call(action: string, args: unknown) {
		const tool = tools.get(`maglev_pending_work_${action}`).definition;
		assert.equal(tool.namespace.name, "maglev");
		return (await tool.execute("test", args, undefined, undefined, { cwd: root })).details.data;
	}
	let saved = await call("create", { proposal: input });
	const id = saved.proposal.id;
	assert.equal((await call("load", { ids: [id] })).proposals[0].proposal.id, id);
	for (const disposition of ["completed", "pending", "discarded"]) {
		saved = await call("update", { id, expectedToken: saved.editToken, changes: { disposition }, note: { at: "2026-12-10T12:00:00Z", source: "user", text: `User requested ${disposition}` } });
		assert.equal(saved.proposal.disposition, disposition);
	}
	assert.equal((await call("list", {})).total, 0);
	assert.equal((await call("list", { disposition: "all" })).total, 1);
	assert.equal(saved.proposal.history.length, 3);
	await assert.rejects(call("create", { proposal: { ...input, payload: { nope: true } } }), /unsupported field/);
	const contextTool = tools.get("maglev_workspace_context").definition;
	const context = await contextTool.execute("test", {}, undefined, undefined, { cwd: root });
	assert.equal(context.details.capabilities.pendingWorkUpdateTool, "maglev_pending_work_update");
	assert.ok(![...tools.keys()].some(name => /pending.*(execute|publish|result_import)/.test(name)));
	// Exercise the actual registered review wrappers and generic tools together,
	// with gh stubbed so no network or publication is possible.
	const bin = join(root, 'bin'); await mkdir(bin);
	await writeFile(join(bin, 'gh'), `#!${process.execPath}\nconsole.log(JSON.stringify({number:9,headRefOid:'a'.repeat(40)}));\n`, { mode: 0o755 });
	const oldPath = process.env.PATH; process.env.PATH = `${bin}:${oldPath}`;
	t.after(() => { process.env.PATH = oldPath; });
	const draft = async (action: string, params: unknown) => (await tools.get(`maglev_pr_review_draft_${action}`).definition.execute('test', params, undefined, undefined, { cwd: root })).details;
	const first = await draft('save', { pr: 9, event: 'COMMENT', body: 'Settled finding' });
	assert.equal('outputPath' in first, false);
	let generic = (await call('load', { ids: [first.proposalId] })).proposals[0];
	await call('update', { id: first.proposalId, expectedToken: generic.editToken, changes: { payload: { ...generic.proposal.payload, body: 'Refined through generic interface' } }, note: { at: '2026-12-10T12:00:00Z', source: 'agent', text: 'Refined finding' } });
	assert.equal((await draft('load', { proposalId: first.proposalId })).review.body, 'Refined through generic interface');
	assert.equal((await draft('list', { pr: 9 })).artifacts.length, 1);
	await draft('clear', { proposalId: first.proposalId });
	assert.equal((await call('list', { kind: 'pr-review' })).total, 0);
	assert.equal((await call('load', { ids: [first.proposalId] })).proposals[0].proposal.history.length, 2);
	assert.equal('path' in tools.get('maglev_pr_review_draft_load').definition.parameters.properties, false);
	assert.equal(await readFile(decisionPath, "utf8"), originalDecisions, "pending-work operations must preserve PR buckets, schemas, and analysis history byte-for-byte");
});
