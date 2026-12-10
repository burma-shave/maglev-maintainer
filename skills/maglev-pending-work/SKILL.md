---
name: maglev-pending-work
description: Save, find, review, refine, discard, or complete proposed GitHub changes across activities and sessions. Use for pending issue/PR comments, reviews, follow-up issues, descriptions, labels, thread operations, child evidence, or conversational reports of work already done. Never publishes or executes handoffs.
---

# Durable pending work

Call `maglev_workspace_context` first for configured paths and capabilities.
Canonical proposals belong in `state.pendingWorkFile`, not PR decision observation
strings, per-proposal Markdown files, or session entries. Large evidence and
unaccepted child contributions belong in `artifacts.pendingContextDir`, independent
of Bench cleanup. See `../../docs/pending-work.md` for format and storage limits.

## Find and review together

1. Use `maglev_pending_work_list` with repository, target, kind, activity, and/or
   disposition filters. Default is pending; use `disposition: "all"` when earlier
   outcomes matter. Paginate using `nextOffset`. Look beyond the current activity
   before creating related work; activity links are context, not ownership.
2. Load selected proposals together through `maglev_pending_work_load`. It returns
   full current/earlier content, notes, sources, activities, and local edit tokens.
   Users do not need to supply IDs, revisions, or inspect individual storage files.
3. Summarize proposed text/actions, reasons, disagreements, and unresolved outcomes
   in one conversation. Keep distinct intent separately selectable. Explain
   contradictions rather than silently combining conflicting proposals.
4. Update the existing proposal when new evidence refines the same intent.
   Preserve useful sources and reasoning from both activities. Create a separate
   proposal for genuinely different work, not another copy of the same request.
5. Use `maglev_pending_work_create` or `maglev_pending_work_update` for accepted
   local changes. Supply the loaded `expectedToken` for updates and a brief
   absolute-UTC-dated explanation in `note`. Reload/reconsider stale edits rather
   than blindly retrying. The token protects local writes, not remote execution.
   `changes.disposition` explicitly selects pending/completed/discarded.
6. Use `maglev_pending_work_activity` to append shared notes/context. A no-change
   outcome is an activity note with no proposal. Several activities can link to
   one proposal; groups impose no execution dependencies or all-or-nothing status.

Keeping, saving, viewing, selecting, or revising work does not authorize publication,
request a script, grant approval, or mark work complete. Generate a handoff only
on a separate user request through `maglev-handoff-script`; never execute it as a
consequence of pending-work operations. PR decisions, buckets (`review`, `chase`,
`pinned`, `watch`), and analysis history remain unchanged. Do not add issue decisions.
PR analysis still follows `maglev-pr-analysis-record`; settled actionable PR findings
still require `maglev-pr-review-draft`. No findings is not approval, and failed or
incomplete analysis must not clear drafts. Review-draft tools are convenience
wrappers over the same canonical proposals; do not duplicate reviews. Both
interfaces share kind-specific GitHub head/diff checks for review-content saves.
Status, notes, and private-context-only changes stay local, as do other proposal
kinds. Use repository/PR or proposalId selection, not draft-file paths. There are
no per-PR exports, synchronization, or legacy discovery/import/migration/adoption.
Offline review-content saves are not implemented; report read-access blockers.

## Contributions

When delegation is authorized, use `maglev_pending_work_context` to create one
unique durable directory per child. Children leave proposed text, targets, evidence,
uncertainties, and sources there; they do not accept their own work into canonical
JSON. The parent discovers contributions with `action: "list"`, reads and reviews
those notes against related work, then accepts updates one at a time with local
tools. Keep disagreements and useful evidence. Cleanup is explicit, reference-aware,
and requires incorporation plus no unresolved or uniquely useful evidence;
Bench closure and age are not cleanup reasons. Coordinate active child writers.

## Follow-up is agent judgment

Compare current intent with scripts, ordinary output, user statements, saved
context, and read-only GitHub checks where useful. Clear user confirmation is
sufficient without script output, structured result files, revision tuples, or
mandatory remote checks. Optional content fingerprints are context, never proof
or completion gates. Do not add unique publication revisions, per-attempt execution
records, automatic completion rules, result importers, or a remote reconciler.

Record what happened and what remains in a dated note. For partial work, retain
earlier content and reduce the current proposal to the remaining change, leaving
it pending. Leave uncertain publication visible in notes on pending work and
investigate before repeating writes. Failure, interrupted, or missing output does
not prove that nothing was posted. Do not automatically retry writes.

Infer the target and scope from the conversation and saved context; ask only when
remaining ambiguity matters. Do not demand IDs or revisions from the user.

## Examples / policy scenarios

- **Bulk issue triage:** comments for issues 7 and 9 plus labels for 7 share an
  activity. Issue 8 needs no change: save only an activity note for it. Review
  all proposals together, not by opening individual files. "Keep these" retains
  pending work without generating a script or completing anything.
- **PR comments and follow-up issues:** a PR review, separate PR comment, and
  new issue for a broader problem share sources. The user can select the review
  while keeping the follow-up issue pending. Selecting one does not select all.
- **Single-issue comments/labels:** "I posted that comment" clearly refers to
  issue 7's loaded comment: mark that comment completed with a user-confirmation
  note; distinct label work stays pending. No output or remote check is required.
- **Later session/activity:** new evidence improves the same pending description
  for PR 12. Find work by repository/target across activities; update its stable
  proposal, add new sources/activity links, and retain useful earlier reasons/text.
  If evidence contradicts the older proposal, explain the conflict before merging.
- **Clear update:** only issue 7's proposed comment was discussed and the user
  says "I updated that issue already" to confirm posting that text. Record
  completion from context without asking for an ID or a result file.
- **Ambiguous update:** comments and labels for issues 7 and 9 were discussed.
  "I updated that issue already" does not identify scope. Ask which issue and
  whether they handled the comment, labels, or both; do not close unclear work.
- **Partial update:** one label proposal adds bug/confirmed and removes question.
  User added bug and removed question only. Retain earlier content, note their
  confirmation, and keep only adding confirmed pending. Do not complete all work.
- **Old text posted successfully:** script posted "Please add tests" while the
  current proposal says "Please add tests for empty input." Compare actual text
  and the current goal. Explain whether it suffices; keep/revise remaining intent
  or complete with a supported reason. Different fingerprints do not block judgment.
- **Text changed back:** a proposal changes and later returns to its earlier
  wording. Evidence of the earlier post may fulfill the goal, but matching text
  alone is not proof. Consider target, context, and outcome, not an extra revision ID.
- **Conflicting evidence:** output reports success but the user or current GitHub
  state disagrees. Investigate where useful; keep uncertainty visible and ask a
  focused question only if the disagreement still matters. Do not repeat a write
  merely because output is missing, nor complete from a fingerprint alone.
