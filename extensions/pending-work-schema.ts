import { createHash } from "node:crypto";

export type Disposition = "pending" | "completed" | "discarded";
export type PendingKind = "issue-comment" | "pr-comment" | "pr-review" | "issue-create" | "thread-resolve" | "pr-description" | "labels";
export interface PendingTarget { repo: string; type: "issue" | "pr" | "repository"; number?: number; threadId?: string }
export interface PendingContent { target: PendingTarget; kind: PendingKind; payload: Record<string, unknown> }
export interface PendingNote { at: string; source: "user" | "agent" | "result"; text: string; outcome?: "succeeded" | "failed" | "unknown" }
export interface PendingRevision extends PendingContent {
	/** Optional content fingerprint, never an execution identity or completion gate. */
	revision?: string;
	rationale: string;
	context: string[];
	activities: string[];
	disposition: Disposition;
	notes: PendingNote[];
}
export interface PendingProposal extends PendingRevision { id: string; history: PendingRevision[] }
export interface PendingActivity { id: string; summary: string; context: string[]; notes: { at: string; text: string }[] }
export interface PendingWorkDocument { schemaVersion: 1; proposals: PendingProposal[]; activities: PendingActivity[] }

function fail(path: string, message: string): never { throw new Error(`Invalid pending work at ${path}: ${message}`); }
function object(value: unknown, path: string): asserts value is Record<string, any> {
	if (!value || typeof value !== "object" || Array.isArray(value)) fail(path, "expected object");
}
function keys(value: Record<string, unknown>, allowed: string[], path: string): void {
	for (const key of Object.keys(value)) if (!allowed.includes(key)) fail(`${path}.${key}`, "unsupported field");
}
function text(value: unknown, path: string): asserts value is string {
	if (typeof value !== "string" || !value.trim()) fail(path, "expected nonempty string");
}
function oneOf(value: unknown, choices: string[], path: string): void {
	if (!choices.includes(value as string)) fail(path, `expected one of ${choices.join(", ")}`);
}
function array(value: unknown, path: string): asserts value is any[] { if (!Array.isArray(value)) fail(path, "expected array"); }
function strings(value: unknown, path: string): void {
	array(value, path);
	value.forEach((item, i) => text(item, `${path}[${i}]`));
	if (new Set(value).size !== value.length) fail(path, "duplicate values");
}
function timestamp(value: unknown, path: string): void {
	text(value, path);
	if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z$/.test(value) || !Number.isFinite(Date.parse(value))) fail(path, "expected absolute ISO UTC timestamp");
}
function positive(value: unknown, path: string): void { if (!Number.isSafeInteger(value) || (value as number) <= 0) fail(path, "expected positive integer"); }
function canonical(value: any): string {
	if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
	if (value && typeof value === "object") return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${canonical(value[key])}`).join(",")}}`;
	return JSON.stringify(value);
}
/** Attribution, not approval. Covers only target and publishable behavior. */
export function contentRevision(content: PendingContent): string {
	return `sha256:${createHash("sha256").update(canonical({ target: content.target, kind: content.kind, payload: content.payload })).digest("hex")}`;
}
export function documentFingerprint(value: unknown): string { return `sha256:${createHash("sha256").update(canonical(value)).digest("hex")}`; }

export function validatePendingContent(value: unknown, path = "content"): asserts value is PendingContent {
	object(value, path);
	oneOf(value.kind, ["issue-comment", "pr-comment", "pr-review", "issue-create", "thread-resolve", "pr-description", "labels"], `${path}.kind`);
	object(value.target, `${path}.target`);
	const target = value.target;
	keys(target, ["repo", "type", "number", "threadId"], `${path}.target`);
	if (typeof target.repo !== "string" || !/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(target.repo)) fail(`${path}.target.repo`, "expected explicit owner/repository");
	oneOf(target.type, ["issue", "pr", "repository"], `${path}.target.type`);
	if (target.type === "repository") {
		if (target.number !== undefined) fail(`${path}.target.number`, "repository target cannot have a number");
	} else positive(target.number, `${path}.target.number`);
	if (value.kind === "issue-create") {
		if (target.type !== "repository") fail(`${path}.target.type`, "issue-create requires repository");
	} else if (value.kind === "labels") {
		if (target.type === "repository") fail(`${path}.target.type`, "labels require issue or pr");
	} else {
		const expected = value.kind === "issue-comment" ? "issue" : "pr";
		if (target.type !== expected) fail(`${path}.target.type`, `${value.kind} requires ${expected}`);
	}
	if (value.kind === "thread-resolve") text(target.threadId, `${path}.target.threadId`);
	else if (target.threadId !== undefined) fail(`${path}.target.threadId`, "only thread-resolve accepts threadId");
	object(value.payload, `${path}.payload`);
	const payload = value.payload;
	const pp = `${path}.payload`;
	switch (value.kind) {
		case "issue-comment": case "pr-comment": case "pr-description":
			keys(payload, ["body"], pp);
			// Empty replacement descriptions are valid; comments are not.
			if (value.kind === "pr-description") { if (typeof payload.body !== "string") fail(`${pp}.body`, "expected string"); }
			else text(payload.body, `${pp}.body`);
			break;
		case "issue-create":
			keys(payload, ["title", "body", "labels"], pp);
			text(payload.title, `${pp}.title`); text(payload.body, `${pp}.body`);
			if (payload.labels !== undefined) strings(payload.labels, `${pp}.labels`);
			break;
		case "thread-resolve":
			keys(payload, ["resolved"], pp);
			if (typeof payload.resolved !== "boolean") fail(`${pp}.resolved`, "expected boolean");
			break;
		case "labels":
			keys(payload, ["add", "remove"], pp);
			strings(payload.add, `${pp}.add`); strings(payload.remove, `${pp}.remove`);
			if (!payload.add.length && !payload.remove.length) fail(pp, "at least one label change required");
			if (payload.add.some((label: string) => payload.remove.some((other: string) => label.toLowerCase() === other.toLowerCase()))) fail(pp, "conflicting label additions/removals");
			break;
		case "pr-review":
			keys(payload, ["event", "body", "comments", "commit_id"], pp);
			oneOf(payload.event, ["APPROVE", "REQUEST_CHANGES", "COMMENT"], `${pp}.event`);
			text(payload.body, `${pp}.body`);
			if (payload.commit_id !== undefined && (typeof payload.commit_id !== "string" || !/^[a-f0-9]{40}$/i.test(payload.commit_id))) fail(`${pp}.commit_id`, "expected full commit SHA");
			array(payload.comments, `${pp}.comments`);
			payload.comments.forEach((comment: unknown, i: number) => {
				const cp = `${pp}.comments[${i}]`;
				object(comment, cp); keys(comment, ["path", "line", "side", "body"], cp);
				text(comment.path, `${cp}.path`); positive(comment.line, `${cp}.line`);
				oneOf(comment.side, ["LEFT", "RIGHT"], `${cp}.side`); text(comment.body, `${cp}.body`);
			});
	}
}
function revision(value: unknown, path: string, proposal = false): asserts value is PendingRevision {
	object(value, path);
	keys(value, ["target", "kind", "payload", "revision", "rationale", "context", "activities", "disposition", "notes", ...(proposal ? ["id", "history"] : [])], path);
	validatePendingContent(value, path);
	if (value.revision !== undefined && value.revision !== contentRevision(value)) fail(`${path}.revision`, "does not match target/payload fingerprint");
	text(value.rationale, `${path}.rationale`);
	strings(value.context, `${path}.context`); strings(value.activities, `${path}.activities`);
	oneOf(value.disposition, ["pending", "completed", "discarded"], `${path}.disposition`);
	array(value.notes, `${path}.notes`);
	value.notes.forEach((note: unknown, i: number) => {
		const np = `${path}.notes[${i}]`;
		object(note, np); keys(note, ["at", "source", "text", "outcome"], np);
		timestamp(note.at, `${np}.at`); text(note.text, `${np}.text`);
		oneOf(note.source, ["user", "agent", "result"], `${np}.source`);
		if (note.outcome !== undefined) oneOf(note.outcome, ["succeeded", "failed", "unknown"], `${np}.outcome`);
	});
}
export function validatePendingWork(value: unknown): asserts value is PendingWorkDocument {
	object(value, "document"); keys(value, ["schemaVersion", "proposals", "activities"], "document");
	if (value.schemaVersion !== 1) fail("schemaVersion", "unsupported version (expected 1)");
	array(value.proposals, "proposals"); array(value.activities, "activities");
	const activityIds = new Set<string>();
	value.activities.forEach((activity: unknown, i: number) => {
		const path = `activities[${i}]`;
		object(activity, path); keys(activity, ["id", "summary", "context", "notes"], path);
		text(activity.id, `${path}.id`); text(activity.summary, `${path}.summary`); strings(activity.context, `${path}.context`);
		if (activityIds.has(activity.id)) fail(`${path}.id`, "duplicate activity id");
		activityIds.add(activity.id); array(activity.notes, `${path}.notes`);
		activity.notes.forEach((note: unknown, j: number) => {
			const np = `${path}.notes[${j}]`; object(note, np); keys(note, ["at", "text"], np);
			timestamp(note.at, `${np}.at`); text(note.text, `${np}.text`);
		});
	});
	const ids = new Set<string>();
	value.proposals.forEach((proposal: unknown, i: number) => {
		const path = `proposals[${i}]`;
		revision(proposal, path, true);
		const p = proposal as PendingProposal;
		text(p.id, `${path}.id`); if (ids.has(p.id)) fail(`${path}.id`, "duplicate proposal id"); ids.add(p.id);
		array(p.history, `${path}.history`);
		p.history.forEach((item, j) => revision(item, `${path}.history[${j}]`));
		for (const item of [p, ...p.history]) for (const id of item.activities) if (!activityIds.has(id)) fail(`${path}.activities`, `unknown activity ${id}`);
	});
}
export function parsePendingWork(json: string): PendingWorkDocument {
	let value: unknown;
	try { value = JSON.parse(json); } catch (error) { throw new Error(`Malformed pending-work JSON: ${(error as Error).message}`); }
	validatePendingWork(value);
	return value;
}
export function emptyPendingWork(): PendingWorkDocument { return { schemaVersion: 1, proposals: [], activities: [] }; }
