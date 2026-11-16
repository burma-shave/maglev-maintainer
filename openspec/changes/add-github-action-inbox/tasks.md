# Tasks

## 1. Action format and durable store

- [ ] 1.1 Add a direct safe YAML parser dependency and typed Markdown schemas for review, issue-create, thread-resolve, PR-description, and label-delta actions; verify round-trip fixtures, nested comment validation, duplicate-key rejection, unsupported fields/references, shell-like text, and malformed targets.
- [ ] 1.2 Add stable action identities, versioned approval-independent revision hashes, separate whole-file concurrency hashes, atomic text writes, expected-hash mutations, and a dedicated cross-process mutation lock; verify temporary-file tests for concurrent upserts, human approval-only edits, unrelated-action preservation, cancellation, stale writes, and lock ownership without touching real maintainer state.
- [ ] 1.3 Add inbox paths and capability metadata to `paths.ts` and `workspace-context.ts`; verify configured-root tests, no startup-time directory mutation, and inbox survival in simulated Bench-close fixtures.
- [ ] 1.4 Document the action/front-matter format, repository identity, provenance, lifecycle/disposition semantics, and manual-edit concurrency limits in repository docs; verify examples parse through the production parser.
- [ ] 1.5 Implement commented approval hints and active revision-bound approval validation with a precisely versioned marker-exclusion hash procedure; verify uncomment-only stability, coverage of target/body/comments/dependencies/baselines, duplicate or ambiguous markers, malformed hashes, YAML aliases, and body text resembling approval metadata. Document the one-line human approval flow and distinction from GitHub APPROVE events.

## 2. Inbox operations and inference contributions

- [ ] 2.1 Implement list/load/create/update/discard domain operations with pending and historical views, readiness invalidation, and outstanding-handoff visibility; verify lifecycle tests including edit-after-handoff, approval invalidation on covered-content changes, preservation only for unchanged covered bytes, and discarded actions with retained history.
- [ ] 2.2 Add uniquely scoped agent-writable contribution/context directories, discovery, and reference-aware consolidation cleanup; verify proposals remain discoverable after originating Bench removal and referenced/unresolved evidence cannot be silently deleted.
- [ ] 2.3 Register local inbox tools and read-only display using shared domain functions; verify schemas, namespace/capability references, and isolated Pi extension loading with no mutation-capable GitHub tool exposed.
- [ ] 2.4 Add inference guidance for semantic intent matching, revising pending actions, preserving provenance, surfacing contradictions, parent-owned reconciliation of subagent proposals, durable PR analysis records, and agents never granting or carrying approval onto changed content; verify skill/documentation contract tests and representative multi-PR, multi-prompt examples.

## 3. Read-only validation and immutable handoffs

- [ ] 3.1 Implement injectable GitHub reads and per-kind baselines: coherent review head/diff, issue repository/labels, PR thread identity/conversation evidence, description hash, and relevant label membership; verify fake-GitHub tests for drift, existing desired state, explicit repository selection, and unrelated-label preservation.
- [ ] 3.2 Fix review diff-path decoding/renames and head/diff coherence on new and retained validation paths; verify regression tests for spaced/quoted/Unicode filenames, old/new sides, malformed loaded comments, and head movement between reads.
- [ ] 3.3 Implement dependency graph and typed output-reference validation, explicit selection, and portable immutable Markdown handoff snapshots with manifests; verify cycles/missing prerequisites/hash changes fail before writes, approval-only snapshot edits keep the manifest digest valid, and selected issue-URL dependencies resolve without expressions.
- [ ] 3.4 Document handoff preparation, selected-action execution, runtime prerequisites, remaining preflight race limits, and non-revocable copied handoffs; verify a temporary-directory example requires no Bench or checkout-local files and explains that removing approval from one file cannot revoke an already copied approved handoff.

## 4. Reusable human-run companion executor

- [ ] 4.1 Add a separately invokable companion entrypoint sharing parser/plan contracts, with check-only and explicit execute/selection commands and an injectable mutation adapter; verify CLI parsing, changed-cwd operation, payload injection resistance, matching approval on every selected pending action, fail-before-writes for missing/stale approval, no approval-bypass flag, and absence of harness-side execution registration.
- [ ] 4.2 Implement explicit GitHub mutations for all five kinds with immediate preconditions, existing-state satisfaction checks, topological execution, local handoff execution locks, and independent-action continuation after failures; verify stubbed `gh`/API tests including changed descriptions, changed threads, moved review heads, no implicit label creation, failed prerequisites, no inferred dependency approval, and execution of the validated in-memory snapshot without post-validation input substitution.
- [ ] 4.3 Implement lightweight versioned receipts with atomic per-action updates, pre-write unknown checkpoints, created issue identifiers, and concise failure reasons; verify interruption fixtures, receipt-write failure before publication, partial execution, and no automatic retry of ambiguous issue/review writes.
- [ ] 4.4 Update handoff guidance to distinguish readable inbox data from generic generated Bash and document companion commands, receipt locations/portability, permissions, and human-only execution; verify packaged resource/docs tests and fake-GitHub command examples without live publication.

## 5. Receipt and remote reconciliation

- [ ] 5.1 Add receipt validation/import keyed by handoff and exact action hash, with idempotent repeated imports and retained old-revision outcomes; verify malformed/unrelated receipts fail and old success cannot close a revised pending action.
- [ ] 5.2 Add read-only remote reconciliation for satisfied, conflicting, and unknown actions, including human adoption of ambiguously created issues/reviews; verify missing receipts never trigger blind duplicates and successful dependency outputs can be verified for subsequent selections.
- [ ] 5.3 Integrate receipt reconciliation and terminal archiving into tools/inference guidance; verify partial completion remains visible, remote verification restrictions are reported without false success, and compact receipt examples match the actual schema.

## 6. Existing review-draft compatibility

- [ ] 6.1 Implement non-destructive legacy JSON import with source-hash tracking and recoverable derived exports, retaining the legacy Maglev path while namespacing other repositories; verify import idempotency, repository collisions, crash recovery, invalid legacy artifacts, and preservation of original source/history, and legacy imports remaining unapproved regardless of their GitHub review event.
- [ ] 6.2 Adapt existing save/clear/list/load tools and draft viewer to the canonical inbox while preserving names, parameters, event/comment semantics, compatible JSON `outputPath`, and new inbox identity/path details; verify existing draft tests plus no duplicated list entries, current-review clearing, and direct Markdown revision/export synchronization, and compatibility saves clearing rather than reissuing approval when covered content changes.
- [ ] 6.3 Update review/artifact skills, AGENTS, README, and design documentation for Markdown authority, compatibility exports, no implicit approvals, and analysis-history separation; verify policy tests and that import/clear/reconciliation never mutate decisions or launch reviews/Benches.

## 7. End-to-end integration validation

- [ ] 7.1 Run an isolated multi-activity scenario: child contribution, parent inference-style consolidation, related actions across PRs/issues, Bench removal, selective human uncomment approval, revised handoff requiring renewed approval, selected fake-GitHub execution, partial receipt, and remote reconciliation; verify durable evidence, approval boundaries, and pending intent remain correct throughout.
- [ ] 7.2 Run `npm test`, explicit per-file Node syntax checks including new modules/CLI/tests, `git diff --check`, and isolated Pi extension loading; verify documentation inventories and record any untested live-GitHub behavior without publishing or executing destructive lifecycle operations.
