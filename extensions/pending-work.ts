import { randomUUID } from "node:crypto";
import { documentFingerprint } from "./pending-work-schema.ts";
import type { Disposition, PendingActivity, PendingKind, PendingTarget } from "./pending-work-schema.ts";
import { loadPendingWork, localEditToken, mutatePendingWork } from "./pending-work-store.ts";
import type { DecisionLockOptions } from "./decision-lock.ts";

export interface PendingFilter {
	repo?: string;
	target?: Partial<Omit<PendingTarget, "repo">>;
	activity?: string;
	kind?: PendingKind;
	disposition?: Disposition | "all";
	offset?: number;
	limit?: number;
}
export async function listPendingProposals(file: string, filter: PendingFilter = {}) {
	const doc = await loadPendingWork(file);
	const offset = filter.offset ?? 0, limit = filter.limit ?? 50;
	if (!Number.isSafeInteger(offset) || offset < 0 || !Number.isSafeInteger(limit) || limit < 1 || limit > 100) throw new Error("Invalid pending-work pagination");
	const matches = doc.proposals.filter(p =>
		(!filter.repo || p.target.repo.toLowerCase() === filter.repo.toLowerCase()) &&
		(!filter.target || Object.entries(filter.target).every(([key, value]) => p.target[key as keyof PendingTarget] === value)) &&
		(!filter.activity || p.activities.includes(filter.activity)) && (!filter.kind || p.kind === filter.kind) &&
		(filter.disposition === "all" || p.disposition === (filter.disposition ?? "pending")));
	return { total: matches.length, offset, nextOffset: offset + limit < matches.length ? offset + limit : undefined,
		proposals: matches.slice(offset, offset + limit).map(p => ({ id: p.id, target: p.target, kind: p.kind, disposition: p.disposition, rationale: p.rationale.slice(0, 500), activities: p.activities, latestNote: p.notes.at(-1), unresolvedOutcome: p.disposition === "pending" ? p.notes.findLast(n => n.outcome === "unknown") : undefined })),
		activities: doc.activities.filter(a => (!filter.activity || a.id === filter.activity)).map(a => ({ id: a.id, summary: a.summary.slice(0, 500) })),
	};
}
export async function loadPendingProposals(file: string, ids: string[], activityIds: string[] = []) {
	if (!Array.isArray(ids) || !Array.isArray(activityIds) || !(ids.length + activityIds.length) || ids.length + activityIds.length > 100 || new Set(ids).size !== ids.length || new Set(activityIds).size !== activityIds.length) throw new Error("Select 1-100 unique proposal/activity IDs");
	const doc = await loadPendingWork(file);
	const proposals = ids.map(id => {
		const proposal = doc.proposals.find(p => p.id === id);
		if (!proposal) throw new Error(`Unknown pending proposal ${id}`);
		return { proposal, editToken: localEditToken(proposal) };
	});
	for (const id of activityIds) if (!doc.activities.some(a => a.id === id)) throw new Error(`Unknown activity ${id}`);
	const activities = doc.activities.filter(a => activityIds.includes(a.id) || proposals.some(p => [p.proposal, ...p.proposal.history].some(item => item.activities.includes(a.id))));
	return { proposals, activities: activities.map(activity => ({ activity, editToken: documentFingerprint(activity) })) };
}
/** Append activity context/notes without introducing a proposal or execution grouping. */
export async function savePendingActivity(file: string, input: { id?: string; expectedToken?: string; summary: string; context: string[]; notes: PendingActivity["notes"] }, options: DecisionLockOptions = {}) {
	return mutatePendingWork(file, doc => {
		const old = input.id ? doc.activities.find(a => a.id === input.id) : undefined;
		if (input.id && !old) throw new Error(`Unknown activity ${input.id}`);
		if (old && input.expectedToken !== documentFingerprint(old)) throw new Error("Stale local activity edit; reload first");
		const activity: PendingActivity = { id: old?.id ?? `activity-${randomUUID()}`, summary: input.summary, context: [...new Set([...(old?.context ?? []), ...input.context])], notes: [...(old?.notes ?? []), ...input.notes] };
		if (old) doc.activities[doc.activities.indexOf(old)] = activity;
		else doc.activities.push(activity);
		return { activity, editToken: documentFingerprint(activity) };
	}, options);
}
