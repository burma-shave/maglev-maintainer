import { REPO } from "./constants.ts";
import { savePendingReview, reviewRepository, reviewFromProposal } from "./pending-review-store.ts";
import type { ReviewValidationDeps } from "./review-validation.ts";
import type { DecisionLockOptions } from "./decision-lock.ts";
export { parseUnifiedDiff, validateCommentsAgainstDiff } from "./review-validation.ts";

export type ReviewEvent = "APPROVE" | "REQUEST_CHANGES" | "COMMENT";
export type ReviewCommentSide = "RIGHT" | "LEFT";
export interface ReviewJsonCommentInput { path: string; line: number; side?: ReviewCommentSide; body: string }
export interface ReviewJsonParams { pr: number; repo?: string; event: ReviewEvent; body: string; comments?: ReviewJsonCommentInput[] }
export interface ReviewJsonComment { path: string; line: number; side: ReviewCommentSide; body: string }
export interface ReviewJsonFile { owner: string; repo: string; pr: number; commit?: string; event: ReviewEvent; body: string; comments?: ReviewJsonComment[] }
export interface ReviewJsonDeps extends ReviewValidationDeps { pendingWorkFile: string; lockOptions?: DecisionLockOptions }

export async function writeReviewJson(params: ReviewJsonParams, deps: ReviewJsonDeps) {
	const repoFullName = reviewRepository(params.repo ?? REPO);
	const [owner, repo] = repoFullName.split("/");
	const saved = await savePendingReview(deps.pendingWorkFile, { owner, repo, pr: params.pr, event: params.event, body: params.body, comments: params.comments?.map(c => ({ ...c, side: c.side ?? "RIGHT" })) }, deps, deps.lockOptions);
	const review = reviewFromProposal(saved.proposal);
	return { ...saved, owner, repo, repoFullName, pr: params.pr, commit: review.commit, review, commentCount: review.comments?.length ?? 0 };
}
