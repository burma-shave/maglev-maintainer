import { randomUUID } from "node:crypto";
import { REPO } from "./constants.ts";
import { contentRevision, validatePendingContent } from "./pending-work-schema.ts";
import { validateReviewContent, type ReviewValidationDeps } from "./review-validation.ts";
import type { PendingProposal, PendingRevision, PendingWorkDocument } from "./pending-work-schema.ts";
import { loadPendingWork, localEditToken, mutatePendingWork } from "./pending-work-store.ts";
import type { DecisionLockOptions } from "./decision-lock.ts";
import type { ReviewJsonFile } from "./review-json.ts";

export interface ReviewSelection { pr?: number; repo?: string; proposalId?: string }

export function reviewRepository(repo = REPO): string {
	const normalized = repo.trim().replace(/^https:\/\/github\.com\//, "").replace(/\.git$/, "");
	if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(normalized)) throw new Error("repo must be in owner/name form");
	return normalized;
}

function selectReviews(doc: PendingWorkDocument, selection: ReviewSelection): PendingProposal[] {
	if (selection.pr !== undefined && (!Number.isSafeInteger(selection.pr) || selection.pr <= 0)) throw new Error("pr must be a positive integer");
	const repo = selection.repo !== undefined || !selection.proposalId ? reviewRepository(selection.repo) : undefined;
	return doc.proposals.filter(p => p.kind === "pr-review" && p.disposition === "pending"
		&& (!repo || p.target.repo.toLowerCase() === repo.toLowerCase())
		&& (selection.pr === undefined || p.target.number === selection.pr)
		&& (!selection.proposalId || p.id === selection.proposalId));
}

function currentReview(doc: PendingWorkDocument, selection: ReviewSelection): PendingProposal | undefined {
	if (!selection.proposalId && selection.pr === undefined) throw new Error("Provide pr (with optional repo) or proposalId");
	const matches = selectReviews(doc, selection);
	if (matches.length > 1) throw new Error("Multiple pending reviews for this target; select a proposalId or resolve the duplicate proposals");
	return matches[0];
}

/** Loading validates the entire canonical document, including every nested comment. */
export async function listPendingReviews(file: string, selection: ReviewSelection & { limit?: number } = {}) {
	const limit = selection.limit ?? 50;
	if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) throw new Error("limit must be 1-100");
	return selectReviews(await loadPendingWork(file), selection).slice(-limit).reverse();
}

export async function loadPendingReview(file: string, selection: ReviewSelection) {
	const proposal = currentReview(await loadPendingWork(file), selection);
	if (!proposal) throw new Error("No current pending review matches the selection");
	return { proposal, editToken: localEditToken(proposal), pendingWorkFile: file };
}

export function reviewFromProposal(proposal: PendingProposal): Omit<ReviewJsonFile, "commit"> & { commit?: string } {
	validatePendingContent(proposal);
	if (proposal.kind !== "pr-review") throw new Error("Proposal is not a PR review");
	const [owner, repo] = proposal.target.repo.split("/");
	const payload = proposal.payload;
	return { owner, repo, pr: proposal.target.number!, commit: payload.commit_id as string | undefined,
		event: payload.event as ReviewJsonFile["event"], body: payload.body as string,
		comments: structuredClone(payload.comments) as ReviewJsonFile["comments"] };
}

/** Serialize target selection and replacement together; no legacy draft IO or remote writes. */
export async function savePendingReview(file: string, review: ReviewJsonFile, deps: ReviewValidationDeps, options: DecisionLockOptions = {}, input?: PendingRevision) {
	if (input?.revision !== undefined && input.revision !== contentRevision(input)) throw new Error("Invalid proposal content fingerprint");
	const repoName = reviewRepository(`${review.owner}/${review.repo}`);
	const content = await validateReviewContent({ target: { repo: repoName, type: "pr", number: review.pr }, kind: "pr-review", payload: { event: review.event, body: review.body, comments: review.comments ?? [], ...(review.commit ? { commit_id: review.commit } : {}) } }, deps);
	return mutatePendingWork(file, doc => {
		const repo = reviewRepository(`${review.owner}/${review.repo}`);
		const current = currentReview(doc, { repo, pr: review.pr });
		const note = { at: new Date().toISOString(), source: "agent" as const, text: "Saved prospective review content; no publication or approval implied." };
		const next: PendingRevision = {
			target: { repo, type: "pr", number: review.pr }, kind: "pr-review",
			payload: content.payload,
			rationale: input?.rationale ?? current?.rationale ?? "Prospective PR review prepared from settled analysis.",
			context: [...new Set([...(current?.context ?? []), ...(input?.context ?? [])])], activities: [...new Set([...(current?.activities ?? []), ...(input?.activities ?? [])])], disposition: input?.disposition ?? "pending", notes: [...(current?.notes ?? []), ...(input?.notes ?? []), note],
		};
		if (current?.revision !== undefined || input?.revision !== undefined) next.revision = contentRevision(next);
		const { id, history, ...earlier } = current ?? {} as PendingProposal;
		const proposal: PendingProposal = { ...next, id: id ?? `proposal-${randomUUID()}`, history: current ? [...history, earlier] : [] };
		if (current) doc.proposals[doc.proposals.indexOf(current)] = proposal;
		else doc.proposals.push(proposal);
		return { proposal, proposalId: proposal.id, editToken: localEditToken(proposal), pendingWorkFile: file };
	}, options);
}

export async function clearPendingReview(file: string, selection: ReviewSelection, options: DecisionLockOptions = {}) {
	return mutatePendingWork(file, doc => {
		const current = currentReview(doc, selection);
		if (!current) return { discarded: false, pendingWorkFile: file };
		const { id, history, ...earlier } = structuredClone(current);
		current.history = [...history, earlier];
		current.disposition = "discarded";
		current.notes.push({ at: new Date().toISOString(), source: "agent", text: "Cleared prospective review; retained earlier content and notes. No remote action performed." });
		return { discarded: true, proposalId: id, pendingWorkFile: file };
	}, options);
}
