import assert from "node:assert/strict";
import test from "node:test";
import { contentRevision, emptyPendingWork, parsePendingWork, validatePendingWork } from "../extensions/pending-work-schema.ts";
import type { PendingContent, PendingProposal } from "../extensions/pending-work-schema.ts";

export function proposal(content: PendingContent, id = "proposal-example"): PendingProposal {
	return { ...content, id, revision: contentRevision(content), rationale: "Private investigation rationale", context: ["/durable/evidence.md"], activities: ["triage"], disposition: "pending", notes: [], history: [] };
}
const literal = "Quote ' \" ` $(touch /not-executed) ${HOME}\n雪";
const contents: PendingContent[] = [
	{ kind: "issue-comment", target: { repo: "OneBusAway/maglev", type: "issue", number: 42 }, payload: { body: literal } },
	{ kind: "pr-comment", target: { repo: "OneBusAway/maglev", type: "pr", number: 42 }, payload: { body: literal } },
	{ kind: "pr-review", target: { repo: "OneBusAway/maglev", type: "pr", number: 42 }, payload: { event: "REQUEST_CHANGES", body: literal, commit_id: "a".repeat(40), comments: [{ path: 'src/雪 "file".ts', line: 2, side: "LEFT", body: literal }, { path: "renamed.ts", line: 9, side: "RIGHT", body: "Fix this" }] } },
	{ kind: "issue-create", target: { repo: "owner/other", type: "repository" }, payload: { title: "Follow-up", body: literal, labels: ["bug"] } },
	{ kind: "thread-resolve", target: { repo: "owner/other", type: "pr", number: 3, threadId: "PRRT_example" }, payload: { resolved: true } },
	{ kind: "pr-description", target: { repo: "owner/other", type: "pr", number: 3 }, payload: { body: "" } },
	{ kind: "labels", target: { repo: "owner/other", type: "issue", number: 3 }, payload: { add: ["bug"], remove: ["question"] } },
];
function fixture() {
	return { ...emptyPendingWork(), activities: [{ id: "triage", summary: "Bulk issue triage", context: [], notes: [{ at: "2026-12-10T12:00:00Z", text: "Issue 9 needs no change" }] }], proposals: contents.map((content, i) => proposal(structuredClone(content), `p-${i}`)) };
}

test("all seven kinds round trip as a single JSON document; private rationale stays outside literal payloads", () => {
	const doc = fixture();
	const p = doc.proposals[0];
	p.history.push({ ...structuredClone(p), id: undefined, history: undefined } as any);
	delete (p.history[0] as any).id; delete (p.history[0] as any).history;
	p.notes.push({ at: "2026-12-10T12:00:00Z", source: "user", text: "User confirmed comment posted", outcome: "succeeded" });
	const loaded = parsePendingWork(JSON.stringify(doc));
	assert.deepEqual(loaded, doc);
	assert.equal(loaded.proposals[0].payload.body, literal);
	assert.ok(!JSON.stringify(loaded.proposals[0].payload).includes("Private"));
	assert.deepEqual(parsePendingWork(JSON.stringify(emptyPendingWork())), emptyPendingWork());
});

test("proposals, retained content, and notes need no fingerprint or execution revision", () => {
	const doc = fixture();
	for (const p of doc.proposals) delete p.revision;
	const { id, history, ...earlier } = structuredClone(doc.proposals[0]);
	doc.proposals[0].history.push(earlier);
	doc.proposals[0].notes.push({ at: "2026-12-10T12:00:00Z", source: "agent", text: "Comment confirmed; labels remain pending", outcome: "unknown" });
	assert.deepEqual(parsePendingWork(JSON.stringify(doc)), doc);
	const bad = structuredClone(doc);
	(bad.proposals[0].notes[0] as any).revision = "execution-id";
	assert.throws(() => validatePendingWork(bad), /unsupported field/);
});

test("content fingerprints are key-order independent and exclude private rationale/bookkeeping", () => {
	const p = fixture().proposals[0];
	assert.equal(contentRevision(p), contentRevision({ kind: p.kind, payload: p.payload, target: { number: 42, type: "issue", repo: "OneBusAway/maglev" } }));
	p.rationale = "Changed rationale"; p.disposition = "completed";
	assert.equal(contentRevision(p), p.revision);
	p.payload.body = "Changed public text";
	assert.notEqual(contentRevision(p), p.revision);
});

test("malformed and unsupported documents are rejected without lossy normalization", () => {
	assert.throws(() => parsePendingWork("{"), /Malformed pending-work JSON/);
	for (const value of [null, [], {}, { ...emptyPendingWork(), schemaVersion: 2 }, { ...emptyPendingWork(), approval: true }]) assert.throws(() => validatePendingWork(value), /Invalid pending work/);
	const changes: ((doc: any) => void)[] = [
		d => { d.proposals[0].kind = "execute"; },
		d => { d.proposals[0].target.repo = "maglev"; },
		d => { d.proposals[0].target.number = 0; },
		d => { delete d.proposals[0].target.number; },
		d => { d.proposals[0].target.type = "pr"; },
		d => { d.proposals[0].payload.rationale = "should not publish"; },
		d => { d.proposals[2].payload.comments[0].line = -1; },
		d => { d.proposals[2].payload.comments[0].side = "BOTH"; },
		d => { d.proposals[2].payload.comments[0].path = ""; },
		d => { d.proposals[2].payload.comments[0].body = null; },
		d => { d.proposals[2].payload.comments = {}; },
		d => { d.proposals[2].payload.commit_id = "abc"; },
		d => { d.proposals[3].target.number = 2; },
		d => { delete d.proposals[4].target.threadId; },
		d => { d.proposals[6].payload.remove = ["BUG"]; },
		d => { d.proposals[6].payload.add = []; d.proposals[6].payload.remove = []; },
		d => { d.proposals[6].payload.add = ["bug", "bug"]; },
		d => { d.proposals[0].revision = "sha256:bad"; },
		d => { d.proposals[0].disposition = "approved"; },
		d => { d.proposals[0].activities = ["missing"]; },
		d => { d.proposals[0].notes = [{ at: "yesterday", source: "agent", text: "uncertain", revision: d.proposals[0].revision }]; },
		d => { d.proposals[0].history = [{ ...d.proposals[0] }]; },
		d => { d.proposals.push(structuredClone(d.proposals[0])); },
		d => { d.activities.push(structuredClone(d.activities[0])); },
	];
	for (const change of changes) { const doc = fixture(); change(doc); assert.throws(() => validatePendingWork(doc), /Invalid pending work/); }
});
