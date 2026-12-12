# Design

## Context

See proposal.md for motivation and the two delta specs for observable requirements. This design is warranted because the change crosses shared interfaces, state, tools, skills and concurrency boundaries.

Current package behavior:

- `extensions/triage.ts` compares evaluated PR head/discussion with captured evidence to assess queue applicability. It is not a per-policy progress index.
- `extensions/decisions.ts` merges record-only observations under `withDecisionFileLock`; an absent decision creates a neutral placeholder. Neither issue checkpoints nor policy progress belong in that store.
- `extensions/storage.ts` owns canonical paths, `storage-filesystem.ts` owns filesystem mechanics, and `workspace-context.ts` advertises state ownership and capabilities.
- Existing tests cover explicit evaluation attribution, record-only preservation and concurrent durable writes. The new mechanism should reuse those patterns, not change their meaning.
- `package.json` discovers packaged skills from `./skills`. Personal alignment/policy resources live outside this checkout and are not implementation targets here.
- After the user's reset, no packaged `maglev-issue-data` skill exists. This change must not silently restore earlier untracked work or depend on it. Timestamp retrieval remains caller-owned; no new issue discovery service is necessary.

## Goals / Non-Goals

**Goals:** Keep the interface small, make repeat triage cheaper, use the same policy identity for issues and PRs, and provide truthful caller-visible reasons for assessing or skipping.

**Non-Goals:** No automatic policy execution/discovery, registry, generic contract engine, policy versions, evidence manifests, verdict persistence, attempt history, scheduler, issue snapshot or modification of existing personal policies. No new general code-review skip rule.

## Decisions

### 1. Both policy instances and progress depend on a shared interface

```text
Policy instance ---> Policy contract <--- Progress tracking
                            ^
                            |
                  Policy-authoring guidance
```

Document the authoritative interface in `docs/triage-policy-contract.md` and implement its deterministic validation in a small domain module such as `extensions/policy-contract.ts`. The authoring skill references that interface rather than defining a second one. Progress imports the validator; it does not load or depend on a particular policy skill.

The minimal descriptor is:

```yaml
policy_id: cache-policy-triage
applicability:
  - issue
  - pr
```

Use lowercase kebab-case IDs (`^[a-z0-9]+(?:-[a-z0-9]+)*$`); reject rather than normalize malformed IDs. Identity is stable across skill/path/title changes and must not encode a target number or run date. Repository identifiers use an explicitly validated owner/name pair, canonicalized case-insensitively for key identity. Target numbers must be positive integers. Applicability is an unordered, nonempty set represented as a duplicate-free list with a closed supported-member vocabulary initially containing `issue` and `pr`. Future target types extend that vocabulary, not combination values.

For authored policy skills, show this YAML in a named `## Policy contract` section in the skill body, leaving ordinary Pi skill frontmatter conventions unchanged. The parent reads that declaration and supplies the descriptor to progress tools. There is no skill-file parser, arbitrary-path loading or automatic registry in this first step. Runtime validation checks descriptor structure, not whether a caller faithfully copied a local skill. Authoring/caller guidance owns that boundary and checks distinct policy descriptors for duplicate IDs before dispatch.

Alternative rejected: derive identity from a skill name or queue bucket. That couples storage to packaging and cannot distinguish independent selected checks reliably.

### 2. One small progress tool with three operations

Register `maglev_policy_progress` with `check`, `record` and `reset` operations. Keep deterministic comparison and storage operations separate from Pi adapters in the existing style. Check and record accept a valid policy descriptor and explicit repository/type/number. The package remains scoped to the configured Maglev repository; repository stays in the key for unambiguous identity, not as an expansion to arbitrary GitHub repos.

- `check`: caller supplies the currently observed `updatedAt` and optional `force`. Return `skip`, `assess` or `not-applicable`, a reason code, compared timestamps and any matching checkpoint. Missing/invalid current timestamps produce `assess`, never a match. Missing or malformed contracts are errors; a valid but excluded type is `not-applicable`. Compare parsed instants, not differing ISO string spellings. The result is explicitly labelled a timestamp-only heuristic. No reads of GitHub and no state writes.
- `record`: caller supplies evaluated `updatedAt`, completed/accepted/required-records-saved confirmations. Require all confirmations before mutation. Return recorded, unchanged or ignored-older, along with the retained checkpoint. These confirmations are explicit supervisor attestations, not automatic proof that another store was saved.
- `reset`: explicitly scoped to repository and policy ID, optionally one target. Return a removal count. Reset permits invalidating stored policy progress without rerunning anything. Do not offer an implicit all-policies reset.

A force check does not delete a valid previous checkpoint; failed forced reassessment does not manufacture new progress. A later normal run can still match the earlier completion, so guidance requires resetting first when a policy change makes earlier completion unusable.

No bulk response design or new TUI is required. Single-target checks keep the first API small. A future batch adapter can use the same comparator without changing the contract.

### 3. Store latest successful progress, not a new assessment ledger

Add `Storage.policyProgressFile`, conventionally `state/policy-progress.json`, workspace state/ownership metadata and a `policyProgressTool` capability. Proposed file shape:

```json
{
  "version": 1,
  "checkpoints": [
    {
      "repo": "OneBusAway/maglev",
      "targetType": "issue",
      "number": 123,
      "policy_id": "cache-policy-triage",
      "evaluatedUpdatedAt": "2026-12-12T12:00:00Z",
      "completedAt": "2026-12-12T12:05:00Z"
    }
  ]
}
```

The composite key uses repository, target type, number and policy ID. Applicability validates eligibility but is not another key dimension. Do not store policy text, findings, verdicts or inferred facts in the GitHub snapshot. Do not infer checkpoints from legacy decision prose or pending activities.

Missing files mean no progress. Invalid versions, duplicate keys or malformed stored entries are errors rather than invitations to erase data. Workspace/path discovery and checks on a missing root remain non-mutating.

Persist with the existing storage filesystem/atomic JSON mechanics and serialize the whole mutation with the existing lock protocol adapted or extracted narrowly for this state document. Preserve no-age-stealing behavior, cancellation, shared `0666` files and `0777` directories filtered by operator umask/ACLs, and unrelated entries. Avoid unrelated refactors of decisions or pending work.

For a repeated evaluated instant retain the original checkpoint unchanged, including completion time. For an earlier instant retain the newer checkpoint and report ignored-older; this prevents late workers regressing progress. Equality with the current instant, not simply chronological ordering, determines a skip.

### 4. Parent-owned completion ordering, no cross-store transaction

```text
Read target at timestamp A
          |
          v
Check contract + checkpoint ---- match ----> Skip assessment only
          |
       assess
          |
          v
Run assessment --> parent accepts --> required outcome/history saves
                                               |
                                               v
                                      Record checkpoint for A
```

If the target advances to B during work, recording A is valid bookkeeping; checking B next time requires assessment. Never fetch a fresh timestamp solely to attach it to completed work.

The parent records the checkpoint last. If history/proposal persistence fails, do not advance it. If progress save fails after outcome saves succeed, report that failure and retry the same progress input; earlier required records remain valid. This simple ordering needs no new dual-write recovery ledger or attempt ID. Existing tools continue to own history and proposals independently. An unresolved human decision can coexist with a fully completed classification; evidence gaps cannot count as complete simply because the analyst returned a label.

Reset is an explicit maintenance operation: caller guidance requires stopping or draining assessments for the reset scope first. Otherwise an in-flight old assessment could recreate a checkpoint after reset. A reset-generation protocol is deliberately deferred rather than claiming unsupported cancellation guarantees.

### 5. Authoring and reusable caller guidance, without changing personal resources

Add `skills/maglev-policy-authoring/SKILL.md` with contract examples, stable identity rules, list applicability, independent issue/PR outcomes, separation of rules/orchestration, and explicit reset/force behavior for policy changes. Before implementation, read installed Pi skill authoring docs to preserve supported skill structure; do not introduce new harness-level configuration.

Add packaged progress usage guidance, such as `skills/maglev-policy-progress/SKILL.md`, documenting the check/record/reset sequence and the obligations to preserve pending work visibility, record every attempted PR analysis as currently required, avoid treating reuse as a new analysis and use explicit missing-data limits. Expose both skills in the README inventory and update architecture/ownership docs and AGENTS guidance to distinguish policy checkpoints from forbidden issue entries in PR decisions.

No edits to `/home/pi/.pi/agent/skills/...` or the personal alignment prompt are part of this change. Until those policies explicitly declare the contract and their workflow adopts check/record, the new mechanism is available but does not change their behavior. The generic guidance is the integration surface, not a hidden activation step.

### 6. Timestamp-only skipping is an intentional bounded heuristic

Compared with full evidence manifests, the design trades completeness for simplicity. A matching GitHub update instant can miss changes on evidence surfaces not reflected there; a timestamp change can also trigger unnecessary work. No contract rule, PR head, external dependency or lifecycle guarantee is inferred from that timestamp.

Use fresh caller evidence and disclose stale/offline inputs. Existing PR snapshot freshness instructions remain intact. The tool checks supplied facts, not transport freshness or discovery completeness. No network optimization, global since-date watermark or backlog coverage claim is introduced.

## Risks / Trade-offs

- [Matching timestamp misses a meaningful evidence/policy change] -> Explicit heuristic labeling; force or reset; preserve live action safeguards and defer stronger evidence/version invalidation.
- [Two policies accidentally reuse one ID] -> Authoring uniqueness rules and caller duplicate-ID checks; no speculative global registry.
- [A child or caller claims completion prematurely] -> Explicit supervisor attestations and checkpoint-last workflow; no claim of cross-store verification.
- [Reset races with old workers] -> Drain that scope before reset; document the limit instead of adding a scheduling/generation subsystem.
- [New tools are registered incorrectly] -> Test schemas/capabilities and isolated Pi extension loading in addition to deterministic tests.
- [Personal alignment does not benefit immediately] -> State this deployment boundary clearly; personal policy adoption remains separately authorized.

## Migration Plan

1. Deliver the shared contract, authoring guidance, validator and tests before integrating progress consumers.
2. Add independent progress state/tools and workspace ownership. Leave existing canonical documents unchanged and initialize the new document only on authorized record/reset operations as needed.
3. Add caller guidance and documentation, validate extension loading and deterministic persistence behavior with isolated temporary files.
4. In separately authorized work, add declarations to personal policies and integrate checkpoint calls into alignment. Do not activate inferred compatibility behavior during this deployment.

Rollback disables the new tools/skills while leaving the separate progress document intact. Existing triage decisions, GitHub snapshots and pending work require no migration or rollback. Richer policy versions and assessment ledgers remain a later design, not a schema compatibility promise made by this change.
