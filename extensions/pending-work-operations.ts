import { contentRevision, documentFingerprint, validatePendingContent } from "./pending-work-schema.ts";
import type { PendingRevision } from "./pending-work-schema.ts";
import { createPendingProposal, loadPendingWork, localEditToken, replacePendingProposal, updatePendingProposal } from "./pending-work-store.ts";
import type { PendingUpdate } from "./pending-work-store.ts";
import { savePendingReview } from "./pending-review-store.ts";
import { validateReviewContent, type ReviewValidationDeps } from "./review-validation.ts";
import type { DecisionLockOptions } from "./decision-lock.ts";

/** Common persistence, kind-specific content preparation. Neither publishes. */
export async function createProposal(file: string, input: PendingRevision, deps: ReviewValidationDeps, options: DecisionLockOptions = {}) {
	validatePendingContent(input);
	if (input.kind !== "pr-review") return createPendingProposal(file, input, options);
	const [owner, repo] = input.target.repo.split("/");
	return savePendingReview(file, { owner, repo, pr: input.target.number!, commit: input.payload.commit_id as string | undefined, event: input.payload.event as any, body: input.payload.body as string, comments: input.payload.comments as any }, deps, options, input);
}

export async function updateProposal(file: string, id: string, token: string, update: PendingUpdate, deps: ReviewValidationDeps, options: DecisionLockOptions = {}) {
	if (!update.note) throw new Error("A brief dated explanation is required");
	const current = (await loadPendingWork(file)).proposals.find(p => p.id === id);
	if (!current) throw new Error(`Unknown pending proposal ${id}`);
	if (localEditToken(current) !== token) throw new Error(`Stale local edit for ${id}; reload the proposal`);
	const { id: _, history, ...earlier } = current;
	const next = { ...earlier, ...structuredClone(update.changes ?? {}), notes: [...earlier.notes, structuredClone(update.note)] };
	validatePendingContent(next);
	const changed = documentFingerprint({ target: next.target, kind: next.kind, payload: next.payload }) !== documentFingerprint({ target: current.target, kind: current.kind, payload: current.payload });
	if (next.kind === "pr-review" && changed) {
		const content = await validateReviewContent(next, deps);
		next.payload = content.payload;
		if (next.revision !== undefined) next.revision = contentRevision(next);
		return replacePendingProposal(file, id, token, next, options);
	}
	// Notes, status, private rationale/context and other kinds remain local.
	return updatePendingProposal(file, id, token, update, options);
}
