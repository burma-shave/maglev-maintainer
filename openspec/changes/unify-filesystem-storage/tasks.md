# Tasks

## 1. Storage foundation and native filesystem boundary

- [ ] 1.1 Expand Storage's pure layout to cover state, checkouts, Bench metadata/context/reports, companions, pending evidence, runtimes and sources, scripts, and plans; verify exact existing relative locations and alternate-root coherence in storage tests.
- [ ] 1.2 Add validated resource/scoped-child resolvers plus storage-side staging, lock, temporary-file, and marker path helpers; verify absolute-path substitution and escaping traversal are rejected without writes, while valid nested artifact paths resolve correctly.
- [ ] 1.3 Introduce the root-free native filesystem adapter and narrow injectable interface for required reads, metadata, handles, creation, moves, permissions, and removal; verify native error codes, exclusive creation, and missing-file behavior with isolated adapter tests.
- [ ] 1.4 Route identity's synchronous packaged manifest read through the root-free adapter and make paths.ts exports projections of Storage; verify identity/root-alias tests and fresh-process imports without cycles or provisioning writes.
- [ ] 1.5 Document facade, layout, native adapter, and domain-policy boundaries in docs/design.md and the README module inventory; verify documentation matches delivered exports and the unchanged disk layout.

## 2. Repository management consumers

- [ ] 2.1 Move CheckoutManager's destination construction and inspection to Storage and its filesystem interface; verify all four repository categories retain conventional paths, parent provisioning, and plan/apply behavior in manager and tool tests.
- [ ] 2.2 Inject filesystem mechanics into checkout-core without adding environment/root configuration dependencies; verify staged creation, sharing configuration, existing-checkout preservation, competing destinations, partial publication, and invocation-owned cleanup tests.
- [ ] 2.3 Move standalone and companion workflow path construction/access to the shared interfaces; verify ref mismatch and conditional companion-update tests, and update docs/managed-repositories.md to describe the extended foundation without changing workflow authorization.

## 3. Durable state and transaction consumers

- [ ] 3.1 Route state-core readers, production state wiring, and utils atomic persistence through filesystem interfaces and storage-derived locations; verify missing and malformed document behavior and isolated atomic-write failure tests.
- [ ] 3.2 Migrate decision-lock filesystem access and auxiliary path construction while preserving lock ownership, cancellation, bounded acquisition, and complete transaction coverage; verify decision-lock tests including cross-process contention and no age-based stealing.
- [ ] 3.3 Migrate pending-work-store without weakening its exclusive temporary-file creation, mode, stale-file detection, validation, or history retention; verify concurrent independent proposal updates, stale edits, malformed state, and interrupted-write cleanup tests.
- [ ] 3.4 Update decision locking and pending-work documentation to identify shared filesystem mechanics versus domain transaction ownership; verify documented guarantees against the migrated tests and interfaces.

## 4. Bench, evidence, and runtime consumers

- [ ] 4.1 Migrate Bench registry, startup context, lifecycle path checks, and filesystem inspection/removal to Storage interfaces; verify stable branch/PR-associated identity, context exclusivity, dirty/ignored and committed-work close safeguards, and existing reset behavior in isolated tests.
- [ ] 4.2 Migrate pending contribution creation, discovery, and cleanup to storage-derived scopes and filesystem access; verify referenced/unresolved evidence remains protected, symlink refusals survive, and Bench deletion leaves durable evidence intact.
- [ ] 4.3 Migrate runtime identity paths, packaged inputs, generated files, manifest reads, and log appends to Storage interfaces; verify runtime plan/status remain read-only and mocked applied start uses expected files without launching real services.
- [ ] 4.4 Verify explicit external runtime source inputs remain supported while generated outputs stay beneath the managed root, and inspect Git/Docker command construction for storage-derived managed paths; add focused tests and document external-input/subprocess boundaries in README.md and docs/design.md.

## 5. Production composition and inference discovery

- [ ] 5.1 Wire tools, status, and remaining production consumers to a coherent Storage instance or its narrow interfaces, removing independent child-root inputs; verify tool registration and configured-root tests, including an unprovisioned root.
- [ ] 5.2 Derive workspace context from the layout, preserve existing fields, and add artifacts.plansDir plus canonical-state ownership guidance; verify exact operational/context path parity for general, PR, branch Bench, associated Bench, and runtime destinations.
- [ ] 5.3 Update artifact and affected workflow skills to use returned concrete destinations and owning tools rather than reconstructing managed paths; verify skill/documentation tests and review examples for unchanged explicit user-destination behavior.

## 6. Architectural enforcement and integration verification

- [ ] 6.1 Add whole-production-source boundary tests rejecting direct fs/node:fs imports, requires, and dynamic imports outside the native adapter, plus focused checks for duplicated managed layout recipes; verify the checks fail on representative bypass fixtures and pass on all production modules.
- [ ] 6.2 Review subprocess adapters for shell filesystem bypasses and ensure automated checks cover straightforward bypass forms without banning intended Git/Docker operations; verify representative positive/negative fixtures and record the checks' limits in architecture documentation.
- [ ] 6.3 Run npm test, explicit node --check for every extensions/*.ts, testdata/*.ts, and tests/*.test.ts file, and git diff --check; verify all pass without touching real maintainer state or running destructive lifecycle operations.
- [ ] 6.4 Validate isolated Pi extension loading with a temporary maintainer root and no legacy/global resource duplication; verify registration succeeds and loading/layout discovery do not provision the temporary root.
