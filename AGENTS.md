# AGENTS.md

## Project and development scope

**Maglev Maintainer** is the Pi package in this repository for maintaining
`OneBusAway/maglev`. It unifies metadata triage, Bench lifecycle, review tools,
API/spec skills, and durable maintainer state. Read existing code and workflow
context before changing it. See `README.md` for the current resource/module
inventory and `docs/design.md` for architecture and explicitly planned UI work.

Develop in the active repository checkout, not a hard-coded workspace path.
On this host that checkout is `/home/pi/maglev-pr-maintainer`; other installations
may differ. Maintainer state and target Maglev source are separate from package
source. Use `maglev_workspace_context` for configured paths, and
`maglev_checkout` when target source is needed outside a Bench.

Do not edit old global extensions, skills, or helper scripts without an explicit
request. Historical migration references included:

```text
/home/ubuntu/.pi/agent/extensions/maglev-pr-triage-tui.ts
/workspace/agentic/skills/maglev-pr-triage/SKILL.md
/workspace/agentic/skills/maglev-pr-worktree/SKILL.md
/workspace/bin/prrs-start
/workspace/bin/pr-worktree
/workspace/bin/prrs-teardown
```

Those paths are historical, not prerequisites, and are absent on this host.
The package implements lifecycle operations directly; it does not wrap those
helpers or require a separate `/workspace/maglev` checkout. GitHub commands
must name the repository explicitly.

## Naming and Bench lifecycle

- **Bench**: a branch-based environment with stable identity, independent plain
  checkout, tmux/Pi session, background startup context, and artifacts.
- **PR Bench**: a Bench optionally associated with a PR, using the same lifecycle.
- Legacy PR Bench identities are `pr-<PR>`; branch Bench IDs are
  `branch-<slug>-<hash>`, independent of Git branch names. Definitions live at
  `benches/<id>/bench.json` under the maintainer root.
- Association preserves identity, branch, paths, session, and artifacts.
- New Pi windows run from the checkout root without an initial task or automatic
  kickoff. Optional `context` is background via `--append-system-prompt`, only
  when launching a new Pi window; existing sessions are not modified.

Use Bench terminology, not “worktree,” as the primary workflow name. The single
`maglev_bench_*` lifecycle API starts by branch or PR and returns a stable ID.
Resolve existing PR associations with `maglev_bench_resolve_pr`; inspect, close,
and reset take only that ID. Reset requires a PR association. Duplicate PR
lifecycle tools/commands are not registered; PR review and metadata remain PR-facing.

Start, reset, association, and close tools default to plans. Apply only on an
explicit request. Inspect first, show warnings, and preserve identity/path
refusals. Draft/conflicted/failing/pinned PRs, stale/missing triage inference,
and absent stack-parent Benches are informational, not start blockers. Stale or
incomplete snapshots and existing HEAD mismatches still require acknowledgement.

Close protects dirty/ignored files and local-only commits on live refs (including
HEAD, other branches, and stash), not just checkout cleanliness. Remote-ref
checks are cached; fetch/prune and inspect again before deletion unless network
calls are prohibited. A missing upstream alone is not unsafe if remote refs
preserve all live local commits. File/head overrides do not acknowledge committed
work loss. `removeCheckout: false` stops tmux while preserving checkout/artifacts.

Reset currently checks dirty files but does **not** protect unpushed committed
work (open finding F1). Preserve displaced work before reset; do not describe
reset as having close's commit safeguards.

## Architecture and canonical state

Keep deterministic domain functions separate from Pi registration/adapters.
Tools, commands, TUI, and skills are clients of the same domain functions.
Skills provide policy/inference, not alternate JSON mutation implementations.

Canonical state is durable files under `/var/lib/maglev-maintainer` by default,
overridden by `MAGLEV_MAINTAINER_ROOT` (legacy explicit `MAGLEV_PR_MAINTAINER_ROOT`
is accepted when the new variable is unset). Existing state is never moved or
implicitly discovered on rename; keep the configured root stable for active
Benches/runtimes. Runtime identity is derived from `package.json` through
`extensions/identity.ts`; workspace context exposes package-qualified identifiers.
Pi custom entries may hold display-only
reports, never canonical workflow state.

### GitHub snapshot: `state/github-snapshot.json`

- Written only by metadata refresh; facts derived from GitHub only.
- No inferred buckets, manual overrides, session entries, or local Bench state.
- Includes PR refs/head, activity, discussions/reviews, checks, files, and
  GitHub-derived meaningful activity/stack metadata.
- Check snapshot staleness before metadata-dependent work; refresh when needed
  unless live GitHub calls are prohibited.
- `skills/maglev-pr-triage/SKILL.md` permits compact read-only parent Bash/jq snapshot
  discovery only. Other canonical state reads use owning tools; all writes remain
  tool-owned. This does not change backlog delegation or analysis-history policy.

### Decisions: `state/decisions.json`

- Written through `maglev_pr_decisions`, never ad-hoc scripts.
- Buckets: `review | chase | pinned | watch`; `triage` and `bench` are display-only.
- Preserve unrelated decisions; validate timestamps and durable reason text.
- Use absolute dates in reasons/observations, not “today” or “recently.”
- Upsert/delete hold a filesystem lock across the complete read-modify-write,
  then write atomically. See `docs/decision-mutation-locking.md` for contention,
  cancellation, failure, and manual orphan recovery. Never steal a lock by age.

Example:

```json
{
  "pr": 1362,
  "bucket": "watch",
  "priority": 3,
  "reason": "maintainer chased on 2026-09-05; wait for contributor update",
  "observations": ["requested changes still open"],
  "decidedAt": "2026-09-05T01:24:43.957Z",
  "source": "skill",
  "basis": {
    "snapshotFetchedAt": "2026-09-05T01:21:51.636Z",
    "meaningfulUpdatedAt": "2026-09-05T01:05:38Z",
    "headOid": "3bc474b..."
  }
}
```

### Policy progress: `state/policy-progress.json`

- Use `maglev_policy_progress` for contract-dependent issue/PR timestamp
  checkpoints; discover `state.policyProgressFile` and `policyProgressTool` from
  workspace context. Never mutate the document with ad-hoc scripts.
- Policies explicitly declare stable `policy_id` and duplicate-free list
  applicability; no skill-name fallback, registry or inferred legacy checkpoints.
- Callers acquire fresh timestamps and check before dispatch. Parents accept
  completed assessments, save required PR analysis history/pending proposals,
  then record progress last for the timestamp actually evaluated. Failed or
  incomplete attempts and failed required saves must not advance progress.
- Checkpoints do not replace decisions, PR head/discussion freshness, analysis
  observations, code-review history or pending work. Pure skips create no new
  analysis record; attempted PR analysis still requires its durable record.
  Surface unresolved proposals/owner decisions even when assessment is skipped.
- Timestamp matches are heuristics, never review coverage, action authorization
  or publication. Force preserves old checkpoints; explicitly reset when prior
  completions are unusable, after stopping/draining in-flight scoped work.
- No personal policy or alignment adoption without separate authorization.
  See `docs/triage-policy-contract.md` and `docs/policy-triage-progress.md`.

### Pending work: `state/pending-work.json`

- Use `maglev-pending-work` and local `maglev_pending_work_*` tools for proposed
  GitHub changes and shared activity notes. One validated JSON document retains
  earlier content and dated explanations; do not mutate it with ad-hoc scripts.
- Workspace context exposes `state.pendingWorkFile`, `artifacts.pendingContextDir`,
  and `pendingWork*Tool` capabilities. Large evidence and unaccepted child notes
  live in unique `pending-work/context/<contribution-id>/` directories, not Benches.
- List existing work across activities before creating proposals; load selected
  proposals together and discuss them in one conversation, without individual-file
  review. Refine related intent, explain contradictions, and preserve sources.
  Example: bulk triage comments/labels share context; "issue 8 needs no change"
  is an activity note with no proposed change. PR comments and follow-up issues
  share evidence but remain separately selectable.
- Parents review and accept child contributions one at a time. Cleanup is explicit
  and reference-aware; preserve historical links, unresolved and uniquely useful
  evidence. Bench closure or age alone never authorizes deletion.
- Local edit tokens, locks, and atomic replacement protect local persistence;
  optional content fingerprints are not remote proof or completion gates.
  Infer clear conversational updates without demanding IDs/revisions/results.
  Record clear user confirmation with a dated note; keep partial/uncertain work
  pending and retain earlier content. Ask only when remaining ambiguity matters.
- Saving, keeping, viewing, or selecting work neither authorizes publication nor
  requests a handoff nor completes it. No GitHub-write executor or result importer.
- PR decision schemas, buckets (`review | chase | pinned | watch`), and analysis
  history remain unchanged. Do not add issue decisions or store proposals in
  decision observation strings; required PR analysis records still use decisions.
- Review-draft tools wrap canonical pending-work reviews. Both interfaces use the
  same kind-specific head/diff validation for review-content saves; status/notes
  stay local. Select by repository/PR or proposalId, never draft-file paths.
  No per-PR JSON exports, synchronization, or legacy import/migration/adoption.
  Offline review-content saves are not implemented; report the read-access blocker.
  See `docs/pending-work.md` for format, local concurrency, and manual-edit limits.

## Workflow responsibilities

### Commissioning an investigation

Use workspace `package.investigator` (the former PR-only coordinator was renamed)
in a fresh context for authorized issue, PR or mixed investigations. Give the
objective, scope, constraints and authorized sources. Check depth as described
in README. For snapshot work, handle freshness and required refresh before
dispatch and supply the snapshot identity. Issue-only work needs no PR refresh.
Optionally restrict candidates; do not forward histories. Authorize bounded
delegation to `package.issueAnalyst` for open or closed issues and `package.prAnalyst`
for open PRs. Closed and merged PRs are unexamined leads only. The parent alone
accepts results and records actual PR attempts, not issue answers or discovery hits.

For one issue, call `package.issueAnalyst` directly in a fresh context with the
issue, questions and authorized evidence. Resume the same analyst for follow-ups.

### Direct PR questions

When authorized, use workspace `package.prAnalyst` directly in a fresh context
with one target, authorized references, snapshot identity, questions and criteria.
No nesting or triage classification is necessary. Keep refresh, acceptance and
required records in the maintainer-facing session.

### Triage

Use compact needs-inference/decision outputs in the parent. Delegate one PR per
fresh-context `maglev-maintainer.pr-analyst`; that child loads only its
assigned PR using `maglev_pr_load_metadata` and returns a recommendation/basis.
Supply criteria and required output directly; analysts do not load skills.
The parent owns ordering, decisions, persistence, and final acceptance. Intentional
focused parent inspection of one selected PR remains supported. Do not use live
`gh` calls for normal snapshot triage or bulk-load discussions into the parent.

Meaningful activity excludes bot/status churn. Current head-change timestamp and
basis-stamping limitations remain open findings F3/F4; do not claim they are fixed.

### Durable PR analysis history

After any analysis of an identified PR (code, API/spec/client/goal, metadata
triage, manual investigation), follow `maglev-pr-analysis-record`. Save an
`analysis:` observation through `maglev_pr_decisions`, including absolute date,
analysis type/scope, full analyzed SHA and provenance (or explicit unknown),
completion status, findings/no-findings, evidence paths, and validation limits.
Get the existing decision and preserve all older observations/SHAs before appending;
parent orchestrators own serialized persistence for read-only children. Reports,
logs, mission summaries, and drafts alone are not canonical analysis history.
Failed/incomplete attempts also need records, but must not imply clean coverage.
A clean completed code review normally means `review`/potential merge candidate,
not approval; explicit pins and unresolved holds remain authoritative. Answer
history questions using decision `get`/focused state query and distinguish old-SHA
analysis from current-head coverage. Draft deletion never erases this history.
Before selecting or launching code reviews, inspect exact history and fresh current
head. Skip completed same-SHA, same-scope reviews with or without findings; require
a concrete new scope/validation reason or explicit fresh-review override for reruns.
Generic requests to review more PRs are not overrides. Read-only candidate analysts
return compact history evidence and the parent applies the guardrail before dispatch.
Reuse is not a new code review or approval; this is not a post-review SHA gate.

### Reviews and drafts

Code-review execution belongs to independently loaded review resources, discovered
through Pi. This package provides no review runner, kickoff, or fallback.
`maglev-pr-review-draft` packages already-settled findings from any review source;
it must not invent findings or submit reviews. OBA API review is a distinct
behavior/client/spec review, not a replacement for general code review.

Review execution and draft creation are never invoked by Bench start/recovery.
Whenever settled actionable PR review findings emerge in any context (external review, API/spec,
manual investigation, or maintainer discussion), invoke `maglev-pr-review-draft`
and save them automatically. No separate draft request or review-only mode exists.
A review handoff must include the saved proposal identity, pending-work path/event,
or a concrete save blocker.
No findings alone is not approval; failed/incomplete reviews must not clear drafts.

Prefer `maglev_pr_review_draft_save` and its clear tool for settled findings.
Generic pending-work tools share their canonical proposals and kind-specific
validation; never manually mutate canonical JSON or create duplicate reviews. Keep summary/comments PR-facing; report local
housekeeping separately. External reviewer execution and publication behavior
are owned by that provider; resource discovery does not guarantee adherence to
the maintainer history/draft policies.

### Documents and privileged handoffs

Follow `maglev-artifacts` for working artifacts: returned `artifacts.targetReportsDir`
for PR or branch Bench reports; returned `artifacts.plansDir` when no Bench applies.
Use returned concrete destinations rather than reconstructing managed layout.
Consult `state.ownership` for canonical documents and mutate them only through
their owning tools.
Respect explicitly requested destinations. Repository documentation intended for
commit belongs in the repository. Do not default reports to checkout-local `tmp/`.

Generated privileged scripts belong in `artifacts.generatedScriptsDir`; request
executable mode `0777` filtered by operator umask/default ACLs (typically `0775`
or `0770`). Missing directories use ordinary `0777` creation. Add execution to a
newly generated existing file without stripping inherited group write or ACL
access; never reset it to fixed `0755` or repair unrelated paths.
Follow `maglev-handoff-script`: human execution performs writes
immediately unless preview/apply gates were explicitly requested. Generation and
syntax validation never authorize executing the script or publishing to GitHub.

## Current UI versus planned UI

`/maglev-prs` is a read-only transcript report with optional PR filters, not an
interactive refresh/marking/tab queue. `/maglev-benches` lists all local Benches.
The review JSON viewer is implemented. Unified Bench lifecycle commands default
to plans and require `--apply` plus any explicit warning-acknowledgement flags. A queue refresh key, TRIAGE tab,
and manual marking UI remain planned; use tools/skills for those operations now.

## Testing and isolated development

From this repository root:

```bash
pi --no-extensions --no-skills \
  -e ./extensions/index.ts \
  --skill ./skills \
  --name "Develop Maglev Maintainer"
```

Avoid loading old global resources alongside the package. Delegated triage also
requires `pi-subagents`; load it explicitly when testing that workflow in isolation.

Run `npm test` for deterministic tests. The existing `npm run check` glob command
checks only the first file (open F6). Until corrected, check each file explicitly:

```bash
for file in extensions/*.ts testdata/*.ts tests/*.test.ts; do
  node --check "$file" || exit
done
git diff --check
```

This is syntax validation, not TypeScript typechecking. Test cross-process state
mutations with isolated temporary files, never real maintainer state. Verify Pi
extension loading separately from unit tests when registrations change. Never
commit, push, publish, or run destructive lifecycle tests without authorization.

## Compatibility / migration

No runtime compatibility reads from old maintainer paths are supported. Copy
state into the configured root before use if preservation is required. Installation
and cutover status is deployment-specific; do not assume global package settings
from historical instructions.
