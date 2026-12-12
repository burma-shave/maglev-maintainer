# Tasks

## 1. Shared minimal policy contract and authoring

- [ ] 1.1 Add a deterministic shared contract module validating stable lowercase kebab-case `policy_id`, nonempty duplicate-free list applicability, supported target types and distinct-policy ID collisions; verify unit tests cover valid descriptors, missing fields, scalar `both`, duplicates and unsupported values.
- [ ] 1.2 Write `docs/triage-policy-contract.md` describing the two-field interface, identity stability, applicability semantics and the independent policy/consumer dependency relationship; verify examples against the validator and ensure no implicit skill-name fallback or versioning requirement is documented.
- [ ] 1.3 Read the installed Pi skill documentation, then add `skills/maglev-policy-authoring/SKILL.md` with valid issue-only, PR-only and combined-list examples in a `Policy contract` body section; verify skill structure/examples with documentation tests and add its README inventory entry without editing personal policies.

## 2. Deterministic progress behavior and documentation

- [ ] 2.1 Implement the contract-dependent comparator and key validation for repository/type/number/policy ID with `skip`, `assess` and `not-applicable` results; verify tests cover independent policies, target isolation, configured-repository restriction, applicability exclusions, matching timestamp instants, changed/missing/invalid timestamps and force.
- [ ] 2.2 Implement completed/accepted/required-records-saved validation, evaluated timestamp attribution, identical-write idempotency and older-result refusal; verify tests simulate A evaluated before B appears, late older saves, failed/incomplete attempts and unchanged completion timestamps on retry.
- [ ] 2.3 Document the check/record/reset API and heuristic limits in `docs/policy-triage-progress.md`, including checkpoint-last ordering, caller-supplied freshness, scoped resets, draining in-flight work and force-versus-reset behavior; verify examples correspond to tested domain inputs/results.

## 3. Durable progress state and ownership

- [ ] 3.1 Add the versioned progress document schema/store using the Storage filesystem boundary, mutation lock and atomic replacement; verify isolated tests cover missing files, invalid versions/entries, duplicate keys, unrelated-entry preservation, scoped reset, cancellation and failed-publication preservation.
- [ ] 3.2 Verify cross-process mutations with isolated temporary state: concurrent different-key records both survive, same-key older completions cannot regress progress, and identical retries remain idempotent; do not use real maintainer state or change existing decision-lock semantics.
- [ ] 3.3 Add `Storage.policyProgressFile` and workspace state ownership/capability discovery; verify storage/workspace tests cover configured roots, read-only discovery/checks on missing roots and cooperative creation modes without permission repair.
- [ ] 3.4 Update architecture and AGENTS ownership guidance to distinguish policy checkpoints from PR decisions, analysis observations and pending work; verify existing PR freshness/history and pending-work boundary tests still pass with no migrations or inferred checkpoints.

## 4. Tool adapter and caller guidance

- [ ] 4.1 Register `maglev_policy_progress` with check/record/reset schemas and thin adapters over the shared domain, exposing reason codes and retained checkpoint details; verify adapter tests cover contract errors, read-only checks, completion attestations, explicitly scoped reset and non-publication behavior.
- [ ] 4.2 Add `skills/maglev-policy-progress/SKILL.md` teaching fresh timestamp acquisition by the caller, declared-contract validation, check-before-dispatch, parent acceptance, required saves before checkpointing, retry handling and pending-work visibility; verify documentation tests include failed saves, unresolved decisions and no new analysis record on a pure skip.
- [ ] 4.3 Update README resource/tool/state inventories and document that personal policies/alignment require separately authorized adoption; verify documented names match registration and workspace capabilities, and confirm no existing personal skill or prompt was modified.

## 5. Integration validation

- [ ] 5.1 Run `npm test`, check each TypeScript source/test file explicitly with `node --check`, and run `git diff --check`; verify new behavior and existing triage/history/storage suites pass, accounting for the documented glob limitation of `npm run check`.
- [ ] 5.2 Verify isolated Pi extension loading and discovery of the two new skills, progress tool and workspace capability using a temporary maintainer root; verify discovery/check operations create no state and no live GitHub reads, policy execution, publication or lifecycle side effects occur.
- [ ] 5.3 Exercise the end-to-end checkpoint workflow against temporary state with supplied facts: first assess, successful record, unchanged skip, changed timestamp assess, independent second policy assess, rejected incomplete save, force and scoped reset; verify required-save failures never establish progress and pending-work/PR decision documents remain untouched.

## Workflow follow-up

- Personal cache/parameter policy declarations and alignment checkpoint adoption are separately authorized work, not implementation tasks in this change.
- Revisit richer policy versioning and assessment persistence only after this minimal contract and tracking have been evaluated in use.
