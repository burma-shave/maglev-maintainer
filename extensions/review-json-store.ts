import { clearPendingReview, listPendingReviews, loadPendingReview, reviewFromProposal } from "./pending-review-store.ts";
import type { ReviewSelection } from "./pending-review-store.ts";
import type { PendingProposal } from "./pending-work-schema.ts";
import type { ReviewJsonFile } from "./review-json.ts";
import type { DecisionLockOptions } from "./decision-lock.ts";

export interface ReviewJsonStoreDeps { pendingWorkFile: string; lockOptions?: DecisionLockOptions }
export interface ReviewJsonArtifact {
	proposalId: string; pendingWorkFile: string; owner: string; repo: string; pr: number;
	commit?: string; event: string; body: string; commentCount: number;
}
export interface LoadedReviewJsonArtifact extends ReviewJsonArtifact {
	review: ReviewJsonFile; proposal: PendingProposal; editToken: string; markdown: string;
}
function artifact(proposal: PendingProposal, pendingWorkFile: string): ReviewJsonArtifact {
	const review = reviewFromProposal(proposal);
	return { proposalId: proposal.id, pendingWorkFile, owner: review.owner, repo: review.repo, pr: review.pr, commit: review.commit, event: review.event, body: review.body, commentCount: review.comments?.length ?? 0 };
}
export function formatReviewJsonArtifactLine(value: ReviewJsonArtifact): string {
	return `${value.proposalId} — ${value.owner}/${value.repo}#${value.pr} ${value.event} • ${value.commentCount} inline comments`;
}
export async function listReviewJsonArtifacts(params: ReviewSelection & { limit?: number }, deps: ReviewJsonStoreDeps) {
	return (await listPendingReviews(deps.pendingWorkFile, params)).map(p => artifact(p, deps.pendingWorkFile));
}
export function formatReviewJsonMarkdown(value: ReviewJsonArtifact, review: ReviewJsonFile): string {
	const comments = review.comments ?? [];
	return [
		`# PR review draft for ${review.owner}/${review.repo}#${review.pr}`, "",
		`Proposal: ${value.proposalId}`, `Pending work: ${value.pendingWorkFile}`,
		`Commit: ${review.commit ?? "unknown (not attributed)"}`, `Event: ${review.event}`, `Inline comments: ${comments.length}`, "",
		"## Review body", "", review.body, "", "## Inline comments", "",
		...(comments.length ? comments.flatMap((c, i) => [`${i + 1}. ${c.path}:${c.line} ${c.side}`, "", c.body, ""]) : ["No inline comments."]),
	].join("\n").trimEnd();
}
export async function loadReviewJsonArtifact(params: ReviewSelection, deps: ReviewJsonStoreDeps): Promise<LoadedReviewJsonArtifact> {
	const loaded = await loadPendingReview(deps.pendingWorkFile, params);
	const value = artifact(loaded.proposal, deps.pendingWorkFile);
	const review = reviewFromProposal(loaded.proposal);
	return { ...value, ...loaded, review, markdown: formatReviewJsonMarkdown(value, review) };
}
export async function clearReviewJsonArtifact(params: ReviewSelection, deps: ReviewJsonStoreDeps) {
	return clearPendingReview(deps.pendingWorkFile, params, deps.lockOptions);
}
export function parseReviewJsonCommandArgs(args: string): ReviewSelection & { error?: string } {
	const tokens = args.trim().split(/\s+/).filter(Boolean);
	if (!tokens.length) return {};
	if (tokens.length === 1 && tokens[0].startsWith("proposal-")) return { proposalId: tokens[0] };
	if (tokens.length <= 2 && /^#?[1-9]\d*$/.test(tokens[0]) && (!tokens[1] || /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(tokens[1]))) return { pr: Number(tokens[0].replace(/^#/, "")), ...(tokens[1] ? { repo: tokens[1] } : {}) };
	return { error: "Usage: /maglev-pr-review-draft [PR [owner/repo] | proposal-id]; file paths are not supported" };
}
