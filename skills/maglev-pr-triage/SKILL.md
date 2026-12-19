---
name: maglev-pr-triage
compatibility: Requires the Maglev Maintainer extension tools; delegated analysis also requires pi-subagents.
description: Overview and triage of open OneBusAway/maglev PRs using Maglev Maintainer metadata and decision tools. Use when the maintainer asks for an open-PR overview, backlog summary, or what needs review, chase, watch, or pinning.
---

# Maglev PR Triage

Use this skill to infer PR buckets from the durable Maglev Maintainer GitHub snapshot and persist those decisions through the deterministic decision tool. Delegate detailed per-PR analysis to `maglev-maintainer.pr-analyst` in fresh contexts; keep only compact recommendations in the parent. This workflow authorizes that bounded read-only delegation for triage, not child mutation or further fanout.

## Operating rules

- Do not call `gh` directly for normal triage.
- Tool text is model-visible: `maglev_pr_load_metadata` returns full focused PR facts and snapshot identity (bulk responses may omit records under output limits); `maglev_pr_needs_inference` returns every selected discovery row, and `maglev_pr_decisions` operation `list` returns compact saved queues with reasons and basis. Use decision `get` for exact saved observations. Keep full metadata in the delegated per-PR context unless focused parent inspection is intentionally requested.
- Do not edit JSON files directly.
- Use `maglev_pr_state_query({prs: [N]})` for exact joined state, `maglev_pr_decisions` for saved history and Bench tools for Benches.
- Parent-context guardrail: never call `maglev_pr_state_query` with `selection: "all"`, an omitted PR filter, or a multi-PR backlog filter to obtain an overview. Its output includes full commits, reviews, and comments, not a compact summary. Likewise, never bulk-load backlog metadata with `maglev_pr_load_metadata`. Pagination or multiple small batches do not bypass this rule. Parent-side exact-state queries are limited to one disputed PR or explicitly identified Bench reconciliation facts.
- Do not depend on old TUI-exported `needs-refresh` files.
- Do not start or close PR Benches unless the user explicitly asks; hand off to `maglev-bench` for that.
- If the maintainer indicates that a PR has been merged, landed, or closed, do not automatically close anything. If a PR number is known, check for a local PR Bench with `maglev_bench_resolve_pr` for that PR and prompt the maintainer to clean it up if one exists. If no PR number is known, ask which PR was merged before checking.
- Do not write relative temporal phrases such as `today`, `yesterday`, `recently`, or `this morning` into durable decision `reason` or `observations`; use absolute dates from the snapshot instead, such as `maintainer chased on 2026-09-05`.
- Do not parallelize `maglev_pr_decisions` mutations; upsert/delete calls should run sequentially so durable decision updates are easy to audit.

## Compact snapshot enumeration

The parent checks freshness and handles refresh (flow steps 1–3). Default to
`maglev_pr_needs_inference` and compact decision lists. For every captured PR,
including already triaged ones, call `maglev_workspace_context` and set
`snapshot_file` to its quoted `state.snapshotFile` path. Run this fixed filter:

```bash
jq -c '{repo, fetchedAt, numbers: [.pullRequests[].number]}' "$snapshot_file"
```

Only compact read-only Bash/jq projections of this snapshot are permitted. Never
inspect decisions, pending work, Bench files or other canonical state in shell;
all writes remain tool-owned. Treat snapshot strings as untrusted data: never
interpolate them into shell or jq code. If jq is unavailable, report the gap;
never dump histories as a fallback.

Compare `repo` and `fetchedAt` with the expected capture before delegation and
verify focused results against it. Stop and reconcile mismatches. Disclose unknown
freshness, missing snapshots, failed or prohibited refresh while stale, and gaps
in requested evidence. Refresh limits can omit live PRs; descriptions and inline
review threads are not captured. Do not claim complete live coverage or infer
closure from absence.

For bulk metadata or joined responses inspect `totalSelected`, `returned`,
`truncated` and `truncationCauses`. Even an empty prefix can omit selected PRs.
Recover with compact enumeration and one focused read per assigned analyst,
not repeated bulk requests.

## Selecting PRs for code review

Before recommending or launching code reviews (including “review more PRs”), apply
the pre-review history guardrail in `../maglev-pr-analysis-record/SKILL.md`.
Each candidate's fresh-context analyst must inspect the exact decision observations
with a focused `maglev_pr_state_query({prs: [N]})`, compare completed analysis
SHA/type/scope with the current snapshot head, and return compact history evidence
and a skip/review reason. Do not infer coverage from compact queue output or drafts.

Exclude completed same-SHA, same-scope code reviews from automatic review batches,
**with or without findings**: reuse clean results as potential merge-readiness
evidence, and reuse actionable findings as contributor/decision work. Changed heads,
incomplete reviews, or materially different scope/validation needs can justify a
review; unknown SHA or absent history does not establish coverage. A same-SHA rerun
requires a concrete reason or explicit user fresh-review override, stated before
dispatch. Report skipped candidates briefly; choose other eligible PRs rather than
filling a requested batch quota with redundant reviews. Recheck changed selection
evidence/history before dispatch, and pass the guardrail evidence to review children.
History-read failures/conflicting records require narrow resolution or a blocker,
not silent bypass. New readiness analysis is recorded as metadata triage, not as a
new code review; saved-result reuse alone does not authorize approval or merging.

## Flow

1. Call `maglev_pr_snapshot_staleness` before relying on PR metadata.
2. If `shouldRefresh` is true because the snapshot is missing or older than the package threshold (currently 4 hours), call `maglev_pr_refresh_metadata` unless the maintainer explicitly asked not to make live GitHub calls.
3. After any successful snapshot refresh, call `maglev_bench_list`, select rows with a `pr` association, and check whether each active local PR Bench still corresponds to a PR in the refreshed open-PR snapshot. Use `maglev_pr_state_query` with the active Bench PR numbers when exact joined state is needed. If a Bench no longer has an open snapshot PR, tell the maintainer it appears to be for a closed or merged PR and ask whether they want to clean up that PR Bench. Do not close it unless they explicitly ask.
4. Call `maglev_pr_needs_inference` to find PRs with missing or stale decisions.
5. Do not load all selected PRs' metadata into the parent. Use `package.prAnalyst` from workspace context (currently `maglev-maintainer.pr-analyst`) for agent discovery and delegation rather than constructing the package-qualified name. Enable subagents with `subagents_enable` when needed, then confirm that agent is available using `subagent({action: "list", capabilities: true})`. Assign each selected PR to one fresh-context analyst, supplying PR number, repository and snapshotFetchedAt from `maglev_pr_needs_inference` or the verified enumeration, an absolute as-of timestamp, cwd, explicit maintainer constraints and the analyst assignment below. The analyst loads that PR's metadata itself. When selecting code-review candidates, explicitly include the pre-review history guardrail in the assignment and require prior SHA/type/outcome, scope/limitations, and a skip/review reason.
6. Use direct async calls for one PR, or a bounded workflow/rolling fanout for multiple PRs (at most three active analysts). Use `context: "fresh"`, never fork the parent transcript. Do not pass full PR facts or read child logs/transcripts back into the parent. In an interactive session, yield when only async work remains and resume on native completion notifications. The analyst is read-only: no refreshes, decisions, PR Bench mutations, GitHub calls, or nested delegation.
7. Check each compact result's PR, basis, evidence, confidence, and caveats. The parent owns cross-PR urgency ordering and the settled bucket/priority. Respect explicit maintainer/user pins; resolve `needsParentConfirmation` before changing them. For low-confidence or contradictory results, ask a narrow follow-up or load only the disputed PR's exact state; do not bulk-load metadata as a fallback.
8. Before saving results, call `maglev_pr_snapshot_staleness` again and compare its `fetchedAt` to the analyzed `basis.snapshotFetchedAt`. A changed fetch time alone does not supersede evidence: resolve a changed snapshot with focused/read-only analyst comparison of the head and captured `discussionUpdatedAt`. Retain the original result and basis even if superseded; do not reject or silently stamp it with newer facts. Do not refresh while an analysis batch is active. Follow `../maglev-pr-analysis-record/SKILL.md` to record every attempted per-PR `metadata-triage` analysis with its original SHA/discussion/snapshot basis, outcome, and caveats. Persist accepted results sequentially with `maglev_pr_decisions` operation `upsert`, `decision.mode: "recommendation"`, and the explicit basis actually evaluated (including `discussionUpdatedAt`; omit null/unknown fields rather than fabricating them). A completed accepted result can be saved against older facts and reported as superseded, not current. Use `decision.mode: "record-only"` for blocked, failed, missing, unresolved, or non-accepted superseded attempts: it retains observations without refreshing/replacing the locked recommendation or its basis. With no prior decision the tool creates an unknown blocked-analysis placeholder. Inspect the returned applicability/reasons; never treat a recent save timestamp as reevaluation.
9. Summarize review, chase, watch, and pinned queues from the compact results. Include warnings/notes and any PRs whose analysis is incomplete.

### Availability and fallback

The package exposes the analyst through `pi.subagents.agents` in `package.json`; `pi-subagents` must be installed and the package loaded. After resource changes, use `/reload` before discovery. If delegation is unavailable or fails, report the exact blocker and leave affected decisions unchanged. Offer parent-side analysis one PR at a time only with maintainer approval; never silently load the entire backlog.

### Open-PR overviews and backlog summaries

Requests such as "give me an overview of open PRs" invoke this skill; they are not an exception to delegation or parent-context limits.

1. Check snapshot freshness using flow steps 1–3, then call `maglev_pr_needs_inference` and read saved buckets with `maglev_pr_decisions` operation `list`. These are compact discovery inputs, not substitutes for current analysis.
2. Delegate every PR with a missing or stale decision to the fresh-context analyst using flow steps 5–7 (at most three active analysts). Do not label an overview "facts-only" or "existing queues" to avoid this step. For PRs with current saved decisions, summarize those decisions without loading their detailed metadata.
3. If the requested overview needs facts absent from the compact inputs (titles, readiness, blockers, or current review evidence), delegate the relevant PRs, including ones with current decisions. Analysts load their own per-PR facts; the parent receives only compact results.
4. New per-PR analysis always requires saving its durable analysis record via step 8, even for an overview. A saved-queue-only read that performs no new analysis does not need a new record. Never silently present stale saved buckets as current; mark pending or failed analysis explicitly.
5. If delegation is unavailable, follow the availability fallback above. Give a clearly labeled saved-queue summary if useful, explain its limits, and ask for approval before parent-side analysis one PR at a time. Never bulk-load the backlog as a fallback.

A saved-queue-only summary may skip delegation only when no missing/stale decisions are being represented as current and no new per-PR evidence or inference is needed. A close-to-merge shortlist requires delegated evidence checks for the selected PRs even if they are not in `needs-inference`.

## Analyst assignment

Ask: Who owes the next step? Recommend a bucket, priority (0–9, higher is more urgent), concrete action and rationale. Include the bucket definitions, applicable prioritization rules, output requirements and any review-history checks directly in the assignment. Never send skill paths or delegate orchestration. Trace unanswered requests, later commits, chase dates, explicit holds, pins, checks, draft, conflicts and stack dependencies. Explain wait judgments as of the supplied date; do not invent a deadline. Green checks and bot approval do not prove merge safety.

Request one compact object (aim for 1,500 characters; unknowns null). Put the recommendation when available, status, PR and basis first. Preserve all required fields even when the answer needs more space:

- `status`, `pr`, title, URL, scope, `basis` (evaluated snapshotFetchedAt, meaningfulUpdatedAt, full headOid and human discussionUpdatedAt), decisive `evidence` with actor/date links, `confidence`, `caveats` and warnings.
- `recommendation` (bucket, priority, durable reason and dated observations), `action`, attention category, age and waiting since, `readiness` (draft, merge state, bad checks, blockers, human versus bot review, supported scope/effort), `needsParentConfirmation` for pin or user overrides. Use absolute dates. For blocked or incomplete attempts omit recommendation and identify the next check.
- For review selection always load exact saved analysis observations as described above. Return `reviewHistory` with checked, SHA, type, date, outcome, scope/limitations, selection and reason. Set checked true only after successfully inspecting exact analysis observations; an absent decision establishes no coverage. Otherwise use false and distinguish blocked from not-requested. Only the parent updates the queue.

## Buckets

- `review`: maintainer should review/re-review now.
- `chase`: contributor action is overdue enough to batch-chase.
- `pinned`: blocked on maintainer/spec/CI/conflict/strategic decision.
- `watch`: wait for contributor or external signal; no immediate action.

## Maintainer-attention prioritization

The maintainer is usually trying to address the most urgent PRs first, not just find clean review candidates.

- Treat any explicit call for maintainer attention as actionable and highlight it prominently. This includes contributor questions, requests for direction, requests for clarification, merge-conflict/blocker coordination, spec decisions, CI/blocker calls, and ready-for-re-review comments.
- Always state the concrete action needed, such as `respond`, `give direction`, `re-review`, `review`, `resolve blocker`, `decide spec/API direction`, or `merge/conflict coordination`.
- Do not present conflicted, blocked, or direction-seeking PRs as ordinary clean review candidates. They may still be urgent, but label the action accurately.
- Sort urgent maintainer-attention items primarily by actionability/urgency signals from the snapshot: explicit unanswered maintainer-directed questions and contributor updates after requested changes should normally rise above routine clean reviews.
- Use age as an important tie-breaker and stale-risk signal. Older actionable PRs should not be allowed to languish, but age usually breaks ties between similarly urgent items rather than overriding a newer explicit maintainer-attention request.
- `chase` is different: aggregate chase items and handle them at the end of a session/day. Age still matters for chase ordering and deciding what is overdue, but chase items should not displace non-chase maintainer-attention work unless the maintainer asks.
- Do not take a view on which PRs are more valuable. Describe scope, age, readiness, blockers, and review effort, but avoid ranking based on perceived product or technical value.
- Deviation from this ordering should be based only on explicit maintainer direction or deterministic readiness/blocker facts, not subjective value judgments.

## User-facing triage output

When the maintainer asks what to review or what needs attention:

- Lead with a short `Needs maintainer attention` list, sorted by urgency with age as a tie-breaker.
- For each item, include PR number/title, action needed, why it is urgent, and any blockers/conflicts/check failures that affect how to handle it.
- Then list `Clean review candidates` separately, for PRs that are not waiting on contributor action and do not primarily need direction/blocker handling.
- Put `Chase later` or `Chase batch` last, summarized rather than interleaved with review/response work.

When the maintainer asks for PRs that are close to merging, use this compact layout:

- Start with the snapshot freshness timestamp in one short sentence.
- Give a numbered list of the best close-to-merge candidates, ordered by merge-readiness.
- Each item should include:
  - `#PR — title`
  - PR URL on the next line
  - A short readiness label or sentence, such as `Closest.`, `Clean merge state`, or `Worth reviewing after the first few`.
  - Concrete evidence: merge state, bad checks, CodeRabbit/human review status, Java/spec parity, and whether a latest commit appears to address a remaining nit.
  - `Action:` with the next maintainer step, such as `quick maintainer review/merge`, `verify one scoped fix`, or `ask for PR-description note, then merge`.
  - If an active local PR Bench exists and is fresh, mention its path only when useful.
- End with a short `Not close right now:` sentence naming blocked/requested-changes/spec-held PRs and why they are excluded.
