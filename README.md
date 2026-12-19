# Maglev Maintainer

Pi package for maintaining `OneBusAway/maglev` branches and pull requests.

- **Maglev Maintainer**: the top-level package/workflow.
- **Bench**: a branch-based working environment (independent plain checkout + tmux session + `pi` window + artifacts).
- **PR Bench**: a Bench specialized by a PR association. Existing `pr-N` identities, paths, and branches remain supported; a branch Bench can acquire a PR association without being moved or restarted.

The package manifest exposes `extensions/`, `skills/`, and the packaged triage agent.
Installation and discovery depend on each deployment's Pi settings. From this
repository root, load it explicitly for isolated development as shown below;
avoid simultaneously loading the old global Maglev extension or loose skills.

## Package rename and configuration

The package is now `maglev-maintainer` (Maglev Maintainer). Package-wide commands
are `/maglev-maintainer-info` and `/maglev-maintainer-status`; PR-specific tool,
command, and skill names were preserved by the package rename; the tool naming
migration below is a separate API change. The triage agent is now
`maglev-maintainer.pr-analyst`; update any agent model overrides accordingly.
Reload Pi after updating. Local-path installs keep working from the same checkout;
this change does not rename the repository directory or modify Pi settings.

New installs default to `/var/lib/maglev-maintainer`. Existing state is **not** moved
or discovered automatically. To retain existing Benches, runtime identities, and
state, set `MAGLEV_MAINTAINER_ROOT` to your existing root (for example,
`/var/lib/maglev-pr-maintainer`) before reloading. The old explicit
`MAGLEV_PR_MAINTAINER_ROOT` environment variable remains supported when the new
variable is unset; the new variable takes precedence. Do not move active Bench
checkouts or runtime state as part of a branding change.

`package.json` is the source of runtime package identity. `extensions/identity.ts`
derives display name, package-wide commands, root configuration, and triage agent
name. Workspace context exposes these under `package` so skills can use returned
identifiers. Future renames still need to update documentation, skill prose, agent
frontmatter, and deployment overrides; identity tests detect manifest/agent/skill
drift. Stable tool names and durable Bench identities are independent of branding.

## Tool naming migration

All tools carry the stable Pi namespace `maglev` and retain fully prefixed names.
The namespace groups discovery; it does not shorten registered tool identifiers.
Reload Pi and update external allowlists, explicit tool calls, and integrations:

| Former name | Current name |
| --- | --- |
| `maglev_pr_workspace_context` | `maglev_workspace_context` |
| `maglev_pr_checkout` | `maglev_checkout` |
| `maglev_pr_companion_repos` | `maglev_companion_repos_resolve` |
| `maglev_pr_api_{start,stop,status}` | `maglev_api_runtime_{start,stop,status}` |
| `maglev_pr_review_json` | `maglev_pr_review_draft_save` |
| `maglev_pr_review_json_{clear,list,load}` | `maglev_pr_review_draft_{clear,list,load}` |
| `/maglev-pr-review-json` | `/maglev-pr-review-draft` |

Former names are not registered as aliases. Workspace capability values use the
new tool names; `reviewJsonTool` and `reviewJsonLoadTool` keys are replaced by
`reviewDraft{Save,Clear,List,Load}Tool`. The former `benchKickoffTool` and
`reviewInstructionsLoadTool` keys are removed without replacements.
State paths, draft JSON format, Bench identities, runtime identities, and lifecycle
behavior are unchanged. Metadata tool names and existing runtime skill names are
unchanged by this migration.

The subsequent skill naming cleanup replaces the following directories and
`/skill:` names, without compatibility aliases:

| Former skill | Current skill |
| --- | --- |
| `oba-workspace` | `maglev-companion-repos` |
| `maglev-api` | `maglev-api-runtime` |
| `legacy-oba-api` | `maglev-legacy-api-runtime` |
| `privileged-handoff-script` | `maglev-handoff-script` |

Reload Pi and update explicit skill paths/invocations. Workflow behavior and
metadata tool names are unchanged.

## Filesystem boundary

Storage provides one configured managed layout without changing existing disk
locations. Explicit runtime source checkouts and packaged resources are inputs,
not additional managed roots; generated runtime config, manifests and logs stay
under the selected root. Git/Docker retain their own I/O, with managed destinations
and configuration paths supplied by Storage. This is not a sandbox for subprocesses,
agent shell tools or human-executed scripts. Explicit user-requested artifact or
script output destinations remain supported. See `docs/design.md` for mechanics,
domain-policy ownership and the external-input boundary.

## Resources

- Extension: `extensions/index.ts`
  - `/maglev-benches` (all branch and PR Benches)
  - `/maglev-bench-start` (branch or `--pr` start/recovery)
  - `/maglev-bench-resolve-pr`
  - `/maglev-bench-reset`
  - `/maglev-bench-inspect`
  - `/maglev-bench-close`
  - `/maglev-bench-associate-pr`
  - `maglev_bench_list`, `maglev_bench_resolve_pr`, `maglev_bench_inspect`, `maglev_bench_start`, `maglev_bench_reset`, `maglev_bench_close`, `maglev_bench_associate_pr`
  - `/maglev-prs`
  - `/maglev-pr-review-draft`
  - `/maglev-maintainer-status`
  - `/maglev-maintainer-info`
  - `maglev_workspace_context`
  - `maglev_companion_repos_resolve`
  - `maglev_checkout` (resolve/clone Maglev source outside a PR Bench; dry-run by default)
  - `maglev_api_runtime_start` (plan/start Maglev or pinned legacy OBA; dry-run by default)
  - `maglev_api_runtime_stop` (plan/stop runtime; preserves volumes/images by default)
  - `maglev_api_runtime_status` (container state and data readiness)
  - `maglev_pr_snapshot_staleness`
  - `maglev_pr_refresh_metadata`
  - `maglev_pr_load_metadata`
  - `maglev_pr_state_query`
  - `maglev_pr_needs_inference`
  - `maglev_pr_decisions`
  - `maglev_policy_progress` (read-only check, attested record, explicitly scoped reset; local timestamp-only heuristic)
  - `maglev_pending_work_list` (compact filtered summaries; pending by default)
  - `maglev_pending_work_load` (selected proposals/activities together, including history and local edit tokens)
  - `maglev_pending_work_create` (save a structured local proposal)
  - `maglev_pending_work_update` (revise, complete, or discard with a dated explanation)
  - `maglev_pending_work_activity` (shared context and no-change notes without proposals)
  - `maglev_pending_work_context` (unique child contribution directories, discovery, and explicit reference-aware cleanup)
  - `maglev_pr_review_draft_save` (writes/overwrites the current validated prospective PR review JSON draft; never submits)
  - `maglev_pr_review_draft_clear` (deletes the current prospective PR review JSON draft)
  - `maglev_pr_review_draft_list` (lists current prospective PR review JSON drafts)
  - `maglev_pr_review_draft_load` (loads a current draft into model context for discussion)
- Skills:
  - `maglev-policy-authoring` (shared contract and authoring guidance for tracked issue/PR policies)
  - `maglev-policy-progress` (caller-owned freshness, check-before-dispatch, acceptance and checkpoint-last workflow)
  - `maglev-pending-work` (conversational review and refinement of related proposals across activities; never publishes)
  - `maglev-artifacts` (placement and organization of working artifacts; dedicated tools retain ownership of canonical state)
  - `maglev-handoff-script` (executable scripts for operations performed outside sandboxed Pi)
  - `maglev-bug-triage` (issue numbers/URLs or free-text reports; conversation-only verdict, severity, and fix effort)
  - `maglev-pr-triage`
  - `maglev-pr-review-draft` (packages settled findings as prospective review JSON; never submits)
  - `maglev-pr-analysis-record` (durable SHA-attributed history of every PR analysis, including clean and incomplete outcomes, stored in decision observations)
  - `maglev-bench` (one lifecycle skill for branch and PR environments, including PR association and reset)
  - `maglev-checkout`
  - `maglev-companion-repos`
  - `maglev-api-runtime`
  - `maglev-legacy-api-runtime`
  - `oba-api-change-review`
  - `oba-api-client-impact`
  - `oba-api-goal-check`
  - `oba-api-spec-check`
  - `oba-api-spec-finder`
  - `oba-api-pr-spec-review`
  - `oba-wiki-spec-update`
- Agents (requires `pi-subagents`):
  - `maglev-maintainer.investigator` — read-only coordination across issues and PRs; only this role delegates to analysts
  - `maglev-maintainer.issue-analyst` — read-only answers about one open or closed issue
  - `maglev-maintainer.pr-analyst` — read-only answers about one PR in a fresh context
Bench lifecycle is implemented directly in the package, not through legacy
`prrs-*` scripts. Generated privileged handoff scripts live outside package source
under the configured maintainer root.

`maglev_workspace_context` exposes the package's maintainer-root paths, current/target PR Bench conventions, artifact directories, companion repo root, and deterministic tool capability names as JSON so package skills can avoid hard-coded `/workspace` assumptions. `artifacts.plansDir` provides the general working-document home; `state.ownership` identifies canonical documents' mutating tools rather than authorizing direct edits. Context and storage path discovery are read-only, including before the root has been provisioned. Checkout creation delegates through the shared manager/storage/core APIs described in [managed repositories](docs/managed-repositories.md).

`maglev_checkout` resolves Maglev itself at `<maintainer-root>/checkouts/maglev`. Its only arguments are `apply` and `ref`; destination overrides are rejected and `$OBA_WORKSPACE` no longer changes placement. External workspace repositories are left untouched. Missing checkouts are planned by default; `apply: true` clones the remote default branch, or checks out an explicit branch/tag/SHA (`ref`) at detached HEAD in a new clone. Existing checkouts are validated and inspected without fetching, updating, switching, or resetting; a supplied ref must already resolve locally to HEAD. Dirty work is preserved. Results include `ready`, revision, branch, dirty state, and warnings. `ok: true` with `ready: false` is a plan only. Failed clones clean up only their temporary staging directory. This tool does not create a PR Bench or start services. The workspace context exposes its path and capability name; use the `maglev-checkout` skill for the safe workflow.

`maglev_companion_repos_resolve` resolves OBA companion repos under `<maintainer-root>/companion-repos`. `$OBA_WORKSPACE` no longer changes placement; external workspace repositories remain untouched. Resolution retains authorization to create missing companions through the shared checkout manager, using shallow clones with verified repository-local group sharing. Reference-only repos (`wayfinder`, `js-sdk`, mobile clients, and legacy Java) are cloned on first use and fast-forwarded when clean on `main`/`master`; editable `maglev.wiki` is cloned on first use but not pulled automatically after that. Tool warnings/notes should be carried into OBA API review reports as caveats.

Current PR queue support is read-only: `/maglev-prs` joins the GitHub snapshot, durable decisions, stale/missing decision detection, and local PR Bench status into a session report. Optional PR-number arguments filter the queue. Reports are stored as TUI-only custom entries and do not enter model context. Use `maglev_pr_state_query` when the assistant needs exact joined state in model context; it returns selected snapshot, decision, needs-inference, and PR Bench fields as JSON text through the owning tools. The `maglev-pr-triage` skill permits compact read-only Bash/jq projections of the configured GitHub snapshot only; this exception does not extend to decisions, pending work or Bench files, or any writes. Freshness checks, coverage caveats and one-PR-per-analyst backlog triage remain required.

### PR bulk-response compatibility

**Breaking change:** `maglev_pr_state_query` and `maglev_pr_load_metadata` bulk
responses may return fewer records than requested. Explicit/implicit `all`,
`needs-inference`, and multiple supplied numbers are bulk, even with one match
or a caller `limit: 1`. Only effective `numbers` selection with exactly one
supplied number (including implied selection via `prs: [N]`) keeps the existing
unrestricted response. Focused reads can still be large.

Bulk text is parseable JSON, at most 51,200 UTF-8 bytes and 2,000 lines, including
warnings and recovery guidance. Details contain the same bounded payload, not
hidden omitted records. Records retain their order as a complete prefix; an
oversized first record yields zero returned, not a partial record or later rows.
Inspect `totalSelected`, `returned`, `truncated` and `truncationCauses` before
assuming completeness. Causes are `caller-limit` and/or `output-limit`.
State-query totals are before the caller limit (and include requested missing PRs);
metadata totals count matched snapshot records. Existing missing-number fields
and source identity remain available. Oversized auxiliary lists/warnings can be
replaced by `{omitted: true, count: ..., reason: "output-limit"}` markers (`count`
is present for lists); those fields are incomplete, not empty.

For exhaustive captured coverage, follow `skills/maglev-pr-triage/SKILL.md`:
enumerate PR numbers, retain the repository and capture time, and retrieve one PR at a time
in the appropriate analyst context. Do not treat a bounded prefix as the backlog
or use repeated bulk batches to bypass parent triage policy. This changes no
selection/join/applicability logic, durable state, delegation or write ownership.

Prospective reviews are canonical `pr-review` proposals in `state/pending-work.json`. `maglev_pr_review_draft_save` creates or updates the current pending review with retained history; `maglev_pr_review_draft_clear` discards it without deleting history; `maglev_pr_review_draft_list` and `maglev_pr_review_draft_load` read the same proposals as generic pending-work tools. Save returns `proposalId` and `pendingWorkFile`, not `outputPath`. Load/clear select by repository/PR or `proposalId`; list accepts repository/PR filters (repository defaults to OneBusAway/maglev). `/maglev-pr-review-draft [PR [owner/repo] | proposal-id]` opens the read-only viewer; press `d` to discuss it. Draft-file path inputs and per-PR file exports are retired.

PR Bench start policy separates review readiness from checkout safety: draft status, failing checks, pinned decisions, stale/missing triage inference, merge conflicts, and missing stack-parent Benches are informational and never require extra acknowledgement to open a review Bench. Stale/incomplete snapshot data and existing Bench HEAD mismatches still require explicit acknowledgement; path/identity refusals and destructive reset/close safeguards remain unchanged. Merge-readiness flags are not needed to open a Bench.

The unified lifecycle preserves legacy PR checkouts and registered branch Benches.
`maglev_bench_start` takes exactly one of `branch` or `pr`; `createFrom` is
branch-only. It returns `id` for the planned or applied Bench. A planned ID alone
is not proof of existence. PR starts use `gh pr checkout`, preserve an existing
associated branch Bench's identity, verify HEAD, and complete safe partial state.

`maglev_bench_resolve_pr` maps a PR number to an existing local `id`, returning
`id: null` and `found: false` when absent. It never invents an ID or starts work.
Resolve once, then use that ID for inspect, close, or reset. Duplicate associations
are errors, not permission to choose one. List supports `ids` and `prs` filters.
`maglev_bench_reset` takes `id` and requires a PR association; it targets that PR's
snapshot head. Reset still lacks close's unpushed-commit safeguards (F1).

Start/recovery never invokes review or submits a task. Optional `context` is saved
under the original Bench's state directory and appended to a new Pi window's
system prompt only; blank context is ignored and existing Pi windows refuse it.
Dry runs write no files. Review execution is separate from lifecycle.

Use `/maglev-maintainer-status` to check root writability, snapshot availability/count, decision file status, active PR Bench count, `gh auth status`, and `tmux` availability.

## Policy triage progress

`maglev_policy_progress` owns separate `state/policy-progress.json` checkpoints
for repo/type/number/policy_id. Workspace context exposes
`state.policyProgressFile`, its ownership and `capabilities.policyProgressTool`.
The minimal [shared contract](docs/triage-policy-contract.md) has stable
`policy_id` and nonempty duplicate-free list `applicability` (`issue`, `pr`).
Policies and progress independently depend on it; there is no skill-name fallback.

Callers supply fresh timestamps, check before dispatch, accept completed work,
save required history/proposals and record the evaluated timestamp last. Checks
are read-only; idempotent retries retain completion time and older results cannot
regress progress. Explicit resets are scoped to a repository/policy, optionally
one target; drain in-flight work first. Force bypasses without deleting matches.
See [API, storage, workflow and heuristic limits](docs/policy-triage-progress.md).

Timestamp-only reuse does not establish review coverage, replace PR freshness or
analysis-history obligations, resolve pending proposals, or authorize writes.
There are no migrations or checkpoints inferred from existing decisions/prose.
Personal cache/parameter policies and alignment prompts remain untouched and
require separately authorized adoption before benefiting; this mechanism neither
executes nor activates them.

## Durable pending work

Save proposed GitHub changes in one canonical `state/pending-work.json`, separate
from PR decisions. Supporting evidence and unaccepted child contributions live
in `pending-work/context/<contribution-id>/`, independently of Bench lifetime.
Workspace context exposes `state.pendingWorkFile`, `artifacts.pendingContextDir`,
and the `pendingWork*Tool` capability names. No startup migration or directory
creation occurs. See [format, safety, and cleanup](docs/pending-work.md).

Use `maglev-pending-work` to find existing work across activities before creating
another proposal. List compact summaries by repository, target, activity, kind,
or disposition; then load selected proposals together and discuss proposed text,
reasons, disagreements, and uncertain outcomes in one conversation. Users need
not inspect individual files or provide IDs/revisions. For example, review bulk
issue-triage comments and labels together; record "issue 8 needs no change" as
an activity note with no proposed change. A PR investigation's review, comment,
and follow-up issue can share sources while remaining separately selectable.
Later-session evidence can refine the same proposal without losing earlier text.

Local mutations use full-transaction locking, stale-edit tokens, and atomic JSON
replacement. Content fingerprints are optional context, not completion gates or
publication evidence. Updates retain earlier content and dated notes. Clear user
confirmation can establish completion without output; partial work stays pending,
and genuinely uncertain publication remains visible. Saving, keeping, viewing,
or selecting work never authorizes publication, requests a script, or completes
it. Scripts are prepared only on a separate request; no executor or result
importer is registered. Cleanup requires an explicit request and refuses current
or historical references, unresolved evidence, or uniquely useful material.

PR decision schemas, buckets (`review`, `chase`, `pinned`, `watch`), and analysis
history are unchanged. Do not introduce issue decisions or store proposals in
decision observation strings. Continue using `maglev-pr-analysis-record` for
analysis and the dedicated draft tools for settled actionable PR findings.
**Current implementation boundary:** common operations provide persistence and
kind-specific operations provide content checks. Review-content saves through
both interfaces validate the live GitHub head and every inline diff location;
status/notes/private-context-only updates remain local. Offline review-content
saves are not implemented. There is one store, not synchronization or a second
review copy. Existing legacy drafts are not discovered, imported, migrated,
adopted, or removed. No per-PR JSON files or compatibility exports are produced.

Readable handoffs default to standalone Bash with visible high-level `gh` writes,
optional ordinary output capture, and no automatic completion. See
[handoff examples and validation limits](docs/handoff-examples.md) for action-specific
checks, unsupported-operation alternatives, and cross-user execution guidance.

## Review and draft skills

Code-review execution comes from separately loaded review extensions and skills,
discovered through Pi. Maglev Maintainer has no review-provider dependency,
launcher, automatic installation, or shell fallback. It loads without a review
provider or Claude CLI. Discovery makes external resources available; it does
not guarantee that a reviewer follows the maintainer history/draft policies.

**Breaking removal:** `maglev_pr_code_review`, `maglev_pr_review_instructions_load`,
the `maglev-pr-code-review` skill, and the local batch-review agent are removed
without aliases or replacements. Reload Pi and update external allowlists or
explicit invocations. Review providers own execution, publication controls, and
log retention. Existing observations, drafts, logs, and Bench artifacts are not
migrated or deleted; evidence can reference externally returned log paths.

Whenever settled actionable PR findings emerge in any context, use
`maglev-pr-review-draft` automatically to save prospective review JSON, whether
they came from an external reviewer, API/spec review, manual investigation, or
the maintainer. No separate draft request or review-only mode exists. Report the
proposal identity, pending-work path/event or a concrete save blocker. Draft handling neither starts a
Bench nor submits a GitHub review. No findings alone is not approval.

Every PR analysis also follows `maglev-pr-analysis-record`: append a self-contained
`analysis:` observation via `maglev_pr_decisions` with date, type/scope, analyzed SHA
and provenance, completion/outcome, findings/no-findings, evidence, and validation
limits. Preserve older observations across re-reviews and queue updates. This uses
the existing decision schema and tools, not a new state file. Read-only subagents
return record facts; parents save them sequentially. A clean completed code review
normally moves a PR to `review` as a potential merge candidate, without overriding
explicit holds or authorizing merge. Draft clearing does not remove analysis history.
Use decision `get` or a focused state query to answer whether a review was done,
at which SHA, and with what result; `list` omits these detailed observations.
Older-SHA or unknown-SHA records do not establish current-head review coverage.
Before selecting or launching reviews, the skills require exact analysis-history
inspection against the fresh current PR head. Completed same-SHA, same-scope code
reviews are skipped whether clean or with findings, unless a concrete new
scope/validation need or explicit fresh-review override justifies a rerun. A request
to review more PRs is not such an override. Candidate analysts return compact
history evidence; parents enforce this guardrail before dispatch. This is skill
policy, not a deterministic refusal enforced on external review tools.
Starting/recovering a Bench runs no review automatically; startup context is
background only.

## Privileged handoff scripts

Use `maglev-handoff-script` when Pi lacks GitHub write access and the
maintainer asks for a script to run in an authenticated environment. Generated
handoffs live in `artifacts.generatedScriptsDir` from workspace context:
`<maintainerRoot>/scripts/` (normally `/var/lib/maglev-maintainer/scripts/`).
They are not package source helpers or per-Bench artifacts.

Scripts request executable mode `0777`, filtered by operator umask/default ACLs
(typically `0775` with `0002` or `0770` with `0007`); missing directories use ordinary
`0777` creation too. For a newly generated existing file, add execution without
stripping inherited group write or ACL access (`chmod +x`, not fixed `chmod 0755`).
Intended users need traversable parents, not mandatory world access. No PATH
changes or OS privilege escalation are implied. By default, the generated script performs its listed
writes immediately when the human runs it; preview modes or apply/create gates
are added only when explicitly requested. Script generation and syntax validation
never execute the external write. Review generated contents before running them
under a more privileged account; rerunning a creation script may create a
duplicate unless it implements a duplicate check.

Run `/reload` to discover the skill and updated workspace context after changes.
The former `librarian` skill is now `maglev-artifacts`; the former
`maglev-pr-bench` skill is merged into `maglev-bench`. Update explicit skill paths
or `/skill:` invocations accordingly. See the tool naming migration above and unified Bench migration below for public
identifier changes.

## Branch-based Benches

Use the single `maglev-bench` skill for both branch and PR environments. PR
association enriches the same Bench without changing its identity or paths.
Use `/maglev-benches` and `/maglev-bench-*` for all lifecycle operations.
The duplicate `maglev_pr_bench_{list,inspect,start,reset,close}` tools and
`/maglev-pr-benches`, `/maglev-pr-bench-{start,reset,close}` commands are removed,
without aliases. Internal PR queue/review discovery views remain available.

Workspace capabilities now use `benchListTool`, `benchInspectTool`,
`benchStartTool`, `benchCloseTool`, `benchResetTool`, and `benchResolvePrTool`;
former `generalBench*Tool` keys are removed. No checkout or artifact paths move.
Unified commands default to plans; apply with `--apply`, plus explicit override
flags when warnings require acknowledgement. The former PR-specific interactive
confirmation commands are replaced by these explicit plan/apply commands.

All Benches use the same lifecycle implementation. `maglev_bench_start` opens an
existing `origin` branch, explicitly creates one when `createFrom` is supplied,
or opens a PR when `pr` is supplied instead of `branch`.
Initial scope is `OneBusAway/maglev`, not arbitrary repositories. IDs are stable
`branch-<slug>-<hash>` names, separate from Git branch names; the hash includes the
repository and exact branch name, avoiding slash/case/slug collisions.

Examples (commands default to plans; add `--apply` to execute):

```text
/maglev-bench-start feature/routing
/maglev-bench-start --pr 123
/maglev-bench-resolve-pr 123
/maglev-bench-reset <returned-bench-id>
/maglev-bench-start feature/new-work --from origin/main --apply
/maglev-benches
/maglev-bench-inspect <bench-id>
/maglev-bench-close <bench-id> --keep-checkout --apply
/maglev-bench-associate-pr <bench-id> 123 --apply
```

Equivalent tool inputs:

```json
{"branch":"feature/routing"}
{"pr":123}
{"branch":"feature/new-work","createFrom":"origin/main","apply":true,"context":"Background goals and constraints; not an automatic task."}
```

An unassociated branch Bench needs no PR snapshot or triage decision. Start/recovery
never pulls or resets existing work. Startup context has the same semantics as PR
Bench context: only a new Pi window receives it, and it triggers no task or review.
A new branch does not track its base branch automatically.

Definitions are stored atomically at `benches/<id>/bench.json`. Existing `pr-N`
checkouts/sessions are discovered without requiring a manifest. Internal PR queue/review views
include only associated Benches; the public list tool includes all Benches. Association
requires a matching PR head repository and branch from the snapshot and refuses
another existing Bench for that PR. It never changes identity, checkout, session,
or artifact paths. PR-start resolution, ID-based reset, PR review, workspace context, and API runtime
resolution follow that association. `maglev_workspace_context` also accepts
`benchId`, mutually exclusive with `pr`.

Cleanup protects dirty and ignored files, commits on all live local refs (including
HEAD, other branches and stash), and unknown preservation state. Reflog-only
history is excluded. A missing/deleted upstream is safe when all local commits
are reachable from cached remote refs (for example, after merging into main).
Checks use **locally cached remote refs**, without fetching; refresh them with
`git fetch origin --prune` before cleanup, then inspect again. Push or otherwise
preserve any remaining local-only work before removing a checkout.
`allowDirty: "any"` acknowledges ignored-file loss; `allowLocalCommits: true`
separately acknowledges committed-work loss or unknown preservation. `allowStale` is only a PR-head acknowledgement and does
not bypass commit protection. `removeCheckout: false` stops tmux without deleting
work/artifacts. CLI equivalents are `--allow-dirty`, `--allow-local-commits`,
`--allow-stale`, and `--keep-checkout`. Identity/path errors remain refusals.

## Issue and PR investigation setup

**Breaking rename:** replace `maglev-maintainer.pr-investigator` with
`maglev-maintainer.investigator` (including model overrides) and
`package.prInvestigator` with `package.investigator`. Restart unavailable old
sessions from the original brief, findings and references. No state migration.

Load the package and `pi-subagents`, reload, enable subagents and check all three
workspace identities with `subagent({action: "list", capabilities: true})`.
Check the launching runtime's inherited limit, `PI_SUBAGENT_MAX_DEPTH` and
`maxSubagentDepth` in subagent settings (default 2); agent overrides can only
tighten the limit. Confirm with a fixture launch: parent → Investigator → Analyst
requires depth 2; direct analysis needs 1. Report blocked targets if nesting
fails rather than importing histories or assuming the configured limit wins.

Commission `package.investigator` with an objective, scope, constraints and
authorized sources. Candidate rows are optional. For snapshot work, handle
freshness and required refresh yourself and supply the capture identity.
The Investigator and Issue Analyst assume a sandbox with `gh` authenticated
using a read-only token. With live reads authorized, the Investigator searches
compact GitHub results by topic, kind and state, refining terms from answers.
For example, ask “What work addresses GTFS validation?” or restrict scope to
two supplied issues with no live search. Search limits and gaps are reported.

Open and closed issues go to the Issue Analyst; open PRs go to the unchanged
PR Analyst. At most three analysts run at once across both kinds. Closed and
merged PRs are leads only: no history retrieval, assignment or PR analysis
record just for discovery. Only the maintainer session records actual PR
attempts, including failures.

The Investigator uses inline answers when sufficient. If a preview omits material evidence or attribution, it reads
the Analyst’s saved final answer using the output path from `pi-subagents`.
This restriction on `read` is an agent instruction, not a filesystem sandbox.

For refinements, use the Investigator’s
latest run ID, not its mission ID. A resumed Investigator may remember an answer
but be unable to locate the original Analyst. It checks availability first, then
resumes the relevant Analyst or, if authorized, gives a fresh
Analyst the same issue or PR, exchange and evidence basis. It reports the fallback or
blocker explicitly. If the Investigator itself expires, give a new Investigator
the objective, constraints, prior findings and references.
Ask it to distinguish reconstruction gaps, changed evidence and corrections.

## Direct issue questions

Call workspace `package.issueAnalyst` directly with `context: "fresh"`, one
open or closed OneBusAway/maglev issue, focused questions and either supplied
evidence or permission to use live `gh` reads in the sandbox with a read-only
token. No PR refresh or nested delegation is needed. Resume the same analyst
by latest run ID for follow-ups. If unavailable, give a replacement the original
exchange and evidence references; require reconstruction or explicit gaps.
Issue answers and linked leads are not PR analysis or durable issue records.

## Direct PR questions

For an authorized single-PR inquiry, call `package.prAnalyst` from workspace
context directly with `context: "fresh"`. No nested delegation is required.
Supply the PR, authorized evidence references, snapshot identity, questions,
time frame and constraints. Whether called directly or through the Investigator,
the analyst works without skills. Factual questions need no queue classification.
For recommendations, supply criteria directly, not skill paths. Specify when
only supplied evidence is authorized or stale offline use is permitted.
The maintainer-facing session handles refresh, acceptance and required analysis history.

For a follow-up, resume the same analyst with `subagent({action: "resume",
id, message})` using its latest run ID. Keep the original evidence unless you
request an update; ask what changed and distinguish corrections from new facts.
If expired, give a fresh analyst the same target, relevant exchange and evidence
references. Require reconstruction or explicit gaps, never silent substitution.

## Delegated PR triage

The `maglev-pr-triage` skill delegates each selected PR's detailed discussion,
review, commit, and blocker analysis to `maglev-maintainer.pr-analyst`.
The parent includes bucket definitions, applicable prioritization rules, expected
output and any review-history checks in the assignment. Pass PR number, snapshot identity, as-of
timestamp, cwd and maintainer constraints—not the full PR metadata or parent transcript. The
analyst retrieves only its assigned PR through the deterministic tools and
returns a compact recommendation with action, evidence, readiness, confidence,
and decision basis. The parent orders the queue and saves accepted decisions
sequentially; children cannot write decisions, refresh snapshots, or mutate PR
Benches/GitHub. Analysis is metadata triage, not a substitute for code review.

Install/load `pi-subagents` alongside this package. Agent discovery uses
`pi.subagents.agents` in `package.json`; run `/reload` after resource changes.
The agent explicitly loads this package's extension for its read-only tool
allowlist. It inherits the deployment's model choice; configure
`subagents.agentOverrides.maglev-maintainer.pr-analyst.model` in Pi
settings to choose a different analysis model. Multiple PRs use bounded fresh
context fanout (at most three active analysts). If delegation is unavailable,
triage reports the blocker rather than silently loading every PR into the parent.

## Live API runtimes

Use the `maglev-api-runtime` and `maglev-legacy-api-runtime` skills to start, inspect, or stop local
services. These skills manage service lifecycle only and do not prescribe any
subsequent use of the running service. All three `maglev_api_runtime_*` tools take
`implementation: "maglev" | "legacy"`.
For Maglev, select one of `pr`, `benchId`, or `workingDirectory` (defaults to current checkout).
A PR associated with a branch Bench resolves to its original checkout, preserving
runtime identity. Use the stable `benchId` to stop that runtime even after removing
the Bench's registry entry.
Legacy uses packaged Docker assets and the pinned Java release in
`assets/legacy-oba/VERSION` (currently 2.7.1), with matching source cached under
`<maintainer-root>/runtimes/source/oba-<version>`. Authorized start uses the shared
checkout manager to create a shallow clone of tag `v<version>` with verified local
group sharing. Plans/status never create source caches; creation errors stop
build/start before Compose assets are published. Existing caches are inspected,
not updated or reconfigured. It runs published Maven artifacts, not local Java edits.

Example tool inputs:

```json
{"implementation":"maglev","pr":1470,"apply":true}
{"implementation":"legacy","apply":true}
```

Start and stop default to planning only. Status never starts services.
Docker Engine, Compose v2, Git (legacy source cache), and network access are required.
Start builds images and waits for a successful OBA response with non-empty agencies;
initial Java bundle/build startup can take many minutes. `timeoutSeconds` defaults
to 1800 for each build command and readiness wait. Both use Sound Transit's KCM
static GTFS feed by default and no realtime, API key `test`, and loopback ports
4000 (Maglev) / 8080 (legacy). Choose `port` and `gtfsUrl` on first start if needed.

Generated config, Compose JSON, runtime manifest, and build/command logs live in
`<maintainer-root>/runtimes/<runtime-id>/`, never in the source checkout. Docker
project names include the maintainer root and target identity; fixed global
container names and host MySQL ports are not used. Simultaneous runtimes still
need distinct host ports. Saved feed/port configuration is reused; for different
settings use a separate maintainer root to avoid reusing an incompatible bundle.

Stop preserves GTFS/database volumes and images. `removeVolumes: true` explicitly
destroys project data; `removeImages: true` removes project-local built images,
not all shared images. Failure leaves containers available for inspection and
returns log guidance. Services persist after Pi exits: stop them explicitly,
and stop Maglev before removing its PR Bench checkout. Bench teardown is separate.
The legacy asset provenance and transitive dependency caveats are documented in
`assets/legacy-oba/README.md`.

## Development

From this repository root, load only this package for isolated development:

```bash
pi --no-extensions --no-skills -e ./extensions/index.ts --skill ./skills
```

Delegated triage additionally requires loading `pi-subagents`. Run deterministic
unit tests and individual syntax checks with:

```bash
for file in extensions/*.ts testdata/*.ts tests/*.test.ts; do
  node --check "$file" || exit
done
npm test
git diff --check
```

The current `npm run check` expands multiple filenames but Node checks only the
first (open F6). The loop above checks all files; it is not a TypeScript typecheck.

Tests live in `tests/`; shared test fixtures and factories live in `testdata/`.

## Shared-root deployment

The managed root can be shared by trusted execution users of one operator.
Provision the owning group, membership and traversable parents outside the
package. There is **no package group setting** or execution-user registry.
Credentials, `gh` authentication, HOME/PATH and login context remain external;
do not store tokens or credential dumps as shared artifacts. Shared group write
is collaboration, not isolation between mutually trusted accounts.

For a **new, empty root only**, an operator with deployment authority can use
an operator-selected group and location, for example (substitute both values):

```sh
root='/absolute/chosen/maintainer-root'
shared_group='your-operator-selected-group'
install -d -m 2775 -g "$shared_group" "$root"
# Select in each execution user's login/service environment before launching Pi:
umask 0002
export MAGLEV_MAINTAINER_ROOT="$root"
```

For group-only access, provision `2770` instead and use umask `0007` in **both**
execution contexts. These are human provisioning examples, not startup commands.
Arrange group membership and any ancestor traversal separately. Setgid directories
inherit group identity and directory setgid; **setgid alone does not inherit
access permissions**. Umask `0002` normally yields files/directories `0664`/`2775`,
while `0007` yields `0660`/`2770`. A restrictive `0077` remains restrictive.
Optional default ACLs can coordinate access inheritance, but ACL tools are not a
runtime dependency or prerequisite; the package neither sets ACLs nor changes
the process-wide umask or ownership.

Shared state, exclusive sibling replacements, lock metadata, contribution notes,
Bench context, reports, runtime configuration and retained logs request normal
`0666` file / `0777` directory creation, filtered by deployment policy. Executable
handoffs request `0777` (typically `0775` or `0770`), without resetting inherited
group write or ACL access. Private invocation-local scratch remains private;
its restrictive modes must not constrain retained/promoted content. Atomic rename
publishes the new inode's access metadata, not the old destination's permissions.
Checkout staging is beneath the managed parent and publication does not copy
staged mode bits onto the newly reserved destination.

**Existing installations:** root provisioning alone does not repair descendants.
Before switching execution contexts, separately review existing state, locks,
contexts, repositories and artifacts for a one-time operator adjustment. Coordinate
writers first; review owning groups and access on files/directories separately,
retain directory setgid, executable distinctions and any ACL policy. Do not apply
blanket recursive modes, change Git's deliberately read-only objects, or remove
active locks. Normal discovery, plans and reuse never recursively chmod/chown or
repair permissions. Older package versions can recreate owner-only replacement
files: a one-time adjustment does not permanently compensate for old writers.

Filesystem sharing does **not** transfer tmux sockets, user-owned processes or
Docker daemon resource ownership between accounts. Those remain external
execution-context concerns, as do publication authorization and Git trust.
No account-switching test or OS-inheritance certification is part of package
validation; tests check package creation/publication choices in isolated fixtures.

## Repository sharing and trust

All four managed creation paths verify repository-local
`core.sharedRepository=group` on new clones. Existing repositories are not
reconfigured or migrated. Sharing is separate from group membership, filesystem
permissions/umask/ACL provisioning, and Git's per-user ownership trust. The
package never writes global Git trust configuration or changes ownership.
See [shared access and scoped Git trust](docs/managed-repositories.md#shared-access-and-git-trust)
for operator setup, exact-path trust, and directory-scoped trust where supported
by the installed Git version. Never default to universal trust.

## Module layout

The extension keeps Pi-specific adapter code separate from ordinary TypeScript functions:

- `extensions/index.ts` — Pi registration only: commands, tools, schemas, UI calls, and tool-result formatting.
- `extensions/identity.ts` — manifest-derived package identity, display name, command names, and root configuration.
- `extensions/tool-namespace.ts` — stable `maglev` tool grouping metadata, independent of package branding.
- `extensions/constants.ts` — repo names, schema versions, bucket constants, snapshot staleness threshold, and login sets.
- `extensions/paths.ts` — the shared maintainer root path plus all root-relative state, checkout, bench, and pending-work paths.
- `extensions/storage.ts` — single-root facade with pure named state, repository, Bench, evidence, runtime, scripts, and plans locations; injectable filesystem and explicit repository-parent provisioning. Existing disk locations are unchanged.
- `extensions/storage-layout.ts` — root-free resource/child validation and staging, lock, temporary-sibling, context, and incomplete-marker path recipes; lexical containment is not a symlink sandbox.
- `extensions/storage-filesystem.ts` — root-free native adapter and injectable `StorageFilesystem` mechanics, including identity's synchronous packaged manifest read. Domain modules retain authorization, transaction, validation, preservation, and cleanup policy.
- `extensions/paths.ts` — compatibility exports projected from the production Storage instance, not independent child-root configuration.
- `extensions/checkout-core.ts` — root-independent staged cloning, local sharing verification, checkout inspection, exclusive publication, and cleanup.
- `extensions/checkout-manager.ts` — conventional destinations and clone policy shared by standalone, Bench, companion, and pinned legacy creation.
- `extensions/companion-definitions.ts` — shared known companion URLs, canonical names, aliases, and reference/editable policy.
- `extensions/types.ts` — shared GitHub snapshot, decision, and PR Bench types.
- `extensions/schemas.ts` — TypeBox schemas for Pi tool parameters.
- `extensions/utils.ts` — generic helpers for timestamps, subprocesses, atomic JSON writes, and Pi tool result formatting.
- `extensions/github-core.ts` — pure GitHub metadata normalization helpers.
- `extensions/github.ts` — GitHub metadata refresh operation with injected `gh` runner and snapshot writer.
- `extensions/triage.ts` — metadata selection and needs-inference operations over loaded snapshot/decision state.
- `extensions/triage-tool-results.ts` — model-visible selected metadata and compact decision/discovery outputs.
- `extensions/queue-core.ts` — read-only queue grouping/formatting for `/maglev-prs` from snapshot, decisions, and PR Bench state.
- `extensions/pr-response-budget.ts` — shared request classification and final UTF-8/line budgeting for complete bulk record prefixes.
- `extensions/state-query.ts` — joined JSON state query for selected PRs so exact fields can enter model context without ad-hoc scripts.
- `extensions/review-json.ts` — convenience review-draft save wrapper over canonical proposals.
- `extensions/review-json-store.ts` — draft listing/loading/clearing, proposal selection, and Markdown formatting.
- `extensions/review-validation.ts` — shared head/diff validation and Git quoted/renamed path decoding.
- `extensions/pending-review-store.ts` — canonical repository-specific review selection/save/discard with retained history.
- `extensions/pending-work-operations.ts` — shared kind-specific content operations for generic pending-work tools.
- `extensions/pending-work-schema.ts` — strict versioned JSON validation, optional content fingerprints, retained content, and dated notes.
- `extensions/pending-work-store.ts` — locked atomic persistence, stable proposal IDs, stale local edits, and explicit status/content updates.
- `extensions/pending-work.ts` — compact filtered summaries, selected loading, and shared activity notes.
- `extensions/pending-work-context.ts` — durable unique child contribution directories and explicit reference-aware cleanup.
- `extensions/pending-work-tools.ts` — namespaced local tool schemas/registration over shared pending-work domain functions.
- `extensions/policy-contract.ts` — shared two-field policy validation and distinct-policy ID collision checks.
- `extensions/policy-progress.ts` — deterministic key, eligibility, timestamp comparison, attested updates and scoped reset.
- `extensions/policy-progress-store.ts` — versioned checkpoint validation and locked atomic persistence.
- `extensions/policy-progress-tools.ts` — thin check/record/reset Pi schema and adapter.
- `extensions/decisions.ts` — decision normalization and ordinary decision store operations.
- `extensions/decision-lock.ts` — cross-process locking for complete decision mutations; bounded wait and manual orphan recovery.
- `extensions/status.ts` — maintainer-root/state availability and command readiness checks.
- `extensions/state-core.ts` — file-based snapshot/decision load/write helpers with injectable paths.
- `extensions/state.ts` — production state helpers wired to the maintainer root paths.
- `extensions/workspace-context.ts` — config/path/context payload for skills that need to run inside the same Maintainer framework.
- `extensions/companion-repos.ts` — deterministic OBA companion repo resolver/updater for API/spec review skills.
- `extensions/maglev-checkout.ts` — safe standalone Maglev checkout resolution and staged cloning.
- `extensions/api-runtime.ts` — isolated Docker runtime planning, generated config, startup/readiness, inspection, and teardown.
- `extensions/api-runtime-tools.ts` — Pi schemas/registration and per-runtime mutation serialization.
- `extensions/snapshot-staleness.ts` — simple local snapshot age/staleness check shared by tools and skills.
- `extensions/bench-core.ts` — shared branch-based lifecycle planning/execution, with PR-specific resolution/reset safeguards.
- `extensions/bench.ts` — shared discovery/inspection, lifecycle operations, PR association, and PR compatibility views.
- `extensions/bench-registry.ts` — stable identity, definition validation, and atomic manifest storage.
- `extensions/bench-tools.ts` — the single public Bench lifecycle API and commands, with PR-to-ID resolution.
- `extensions/bench-command-args.ts` — deterministic branch/PR start and stable-ID command argument parsing.
- `extensions/bench-context.ts` — caller-supplied startup context persistence outside the source checkout.

Domain modules should expose ordinary reusable functions with domain names, such as `listPrsNeedingInference`, `loadPrMetadata`, `buildStateQuery`, `listBenches`, `inspectBench`, and `saveDecision`. Any Pi tool/command infrastructure details should be adapted in `extensions/index.ts`.

`maglev_pr_snapshot_staleness` performs the simple local freshness check used by skills before PR metadata-dependent work. The default staleness threshold is `SNAPSHOT_STALE_AFTER_HOURS` in `extensions/constants.ts`, currently 4 hours.

Metadata refresh currently uses `gh pr list` followed by per-PR `gh pr view` calls. It is intentionally sequential and bounded by the tool `limit` parameter, which defaults to 200 and is capped at 500. If refresh is parallelized later, keep concurrency conservative to avoid GitHub rate-limit bursts and keep the snapshot facts-only.

## Maintainer root

All maintainer-owned state is rooted at `/var/lib/maglev-maintainer` by default. Set `MAGLEV_MAINTAINER_ROOT` to override it for development or non-system installs. For shared system use, make the root writable by a `maglev-maintainer` group and add maintainer users to that group. Root-relative paths are:

```text
/var/lib/maglev-maintainer/
  plans/ (general/cross-PR working documents and reports without a Bench)
  state/
    github-snapshot.json
    decisions.json
    decisions.json.lock/ (temporary exclusive mutation lock)
    pending-work.json (canonical proposed changes, activities, retained content and notes)
    pending-work.json.lock/ (separate temporary mutation lock)
    policy-progress.json (latest accepted completed per-policy issue/PR timestamps)
    policy-progress.json.lock/ (separate temporary mutation lock)
  pending-work/
    context/<contribution-id>/ (durable child notes and supporting evidence)
  benches/
    pr-N/ (manifest, caller context files, review logs and reports)
    branch-<slug>-<hash>/ (same artifacts; optional PR association)
  checkouts/
    maglev/
    pr-N/
    branch-<slug>-<hash>/
  scripts/
    <operation>-<subject>.sh (generated privileged handoffs, cooperative executable creation)
  runtimes/
    <runtime-id>/runtime.json, compose.json, config.json, runtime.log
    source/oba-<version>/
  companion-repos/
    maglev.wiki/
    js-sdk/
    ...
```

### Evaluation evidence and legacy state

Decision basis describes the facts evaluated, not the facts present when a file
was last written. `headOid` identifies evaluated code; `discussionUpdatedAt`
identifies the latest captured human comment/review-summary activity considered.
Snapshot fetch time and decision save time are not proof that newer evidence was
evaluated. An unchanged SHA and discussion watermark survive a simple refetch.

Older snapshots can derive their current discussion watermark from captured
comments/reviews (or PR creation time for empty discussion). Older decisions are
not backfilled from current facts: missing attribution remains unknown and needs
explicit reassessment. No destructive state migration is required. The watermark
excludes commits and known bots; same-timestamp discussion edits and uncollected
inline review threads remain coverage limitations.

Recommendation applicability has three states:
- `current`: known evaluated head and human-discussion watermark match the snapshot.
- `superseded`: a known head or discussion mismatch requires reassessment, regardless
  of commit dates or save time; historical evidence is retained.
- `unknown`: missing/invalid attribution cannot establish applicability and requires
  reassessment (a known mismatch takes precedence and remains `superseded`).

This is not completed code-review coverage, approval, successful CI, or permission
to merge. Snapshot age and CI/merge-readiness are separate concerns; changing only
checks or merge state does not supersede code/discussion applicability.

Decision reasons/observations are durable text: use absolute dates like `maintainer chased on 2026-09-05`, not relative phrases like `chased today`.

Decision upsert defaults to `decision.mode: "recommendation"`. Explicit basis is
retained exactly (including partial attribution); omitted basis preserves the prior
basis or stays unknown for a new decision. Newer snapshot facts never replace it.

Use `decision.mode: "record-only"` for failed, incomplete, blocked, or otherwise
non-accepted analysis attempts. It merges/deduplicates supplied observations under
the existing lock while preserving bucket, priority, reason, source, `decidedAt`,
and basis from the locked read. Without a prior decision it creates a neutral
blocked-analysis `review` placeholder with unknown applicability. Caller-supplied
recommendation fields do not change an existing recommendation in this mode.
Ordinary recommendation replacement still requires preservation of older
observations and is not a general atomic-history or same-PR concurrency solution.

For example, after explicitly evaluating captured facts:

```json
{"operation":"upsert","pr":123,"decision":{"mode":"recommendation","bucket":"watch","reason":"2026-10-10 contributor response needed","basis":{"snapshotFetchedAt":"2026-10-10T00:00:00Z","headOid":"0123456789abcdef0123456789abcdef01234567","discussionUpdatedAt":"2026-10-09T12:00:00Z"},"observations":["analysis: at=2026-10-10T01:00:00Z; type=metadata-triage; sha=0123456789abcdef0123456789abcdef01234567; status=completed; outcome=not-applicable; summary=contributor response needed"]}}
```

To retain an unsuccessful attempt without reevaluation:

```json
{"operation":"upsert","pr":123,"decision":{"mode":"record-only","bucket":"review","reason":"2026-10-10 blocked analysis","observations":["analysis: at=2026-10-10T02:00:00Z; type=metadata-triage; sha=unknown; status=blocked; outcome=unconfirmed; summary=required evidence unavailable"]}}
```

These illustrative observations are abbreviated; production records follow
`maglev-pr-analysis-record` for provenance, scope, evidence, and validation limits.
The save result and focused `maglev_pr_state_query` expose `applicability.status`,
`reasons`, and `head`/`discussion` comparisons with `evaluated` and `current` values.
Compact needs-inference results carry those comparisons plus current
`discussionUpdatedAt`; queue reports show applicability and the previous bucket/
reason on reassessment rows. Full observations remain in focused decision/query
results, not compact backlog summaries. Legacy records missing evidence stay
readable and need explicit reassessment; recording failures does not clear that
need. None of these outputs establishes CI readiness or general review coverage.

Decision upsert/delete holds a cross-process filesystem lock for the entire
read-modify-write. Contention is bounded; locks are never automatically reclaimed
by age or PID. See [decision mutation locking](docs/decision-mutation-locking.md)
for cancellation, failure, and safe manual orphan recovery.

Working reports and handoffs use `artifacts.targetReportsDir` for the selected PR
or branch Bench (association preserves its original directory). With no applicable
Bench, use returned `artifacts.plansDir`, not checkout-local `tmp/`. Explicit user
output paths take precedence, subject to repository instructions. Canonical state,
review JSON, and runtime artifacts remain tool-owned.

No Pi session custom entries should be used for canonical workflow state.

## Known limitations

- Reset does not yet protect displaced unpushed commits as close does (F1).
  Preserve committed work before resetting a Bench.
- Legacy evaluation attribution remains unknown until explicit reassessment.
  Discussion watermarks do not cover same-timestamp edits or uncollected inline
  threads. Historical freshness findings F3/F4 require independent closure
  verification; neither mutation locking nor this scoped change is a full
  freshness/coverage audit.
- Queue refresh keys, interactive TRIAGE tabs, and manual marking are planned,
  not features of the current read-only `/maglev-prs` report.
