# Design: Maglev Maintainer

This document describes implemented architecture unless a section is explicitly
marked planned. See `../README.md` for the current resource inventory and known
limitations; deployment/cutover status depends on the local Pi settings.

## Naming

- Top-level workflow/package: **Maglev Maintainer**
- General branch-based working environment: **Bench**
- PR specialization of a Bench: **PR Bench**
- Existing PR Benches contain:
  - root-relative plain checkout path, currently `/var/lib/maglev-maintainer/checkouts/pr-N`
  - local branch `pr-N`
  - tmux session `pr-N`
  - tmux window `pi` running `pi` from the checkout root

UI says **Bench** generally and **PR Bench** for PR-specialized operations. The implementation uses independent plain checkouts rather than git worktrees.

Package identity is read from `package.json` by `extensions/identity.ts`, which
derives display name, package-wide command names, root environment/default, and
triage agent identity. Workspace context exposes these as `package` fields.
PR-specific tool/command names and durable Bench IDs are not branding identifiers.
The legacy explicit root environment variable is accepted only as a configuration
alias; no legacy state paths are auto-discovered. Keep existing roots configured
across renames to preserve active Bench paths and Docker runtime identity. See
README for rename/cutover guidance.

## Managed repository creation

Legacy runtime applied start calls `checkoutLegacySource(version, { apply: true })`
for `<maintainer-root>/runtimes/source/oba-<version>` with shallow tag selection
`v<version>`. Creation/inspection errors stop Compose publication/build/start.
Planning and status do not provision source directories. Runtime execution owns
cancellation/logging and the later build/readiness lifecycle, not the manager.

Creation follows `workflow/tool → CheckoutManager → Storage + checkoutCore`.
`extensions/storage.ts` is the configured-root facade: it reuses
`resolveMaintainerRoot()` and accepts an injectable `StorageFilesystem` as `fs`.
Its pure layout covers state documents, checkouts, Bench metadata/reports,
companions, pending contribution evidence, runtimes/sources, scripts, and plans.
`bench`, `benchContext`, `companion`, `legacySource`, `contribution`, and `runtime`
resolve named resources; canonical companion aliases remain workflow policy.
All locations retain the existing disk layout. Construction and resolution do
not provision even a missing root. `paths.ts` exports projections of the
production Storage instance rather than another layout implementation.

`extensions/storage-layout.ts` owns root-independent lexical containment and
auxiliary path recipes: `scopedChild`, `lockPaths`, `temporarySibling`,
`checkoutStagingPrefix`, `stagedCheckout`, `incompleteCheckoutMarker`, and
`benchContextPath`. Resource identities reject invalid names; scoped children
allow nested relative artifact paths but reject absolute substitutions and
escaping traversal. This is not symlink security or a filesystem sandbox;
existing domain lstat/realpath refusals must remain in place.

`extensions/storage-filesystem.ts` provides the root-free `nativeFilesystem`
adapter and narrow `StorageFilesystem` interface. It preserves native errors,
exclusive creation flags, modes, metadata and file handles. Identity's synchronous
packaged-manifest read uses this adapter, avoiding an identity/Storage import
cycle. Consumers can inject a subset of mechanics without selecting a root.
Production consumers use the shared Storage instance or root-free injectable
filesystem interfaces. Workspace context is a read-only projection of that
layout, including `artifacts.plansDir`, scripts, pending evidence, stable target
Bench reports, legacy runtime files and selected-Bench runtime identity paths.
No target reports directory is invented for a general request. `state.ownership`
maps canonical document paths to their owning mutating tools; exposing a path
does not authorize editing it as an ordinary working artifact.

Shared managed writers use ordinary native creation modes: `0666` for files
and `0777` for directories, filtered by the operator's umask/default ACLs.
Setgid parents supply group identity, not access by themselves. Atomic sibling
replacements, contribution notes, Bench context, mutation locks/owner metadata,
snapshot/decision/Bench-definition JSON, runtime configuration and retained logs
follow this convention. No process-wide umask, group setting or post-creation
permission repair is applied. Invocation-local scratch containers may remain
private; retained or promoted content must not inherit private creation modes.
Executable artifact guidance requests `0777` at creation under the same policy.

Only explicit `ensureDirectory(parent)` provisions managed repository parents;
it never creates the final repository destination. Layout and native mechanics
do not own authorization, locking protocols, validation, history, preservation,
or cleanup eligibility. Those policies remain in their domain modules.

`extensions/checkout-manager.ts` provides `checkoutMaglev(options)`,
`checkoutBench(benchId, options)`, `checkoutCompanionRepo(nameOrUrl, options)`, and
`checkoutLegacySource(version, options)`. Destinations are respectively
`checkouts/maglev`, `checkouts/<bench-id>`, `companion-repos/<canonical-name>`, and
`runtimes/source/oba-<version>` under storage.root. Companion names, URLs, and
aliases use the existing repository definitions. The manager provisions only
for authorized missing-target creation; plans and existing-checkout reuse do
not provision directories. Bench uses GitHub CLI cloning; companions are shallow;
legacy sources are shallow and pinned to a version tag.

`extensions/checkout-core.ts` has no root configuration or workflow categories.
It requires an existing parent, inspects root/origin identity, stages clones with
verified repository-local group sharing, runs new-clone-only preparation, reserves
the target exclusively, and publishes without overwriting competitors. Partial
targets are preserved and marked incomplete; future resolution fails closed.
See [managed repository API contracts](managed-repositories.md) for options,
structured outcomes, execution injection, and cleanup responsibilities.

`maglev_checkout` is a thin schema/manager/result adapter with only `apply` and
`ref` arguments. It rejects destination overrides. Workspace context discovers
the same storage-derived standalone path without writes; `$OBA_WORKSPACE` does
not affect standalone placement and external repositories are untouched.

Clone policy is separate from updates/lifecycle: existing checkouts are not
fetched, switched, reset, or configured by the manager/core. Standalone ref
selection is bounded to new-clone preparation; Bench PR/branch selection, registry,
sessions, companion reference fast-forwards/wiki freshness, and runtime build/start
remain workflow-owned. Each workflow retains its own creation authorization.

## External inputs and subprocess boundaries

Runtime `workingDirectory` is an explicit source input, potentially outside the
managed root; package assets remain with the package. Neither redefines Storage.
Source/package reads use the filesystem interface while runtime manifests,
Compose/config files and logs use `storage.runtime(id)` destinations. Compose's
build context may be external; its generated config bind-mount path is managed.
Plans and status do not provision files or append runtime logs.

Git and Docker retain their own I/O. CheckoutManager supplies storage-derived
managed clone destinations; checkout-core supplies staging paths through pure
layout helpers. Bench Git commands use resolved checkout paths; Docker Compose
commands use the resolved managed manifest/config paths and project identity.
This boundary does not intercept subprocess internals, Docker volumes, agent
shell tools or human-executed handoff scripts. Explicit user-selected script
output destinations remain supported without becoming another managed root.
`tests/api-runtime.test.ts` verifies external source/generated output separation
with mocked service execution, not live Docker or cross-user permissions.

## Filesystem architecture guardrails

`tests/storage-boundary.test.ts` recursively scans production extension sources.
Only `storage-filesystem.ts` may import/re-export/require/dynamically import bare
or `node:` filesystem modules. Only storage-owned layout modules may contain
focused conventional-directory and auxiliary-file recipes. Fixtures exercise
both bypasses and permitted use. Layout contract tests provide stronger semantic
coverage of operational/discovery parity across configured roots.

The shell check rejects straightforward literal filesystem command invocations,
command arrays, shell payloads and simple redirection forms. It permits intended
Git, GitHub CLI, Docker and tmux execution. Review of `utils.ts`, checkout-core,
Bench execution, runtime execution and their callers found those adapters use
argument arrays; status root writability now uses filesystem access rather than
shell `test`. Pi startup's quoted shell command launches Pi and the operator's
shell; it is not a filesystem bypass.

These regex source checks are guardrails, not a TypeScript/shell parser or a
sandbox. They can flag literal examples and cannot prove the absence of aliases,
computed imports/commands, compound-shell tricks, obfuscated path recipes or
third-party I/O. They do not inspect Git/Docker internals, Docker volumes, user
shell tools, or human-executed handoff scripts. Changes to subprocess adapters
still require manual review of destinations and authorization.

## Policy progress

`policy-contract.ts` defines the minimal stable `policy_id` and list applicability
interface. Policy instances, authoring guidance and progress independently depend
on it. `policy-progress.ts` owns deterministic eligibility, key/timestamp
comparison, completion attestations and non-regressing updates.
`policy-progress-store.ts` validates version 1 state, locks the complete mutation
with the existing lock protocol on its own file, and atomically replaces it via
the Storage filesystem boundary. Missing-file checks and discovery are read-only.
`policy-progress-tools.ts` is the thin check/record/reset Pi adapter.

`Storage.policyProgressFile` is separate canonical state owned only by
`maglev_policy_progress`, advertised through workspace ownership and
`policyProgressTool`. It stores latest successful evaluated timestamps, not
verdicts, proposals or attempt history. No migration or inferred checkpoints
from decisions, PR analysis observations, GitHub snapshots or pending work exist.
Those documents and their ownership/freshness meanings remain unchanged.

The parent acquires fresh caller evidence, checks before dispatch, accepts
completed work, saves required outcome/history records, and checkpoints last.
Explicit attestations are not cross-store verification. Timestamp-only reuse is
not review coverage or permission to act. Resets require draining scoped work;
force does not invalidate prior matches. See [API and limits](policy-triage-progress.md)
and [shared contract](triage-policy-contract.md). Personal policies/alignment
require separately authorized adoption; no automatic execution or discovery is
introduced.

## Shared Bench model

A Bench has a stable ID, repository (`OneBusAway/maglev` initially), branch, checkout,
tmux/Pi session, startup context, and artifacts. PR association enriches that Bench;
it is not a second environment or independent lifecycle implementation.

`bench-registry.ts` stores validated definitions atomically at `benches/<id>/bench.json`.
Branch IDs combine a safe branch slug and a hash of repository + exact branch name.
Legacy `pr-N` Benches remain discoverable without manifests. Association requires a
matching snapshot head repository/branch and rejects duplicate PR environments.
Checkout, session, and artifacts remain unchanged; PR resolution follows the manifest.

`bench-core.ts` plans/executes the common lifecycle. For an authorized missing
checkout it calls `CheckoutManager.checkoutBench(id, { apply: true })`, which uses
GitHub CLI cloning through the shared staging/sharing/publication core at
`checkouts/<id>`. Process execution still uses the Bench execution adapter and
creation errors retain the executed-action report. Only after a ready checkout
does the workflow perform PR/branch selection, HEAD validation, caller-context
persistence, and tmux/Pi startup, in that order. A branch/PR setup failure leaves
the created checkout for explicit recovery; existing-checkout recovery does not
clone, pull, or reset it. Integration tests in `tests/general-bench.test.ts` cover
local Git creation/sharing and recovery with tmux mocked; `tests/bench.test.ts`
and `tests/bench-context.test.ts` cover PR setup and context ordering.
PR checkout/fork handling, head comparison, and reset are PR-specific additions. `bench.ts` provides shared discovery
and lifecycle operations plus PR compatibility views. `bench-tools.ts` registers
`maglev_bench_list`, `resolve_pr`, `inspect`, `start`, `reset`, `close`, and
`associate_pr` (each with the `maglev_bench_` prefix). Duplicate PR lifecycle
registrations are removed; internal PR views remain for queue/review consumers.

Start takes exactly one of branch or PR number and returns the planned/applied ID.
Resolution maps only existing PR associations to an ID (including legacy discovery)
and returns null when absent; it never creates a Bench or fabricates an identity.
Inspect, close, and reset take only stable IDs. Reset requires a PR association
and uses that PR's snapshot head. Conflicting local associations fail closed.

Branch start opens an existing origin branch, or explicitly creates a branch from
`createFrom` without tracking its base. Unassociated branches do not depend on
snapshots/triage. Start/recovery never pulls or resets existing work. Startup context
is background only, passed via `--append-system-prompt` when launching a new Pi
window; it never triggers a task/review or modifies an existing Pi session.

General commands `/maglev-benches`, `/maglev-bench-start`, `/maglev-bench-inspect`,
`/maglev-bench-close`, `/maglev-bench-reset`, `/maglev-bench-resolve-pr`, and
`/maglev-bench-associate-pr` default to plans for mutations;
`--apply` authorizes execution. Commands and tools share mutation serialization.
Workspace context, runtime identity, and PR review artifact paths retain the Bench
ID across association.

## State model

### GitHub snapshot file

`/var/lib/maglev-maintainer/state/github-snapshot.json`

Facts only, downloaded from GitHub. No inference, buckets, local bench state, or manual overrides.

### Decision file

`/var/lib/maglev-maintainer/state/decisions.json`

Inference/user decisions only. Written through a tool, not by ad-hoc shell scripts. Durable decision text should use absolute dates, not relative phrases that become stale in later sessions; the decision tool rejects new `reason` or `observations` containing phrases such as `today`, `yesterday`, `recently`, or `this morning`.

Suggested decision fields:

- `pr`
- `bucket`: `review | chase | pinned | watch`
- `priority`
- `reason`
- `observations`
- `decidedAt`
- `source`: `skill | user | tool | migration`
- `basis.snapshotFetchedAt`
- `basis.meaningfulUpdatedAt` (legacy sorting/provenance, not the discussion cutoff)
- `basis.discussionUpdatedAt`
- `basis.headOid`

The existing `observations` array also carries durable PR analysis history through
self-contained `analysis:` records: absolute timestamp, type/scope, analyzed SHA
and provenance, status/outcome, findings/no-findings, evidence, and validation limits.
`maglev-pr-analysis-record` defines this skill-level convention; no new file/schema
is introduced. Preserve older records when updating a decision. The analyzed SHA
lives in each observation, independently of the recommendation's evaluated basis.
Decision get/focused state query exposes history; compact list output omits it.
Parent orchestrators serialize queue updates for a PR; ordinary recommendation
replacement still lacks a caller-side atomic get/merge/upsert transaction and
requires a single owner. Record-only observations are merged under the mutation
lock, without reevaluating the recommendation or solving every history race.
Review-selection skills and candidate analysts inspect exact history against fresh
head metadata before recommending or dispatching reviews. Completed same-SHA,
same-scope code reviews are reused regardless of findings; reruns need a concrete
scope/validation reason or explicit override. This pre-launch skill guardrail does
not add a post-review SHA gate or a raw-tool deterministic refusal.

### Pending work

`state/pending-work.json` is a separate versioned JSON document for proposed
GitHub changes, short shared activity notes, retained earlier content, and dated
update notes. `pending-work-schema.ts` validates all records without dropping
unsupported data. It supports issue/PR comments, PR reviews, new issues, review
thread operations, PR descriptions, and labels with explicit repositories/targets.
Publishable payloads stay separate from private rationale and source/evidence links.
Optional content fingerprints are context, not execution identities or proof.

`pending-work-store.ts` holds the separate pending-work lock over validated
read-modify-write and atomic replacement. Stable proposal IDs survive updates;
full-proposal local edit tokens reject stale edits, including private-context
changes. Manual editors do not honor the lock; the raw pre-rename comparison
cannot exclude an editor racing the final check. These are local storage
safeguards, not remote completion rules. Updates retain earlier content and notes;
explicit agent/user judgment selects pending/completed/discarded. Clear user
confirmation needs no structured result or mandatory remote check. Partial work
and uncertainty remain pending with explanations, without automatic retries.

`pending-work.ts` implements compact filtered listings, selected multi-proposal
loading with linked activities, and activity updates. A no-change outcome needs
only an activity note, not a placeholder proposal. For example, bulk issue triage
can share context for comments on issues 7/9, labels on 7, and no change on 8.
The agent loads related proposals together and reviews them in one conversation,
without individual-file review. A PR review and follow-up issue share evidence
but remain separately selectable; later activities refine existing intent rather
than duplicate it. Activity links do not define execution boundaries.

`pending-work-context.ts` creates discoverable unique contribution directories at
`pending-work/context/<contribution-id>/`, outside Benches. Parents review child
notes and accept canonical updates one at a time. Cleanup is explicit, plans by
default, refuses references in current/historical content, and requires parent
confirmation that useful material is incorporated and no unresolved or uniquely
useful evidence remains. Child writers must be coordinated; age and Bench removal
never imply safe deletion. See [pending-work format and limits](pending-work.md).

PR decision schemas, buckets (`review`, `chase`, `pinned`, `watch`), and analysis
history remain unchanged. No issue decisions are added; proposals never belong
in decision observation strings. Saving, viewing, keeping, or selecting proposals
neither authorizes publication nor requests a script nor completes work. No
GitHub-write executor, execution grouping, result importer, or new UI is added.
**Current boundary:** review-draft tools/viewer directly use canonical pending-work
reviews. Common operations own persistence; kind-specific operations own content
checks. Both interfaces validate review content against a consistent GitHub head
and diff; status/notes/private-context-only changes remain local. Offline
review-content saves are not implemented. Select by repository/PR or proposalId,
not file paths. No second store, per-PR files, compatibility exports, synchronization,
or legacy discovery/import/migration/adoption; existing files remain untouched.

### Evaluated evidence versus storage time

Evaluation attribution is independent of persistence timestamps. Decision basis
contains an optional `discussionUpdatedAt` alongside the evaluated `headOid`.
The discussion watermark uses captured non-bot comments/review summaries, or PR
creation time when no human discussion was captured; it excludes commit activity.
Older snapshot payloads can derive this current-side evidence from their arrays.
The evaluated side of a legacy decision must not be backfilled from a newer
snapshot. Missing attribution remains unknown until explicit reevaluation.
Same-timestamp edits and uncollected inline threads are validation limits.

The shared triage assessment returns `current` for matching known head/discussion
facts, `superseded` for any known mismatch, and `unknown` when evidence or decision
validity cannot establish applicability. Known mismatches take precedence over
other unknown dimensions; all reasons and comparisons remain visible. Both
superseded and unknown decisions need inference. Commit dates and `decidedAt`
do not establish whether new facts were evaluated. Snapshot freshness and
CI/merge-readiness are separate; current applicability is neither code-review
completion nor approval or merge authorization.

### Mutation intent

Upsert accepts additive `decision.mode`: `recommendation` (default) or `record-only`.
Recommendation writes retain explicit basis as supplied, with no snapshot fill;
omitted basis preserves prior attribution or remains unknown for new decisions.
Record-only merges/deduplicates observations inside the existing mutation lock,
preserving the locked recommendation's bucket, priority, reason, source,
`decidedAt`, and basis. New record-only decisions are neutral blocked-analysis
placeholders with unknown applicability. Failed/incomplete/non-accepted attempts
use this mode; their analyzed SHA/basis belongs in observations, not a refreshed
recommendation. The tool's save result includes derived applicability and reasons.
Ordinary recommendation replacement is not an atomic-history redesign and still
needs caller-side observation preservation and same-PR coordination.

Focused state-query rows include applicability even when no inference is needed.
Compact discovery adds applicability comparisons and current discussion evidence;
queue reassessment rows retain their historical decision and show previous bucket/
reason. Save results report derived applicability after persistence; they do not
reject an older result merely because its facts were superseded. None of these
assessments guarantees current live GitHub state or completed code-review coverage.
The packaged analyst returns the actual discussion watermark in its original
basis; parent workflows preserve it and use record-only for non-accepted attempts.

## Tool surface

All registered tools share the stable `maglev` namespace from
`tool-namespace.ts`, independent of manifest branding. Registered names remain
fully prefixed. General context/repository/runtime tools omit the PR scope;
review tools describe draft operations rather than their JSON storage format.
The naming migration has no duplicate aliases and does not move durable state.
See README for the public name and workspace capability-key migration.

GitHub/state/context tools:

- `maglev_workspace_context`: return maintainer-root paths, current/target PR Bench context, artifact directories, companion repo root, naming conventions, and tool capability names. Config-aware skills should call this rather than hard-coding `/workspace` paths or repo-local output directories.
- `maglev_companion_repos_resolve`: resolve OBA companion repos for API/spec review skills. Repos live under `<maintainer-root>/companion-repos`; `$OBA_WORKSPACE` does not affect placement. Resolution authorizes missing-companion creation through `CheckoutManager.checkoutCompanionRepo`; post-resolution updates remain in the companion workflow. Reference-only repos are cloned/fast-forwarded when safe; editable `maglev.wiki` is cloned on first use but not pulled automatically after that. Warnings/notes are returned as structured anomalies for the calling skill to report as caveats.
- `maglev_pr_snapshot_staleness`: check the local snapshot `fetchedAt` against `SNAPSHOT_STALE_AFTER_HOURS` from `extensions/constants.ts` (currently 4 hours). No live GitHub calls.
- `maglev_pr_refresh_metadata`: fetch all open PR metadata and write the facts snapshot.
  - Current implementation is sequential: `gh pr list`, then one `gh pr view` per PR.
  - The `limit` parameter defaults to 200 and is capped at 500.
  - Future batching/parallelism should stay conservative to avoid rate-limit bursts and must continue writing only GitHub-derived facts.
- `maglev_pr_load_metadata`: read selected PR metadata from the snapshot and return it to inference.
- `maglev_pr_state_query`: read snapshot + decisions + local PR Bench state and return selected joined rows as JSON text. Use when exact fields need to enter model context; assistants should not craft ad-hoc Python/JQ scripts to inspect state files.
- `maglev_pr_needs_inference`: read snapshot + decisions and return PRs with missing/stale decisions. No live GitHub calls.
- `maglev_pending_work_list`: compact repository/target/activity/kind/status-filtered summaries with pagination; pending by default.
- `maglev_pending_work_load`: load selected proposals/activities together, including earlier content, notes, sources, and local edit tokens.
- `maglev_pending_work_create`: create a structured local proposal with a stable ID.
- `maglev_pending_work_update`: explicitly revise, complete, or discard using a local edit token and dated explanation; retain earlier content.
- `maglev_pending_work_activity`: create or append shared context/notes, including no-change outcomes without proposals.
- `maglev_pending_work_context`: create/discover durable child contributions or plan explicit reference-aware cleanup; apply only on an explicit housekeeping request.
- `maglev_pr_decisions`: list/get/upsert/delete decisions with validation and atomic writes. Upsert/delete hold an adjacent filesystem lock over the complete read-modify-write, shared across processes. Acquisition is bounded; orphaned locks require manual recovery, never age-based stealing. See [decision mutation locking](decision-mutation-locking.md).
- `maglev_checkout`: resolve or explicitly clone target Maglev source independently of a Bench; existing work is preserved.
- `maglev_pr_review_draft_save`, `maglev_pr_review_draft_clear`, `maglev_pr_review_draft_list`, `maglev_pr_review_draft_load`: create/replace, clear, locate, and read centralized prospective drafts. The writer validates inline locations against the live PR diff, not finding correctness; no submission is performed.
- `maglev_api_runtime_start`, `maglev_api_runtime_stop`, `maglev_api_runtime_status`: isolated Maglev/legacy Docker runtime lifecycle; start/stop default to plans, status is read-only.

Unified Bench tools:

- `maglev_bench_list` (read-only; optional ID or PR filters)
- `maglev_bench_resolve_pr` (read-only existing PR-to-ID mapping)
- `maglev_bench_inspect` (read-only stable-ID inspection)
- `maglev_bench_start` (branch or PR entry point; dry-run by default, returns ID)
- `maglev_bench_reset` (stable ID; associated PR snapshot target, dry-run by default)
- `maglev_bench_close` (stable ID; dry-run by default, explicit apply/acknowledgements)
- `maglev_bench_associate_pr` (stable ID plus matching PR; identity-preserving)

### PR Bench start safety model

Start is implemented directly in this package, not as a wrapper around the old PRRS helper scripts. Like close, it is deterministic and non-interactive at the tool layer: plan first, apply only when there are no refusals and all safety warnings are explicitly acknowledged. Review-readiness information is not a safety warning. Apply creates independent plain checkouts and can complete safe partial PR Benches, such as an existing checkout missing the PR branch, tmux session, or `pi` tmux window. Starting or recovering a Bench launches `pi --name "Review PR #N"` without an initial user prompt, generated kickoff file, or automatic review. Agents can optionally provide free-form `context` to Bench start. Only when a new Pi window is launched, context is saved verbatim in a unique `benches/pr-N/context-<id>.md` file and loaded with `--append-system-prompt`. This adds background context without triggering a model turn. Dry runs write no context files, and passing context when reusing an existing Pi window is refused to avoid losing the handoff or interfering with a live session.

The core start planner currently treats these as refusals:

- PR is missing from the GitHub snapshot.
- Existing local Bench branch/session/path does not match its validated identity, or an existing checkout is on a different branch. PR-associated branch Benches retain their branch-based identity.
- A complete local PR Bench already exists but the caller asked not to reuse it.

The core start planner currently treats these as warnings requiring explicit acknowledgement:

- Snapshot is missing the PR head OID.
- Snapshot is older than the configured maximum age, defaulting to the package snapshot staleness threshold.
- Existing local PR Bench HEAD differs from the snapshot PR head.

Draft status, merge state, failing checks, missing/stale triage decisions, pinning,
and stack-parent gaps are informational only, not start blockers.

Start plans describe checkout-manager delegation, whose core uses `gh repo clone` to create `/var/lib/maglev-maintainer/checkouts/pr-N` when needed, then `gh pr checkout N --repo OneBusAway/maglev --branch pr-N` inside that checkout. GitHub CLI handles same-repo and fork PR checkout/push configuration inside the independent PR Bench checkout, avoiding repository-config coupling between PR Benches.

After applying start/completion, the package verifies checkout availability, branch existence, current branch, checkout HEAD, tmux session, and the tmux `pi` window. Verification failures are reported as partial or unexpected local state instead of silently claiming a clean start.

The intended invariant is: a newly started PR Bench corresponds to the snapshot PR head unless the maintainer explicitly acknowledges stale or incomplete snapshot/head information.

### PR Bench close safety model

Close/start flows should notify the maintainer when something is off without making common scratch state painful. The deterministic close planner classifies findings as:

- `info`: normal context worth showing, such as an active tmux session or a snapshot freshness warning.
- `warning`: safe to proceed only after explicit acknowledgement/override, such as untracked files, modified/staged files, conflicts, or local HEAD differing from the snapshot PR head.
- `refusal`: unsafe to automate in normal flow, such as no matching Bench, a branch/session/path that does not match its validated identity (legacy `pr-N` or a registered branch Bench), or an unknown local state that prevents identifying what would be removed.

Dirty state should be more specific than a boolean:

- `clean`
- `untracked-only`
- `modified`
- `staged`
- `conflicted`
- `unknown`

The tool API remains deterministic and non-interactive. It defaults to dry-run and returns planned actions, findings, unacknowledged warnings, and refusals. Options such as `allowDirty: "untracked" | "any"` and `allowStale: true` acknowledge file/PR-head warnings. Cleanup also checks all live local refs (including HEAD, other branches/stash) against cached remote refs, and warns for local-only commits or unverifiable preservation. Reflog-only history is excluded, so old remote tips after force-pushes do not appear as local work. A deleted/missing upstream is safe when all live local commits remain reachable from remote refs. Callers should fetch/prune before cleanup and re-inspect; read-only inspection itself never fetches. `allowLocalCommits: true` is a separate explicit acknowledgement; file/PR-head overrides never bypass it. Ignored files require `allowDirty: "any"`. `removeCheckout: false` preserves work and artifacts and needs no work-loss overrides. Deletion rechecks local state after stopping Pi. Cached remote refs are not live proof of remote preservation; callers should push or otherwise preserve work before deletion. `apply: true` executes only when there are no refusals and all warnings are acknowledged.

Unified commands use explicit plan/apply flags over the same planner instead of
the retired PR-specific interactive confirmation menus. `--apply` authorizes a
mutation; separate file, HEAD/snapshot, and committed-work flags acknowledge
warnings. Refusals cannot be overridden. Reset remains subject to F1: preserve
displaced unpushed commits first.

Commands:

- `/maglev-prs` (implemented read-only queue report, optional PR-number filters; TUI-only custom entry, not model context)
- `/maglev-benches` (read-only list of all Benches)
- `/maglev-bench-resolve-pr` (read-only PR-to-ID resolution)
- `/maglev-bench-inspect` (stable-ID inspection)
- `/maglev-bench-associate-pr` (stable-ID association, explicit apply)
- `/maglev-maintainer-status` (implemented status summary for root writability, snapshot, decisions, PR Benches, `gh`, and `tmux` availability)
- `/maglev-bench-start` (branch or `--pr` entry point, plan by default)
- `/maglev-bench-reset` (stable-ID reset, plan by default)
- `/maglev-bench-close` (stable-ID closure, plan by default)
- `/maglev-pr-review-draft` (implemented read-only scrollable draft viewer with discussion handoff)
- `/maglev-maintainer-info` (implemented resource/path summary)

## Current TUI and planned queue UI

The [contribution management vision](contribution-management-vision.md) explores how attention, disposition and policy alignment could relate across issues and PRs. It is not a specification of the current queue or a UI roadmap.

The current TUI is a deterministic client of the same functions/tools:

- `/maglev-prs` joins snapshot + decisions + PR Bench status as a read-only transcript report. Its TRIAGE group uses the shared stale/missing-decision calculation, not an interactive tab.
- `/maglev-benches` lists all local Benches; the queue report remains display-only, not canonical state or model-visible facts.
- Unified lifecycle commands use the same planners and explicit apply/override flags; draft viewing is read-only.
- Freshness checks use the shared snapshot staleness constant/tools.

**Planned, not implemented:** a queue refresh key invoking metadata refresh, an
interactive TRIAGE tab, and manual decision marking through the decision API.
Use metadata/decision tools and skills for those operations today.

## Review-provider boundary

Review execution is supplied by separately loaded review extensions and skills
through Pi discovery, not a maintainer dispatcher. Maglev Maintainer loads without
a review provider or Claude CLI; it neither installs one nor supplies a fallback.
Discovery does not guarantee that external workflows follow the maintainer
history/draft policies. Provider execution, publication controls, and log retention
remain external responsibilities.

**Breaking removal:** the bundled code-review runner, review-instructions loader,
launch skill, prompt, and local batch-review agent are removed without aliases or
replacements. Reload Pi and update external callers after upgrading. Existing
observations, drafts, logs, and Bench artifacts are not migrated or deleted.
Returned external evidence paths fit the existing analysis-record convention;
no log relocation or canonical state migration is introduced.

## Skill responsibilities

Skills orchestrate policy and inference using deterministic tools:

- `maglev-pending-work` finds related proposals across activities, loads selected content together for conversational review, preserves contradictions/sources, and records explicit supported updates without requiring user-supplied IDs, fingerprints, or result files. Child evidence is durable; parents own acceptance. It never publishes or changes PR decisions/history. Dedicated review-draft tools are convenience wrappers over the same canonical proposals and kind-specific content validation; no duplicate review copy is needed.
- Triage keeps the parent on compact discovery/decision results, delegates one PR per fresh-context analyst, and lets that child load its assigned PR facts. The parent owns ordering, acceptance, and serialized decision persistence. Focused parent inspection of a deliberately selected PR remains supported.
- The single `maglev-bench` skill owns branch and PR lifecycle, not review policy; it does not call legacy helper scripts. PR numbers are entry points for start and read-only resolution; subsequent lifecycle operations use stable IDs.
- `maglev-pr-analysis-record` records outcomes from any PR analysis, including external code reviews. A completed clean review is potential merge-readiness evidence, not approval; preserve explicit holds. `maglev-pr-review-draft` accepts settled findings from any source, writes via dedicated tools, and never submits to GitHub. Draft clearing never erases durable analysis history. Neither workflow starts automatically with a Bench.
- OBA API/spec skills provide a distinct behavior/client/spec review and may hand settled findings to the shared draft skill when requested. They resolve companion repos through the package tools, not hard-coded sibling paths or shell resolver scripts.
- `maglev-artifacts` organizes working artifacts and delegates tool-owned state or generated-script mutations to their dedicated tools/skills. It places maintainer working reports/handoffs in the applicable `artifacts.targetReportsDir` for PR or branch Benches; without an applicable Bench, use `<maintainerRoot>/plans/`. Association preserves paths, and explicit destinations take precedence. Never default to checkout-local `tmp/`.
- `maglev-handoff-script` generates reviewable executable scripts under `artifacts.generatedScriptsDir`, requesting executable `0777` filtered by operator umask/default ACLs (typically `0775` or `0770`), without resetting inherited group write or ACL access. Human execution performs listed writes immediately unless preview/apply gates were explicitly requested. Generation does not authorize execution or publication.

## Known safety/freshness limitations

Close's commit-preservation safeguards do not currently apply to reset: preserve
unpushed work before forced checkout (F1). Legacy attribution and incomplete
captured discussion remain freshness limits. Historical F3/F4 findings require
independent closure verification beyond the scoped SHA/provenance regression
coverage; mutation locking (F2) alone never establishes freshness.
External reviewer execution and publication behavior belong to the independently
loaded provider, not this package. See README for operational caveats.
