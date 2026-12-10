---
name: maglev-pr-review-draft
compatibility: Requires the Maglev Maintainer extension tools and GitHub read access for draft validation.
description: Create, revise, inspect, or clear prospective Maglev PR review JSON from already-settled findings using the review JSON tools. Use automatically whenever settled actionable PR review findings emerge in any context, or when discussing a saved draft; never submits to GitHub or performs a new code review.
---

# Maglev PR review draft

This skill packages an already-decided review. Whenever settled actionable PR review findings emerge in any context, invoke this skill and save a prospective draft without waiting for a separate request. There is no review-only mode: drafts are the useful output of reviews. Report the saved proposal identity, pending-work path, and event, or the concrete blocker to saving; findings without a saved draft are not a completed handoff. Findings can come from external reviewers, API/spec reviews, manual investigation, or the maintainer. Do not invent findings, run a new review, or treat raw unvalidated reviewer output as settled evidence. If findings or the desired outcome are missing/ambiguous, ask for them or hand back to the relevant review workflow.

## Workflow

1. Resolve the PR number and call `maglev_workspace_context` with `pr`. Use returned artifact paths. A draft does not require a running Bench and does not authorize opening one.
2. When discussing or revising an existing draft, use `maglev_pr_review_draft_list` to locate it, then `maglev_pr_review_draft_load`. Merely viewing or discussing a draft does not change it; newly settled findings automatically invoke the save flow. For creation, check for an existing draft as well; preserve settled comments unless the requested replacement deliberately supersedes them. The writer updates the current pending review for that repository/PR, retaining earlier content. Select by `pr` plus optional `repo`, or by `proposalId` when loading/clearing; file-path selectors are retired.
3. Establish the settled review event and findings:
   - `REQUEST_CHANGES` for blocking findings.
   - `COMMENT` for non-blocking review notes.
   - `APPROVE` only when approval is explicitly settled; no findings alone is not approval.
   If the settled outcome is no prospective review, use `maglev_pr_review_draft_clear` rather than creating an empty/comment-only placeholder or an automatic approval. Do not clear a saved draft merely because a review failed or its output was incomplete.
4. Use the supplied review's actual evidence and validation limits to establish applicability. Do not require a reviewed SHA or add a SHA-confirmation gate solely to create a draft. For supplied findings explicitly referring to an older revision, check their continued applicability or return them for focused validation; do not silently attach stale findings to a new commit. The writer reads the live GitHub head and diff, so do not call it when live GitHub reads are prohibited. Report the limitation instead.
5. Compose a concise PR-facing summary body and separate actionable comments using the placement rules below. Each finding should explain the problem, impact/trigger, relevant evidence, and requested change. Include validation limitations only when they materially qualify a finding. Exclude temporary-file cleanup, checkout cleanliness, local artifact/log paths, agent/tool workflow, and assurances that nothing was committed or submitted. Keep those details in the conversation or maintainer notes; never paste the internal report wholesale into the draft.
6. Call `maglev_pr_review_draft_save` with `pr`, `repo: "OneBusAway/maglev"`, `event`, `body`, and optional `comments`. Inline comments use repository-relative `path`, positive `line`, `side: "RIGHT"` for new lines or `"LEFT"` for old lines, and `body`. Use only accurate commentable diff locations. The tool validates locations, not the truth of findings. If validation fails, inspect the diff and correct the anchor; use the top-level fallback only under the placement rules below. Never fabricate an anchor just to pass validation.
7. Check the tool result, including the saved commit, event, comment count, `proposalId`, and `pendingWorkFile`. Do not add a reviewer-specific SHA-confirmation gate. For findings known to refer to an older revision, flag the draft as needing revalidation before use; do not claim it is ready. Report the proposal identity, pending-work path, and outcome concisely.

## Review body versus inline comments

- **Default: one distinct actionable finding per inline comment.** Inspect the actual PR diff and anchor each finding to the relevant changed line or nearby commentable context. Keep each independent requested change in its own resolvable thread; combine manifestations only when they are genuinely the same finding.
- **Review body: concise overall summary and informational context.** Put resolved open questions, maintainer decisions, wiki/spec links, and overall validation limits here. Clearly distinguish specification decisions from implementation changes still required. Describe wiki publication status accurately; a local commit is not proof the public page is updated. Do not repeat full actionable findings in the body when they already have inline threads.
- **Top-level actionable fallback is exceptional.** Use a separately titled body item only when the finding is genuinely cross-cutting with no meaningful anchor, no suitable commentable diff location exists, or the maintainer explicitly requests body-only presentation. Explain the placement limitation in the handoff/conversation. Difficulty finding an anchor, a multi-file fix, or wanting to avoid validation is not sufficient: first inspect the relevant hunks. A changed function signature can be a meaningful anchor for an incompatible return elsewhere in that function; identify the actual failing branch in the comment.
- **Before saving:** account for every settled finding as either a separate inline comment or an explicit top-level exception. A draft with actionable findings and zero inline comments requires one of the reasons above; do not silently collapse the review into a single body. Preserve existing findings and informational decisions when restructuring.
- **After saving:** check the validated inline count and report the body/inline split. Validation failure must not silently downgrade all findings to body text. Keep genuinely unplaceable findings, explain the exception, and never invent a diff location.

## Related pending work

Use `../maglev-pending-work/SKILL.md` to find related comments, follow-up issues,
description changes, or labels across activities before creating duplicates.
`maglev_pending_work_list` provides compact summaries;
`maglev_pending_work_load` loads selected proposals together for one conversational
review of text, reasons, sources, and uncertain outcomes without individual-file
review. A PR review and follow-up issue can share context but remain separately
selectable. A no-change outcome needs only an activity note, not a proposal.
Explain contradictions and retain useful sources when refining earlier intent.

Review-draft tools are convenience wrappers over canonical pending-work proposals.
Both interfaces share kind-specific head/diff validation for review-content saves;
status, notes, and private-context-only updates remain local. There is no second
store, per-PR JSON file, export, or synchronization layer. Existing legacy files
are not discovered, imported, migrated, adopted, or removed. Use `proposalId` or
repository/PR selection, never draft-file paths. Offline review-content saves are
not implemented; report a concrete blocker rather than bypassing validation.
Saving, keeping, or selecting related work is not publication authorization, a
script request, or completion. Clear user confirmation may complete an identified
proposal through pending-work tools with a dated note; partial or
uncertain work stays pending. No result file or execution-revision match is needed.
PR decision schemas, buckets, and analysis history remain unchanged. Do not add
issue decisions or store proposals in decision observation strings.

## Durable analysis outcome

Drafts are prospective publication artifacts, not analysis history. Whenever this
flow creates or clears a draft following an analysis, follow
`../maglev-pr-analysis-record/SKILL.md` to persist the originating analysis type,
source SHA/provenance, findings or no-findings, and limitations in PR decisions.
If the originating workflow already recorded that same analysis, preserve it and
avoid a duplicate; record any newly settled revision/disposition separately.
Deleting a draft does not delete or invalidate prior analysis records. Merely
listing, loading, or manually clearing drafts is not a new code review.

## Boundaries

- Prefer `maglev_pr_review_draft_save` for settled findings and `maglev_pr_review_draft_clear` to discard the current pending review. Generic pending-work tools use the same content validation and canonical proposal; do not create a duplicate. For canonical JSON, never use shell redirection, `write`, or `edit`.
- This is a local prospective draft, not a submitted review. Never call GitHub write APIs or execute a submission script in this workflow.
- Review execution belongs to independently loaded review resources, not this skill. Neither review nor draft creation starts automatically with a Bench.
