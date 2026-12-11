# Design

## Context

See `proposal.md` for motivation. Repository creation currently lives in four modules: standalone Maglev in `maglev-checkout.ts`, Benches in `bench-core.ts`, companions in `companion-repos.ts`, and pinned Java runtime source caches in `api-runtime.ts`. Benches clone through `gh`; the others use `git`. Their subsequent ref selection, inspection, and update policies differ.

`identity.ts` already resolves the configured maintainer root, and `paths.ts` exports derived directories. There is no common storage object or checkout-creation abstraction today. The standalone resolver already stages new clones and refuses to replace a destination that appears concurrently; this safety must survive extraction.

`maglev_checkout` is a thin wrapper around the checkout manager. Storage properties and workflow conventions determine checkout locations; the tool has no destination argument. Callers and the local filesystem are trusted.

## Goals / Non-Goals

**Goals:**

- Separate root-independent checkout mechanics from storage configuration and workflow integration.
- Offer a small checkout manager so callers do not assemble destinations or invoke clone commands themselves.
- Preserve existing destination layout, authorization boundaries, and caller-specific post-creation behavior.
- Make creation, failure handling, and sharing independently testable without real maintainer state or network access.

**Non-Goals:**

- A new root configuration mechanism.
- A universal Git wrapper covering pull, fetch, switch, reset, or Bench lifecycle operations.
- Automatically changing existing repositories, ownership, group membership, filesystem ACLs, or global Git trust configuration.
- Migrating all unrelated Maintainer filesystem operations into a new storage framework.

## Decisions

### 1. Use a checkout manager over storage and a root-independent checkout core

```text
maglev_checkout tool       Bench / companion / runtime workflows
         |                                  |
         +----------------+-----------------+
                          v
                   CheckoutManager
                     |          |
                     v          v
                 Storage     Checkout core
              paths + dirs   creation mechanics
```

`CheckoutManager` applies workflow-specific checkout policy: repository selection, destination derivation from trusted storage properties, clone options, and delegation to the root-independent `CheckoutCore`. Storage supplies configured paths and ensures managed parent directories exist when creation is authorized. The core accepts an explicit filesystem destination with an existing parent directory and has no dependency on root configuration, checkout categories, Pi, Bench state, or companion definitions.

The core owns staging and checkout-directory creation beneath an existing parent, clone execution, repository-local sharing setup, basic repository/origin validation, creation result reporting, and cleanup of its own temporary work. It does not provision storage roots or create missing parent directories. It exposes existing/missing/created/refused outcomes rather than treating every successful call as a newly created checkout.

The checkout manager expresses workflow policy through ordinary methods and the existing repository definitions. All four workflows call it directly; the core remains independent of Maintainer-specific paths.

### 2. Storage exposes and ensures directories; the checkout manager derives destinations

Build a storage abstraction on `resolveMaintainerRoot()` and the existing path definitions. Its checkout-related properties include:

| Property | Location relative to configured root |
| --- | --- |
| `root` | `.` |
| `checkoutRoot` | `checkouts` |
| `companionRepoRoot` | `companion-repos` |
| `legacySourceRoot` | `runtimes/source` |

Preserve other existing derived paths and exports as needed; do not create a competing source of configuration. Inject storage into the checkout manager so tests can supply a temporary root.

Storage owns ensuring the existence of its managed directories, including missing ancestors, and reporting directory-creation errors. Keep property access and read-only inspection free of writes; use an explicit directory-ensure operation only when creation is authorized. The checkout manager asks storage to ensure the relevant parent directory before invoking applied checkout creation. Storage must not pre-create the final repository destination: staging and exclusive destination reservation belong to the checkout core.

The checkout manager's conceptual entry points are:

| Method | Destination |
| --- | --- |
| `checkoutMaglev(...)` | `checkoutRoot/maglev` |
| `checkoutBench(benchId, ...)` | `checkoutRoot/<bench-id>` |
| `checkoutCompanionRepo(url, ...)` | `companionRepoRoot/<canonical-repo-name>` |
| `checkoutLegacySource(version, ...)` | `legacySourceRoot/oba-<version>` |

Creation options and injected execution dependencies may accompany these arguments. Companion URLs resolve through the existing known repository definitions, including canonical alias handling. Retain existing identifier checks for dynamic components such as Bench IDs and runtime versions. Storage properties and fixed naming conventions determine all destinations.

Remove `$OBA_WORKSPACE` overrides for standalone and companion resolution, including workspace-context output and related guidance. Existing external repositories remain untouched.

### 3. Keep the tool thin and authorization in the callers

`maglev_checkout` validates its public arguments, calls `checkoutMaglev`, and formats the checkout manager's result. Remove the `path` argument. Retain `apply` and `ref` behavior, including read-only existing-checkout inspection. Workspace context obtains the same default destination from the shared storage/checkout-manager path derivation.

A missing destination in plan mode causes no directory creation, clone, or configuration write. Storage construction, property access, and read-only inspection must not implicitly ensure directories. For authorized creation, the checkout manager first asks storage to ensure the relevant parent directory, then invokes the core. Applied operations recheck filesystem state rather than trusting an earlier plan.

Bench start/reset/association/session management remain in Bench code. Companion reference updates and editable-wiki freshness handling remain in companion code. Runtime preparation remains in runtime code. Preserve the existing authorization contracts: notably, companion resolution currently authorizes missing-repository creation as part of resolution, whereas standalone and runtime creation use explicit apply gates. The checkout manager must not introduce a hidden authorization bypass or force every workflow to adopt a new public apply parameter.

The checkout manager may return an existing checkout without modifying it. Any later updates performed by its workflow caller remain explicit in that caller's code and results.

### 4. Preserve clone variants without moving workflow policy into the core

All four creation paths call the same core implementation for destination handling, staging, sharing, and publication. Use a small explicit clone execution adapter to retain both `git clone` and Bench's `gh repo clone`, with structured clone options for shallow clones and pinned branch/tag selection. Both adapters are owned by the shared creation implementation and must satisfy the same contract; workflows must not supply arbitrary replacement clone routines that bypass safety or sharing.

Production callers inject process execution, cancellation, and logging adapters appropriate to their workflows. Keep those dependencies independent of Pi registration. Pass arguments as arrays, not shell strings, and validate URLs/options before process execution. Preserve GitHub CLI authentication and PR checkout behavior for Benches.

Ref selection is still a workflow responsibility. Where standalone Maglev currently fetches and selects an explicit ref in its new staged clone, provide a narrowly scoped preparation/validation hook before publication. That hook acts only on the invocation-owned staged repository; it is not a general update hook for existing destinations. Bench PR checkout and companion/runtime post-creation behavior remain in their existing callers.

Alternative rejected: changing every workflow to identical clone flags or moving all ref/update policy into the checkout manager simply because creation is shared.

### 5. Handle filesystem state as an ordinary correctness concern

Checkout locations are determined internally and used by deterministic callers. Storage ensures the required parent directories exist for authorized creation and reports filesystem errors. Property access and planning remain read-only.

The core requires an existing parent and checks whether the destination is missing or already contains the expected checkout. Existing repositories must be actual checkout roots with the expected origin, not nested directories inside another repository. Files, empty directories, unrelated repositories, and unusable destinations produce errors without replacement.

Keep no-overwrite behavior when another invocation creates a destination concurrently. Report filesystem and Git failures clearly, and clean up only invocation-owned staging. These responsibilities belong to ordinary checkout creation and do not require root-aware logic in the core.

### 6. Stage creation, configure sharing early, and never overwrite

After storage has ensured the parent directory for an authorized creation, the core follows this lifecycle (existing-checkout inspection and planning do not require provisioning missing parents):

1. Inspect the explicit destination. If present, validate and report it without fetching, resetting, configuring, or deleting it. Refuse files, empty directories, wrong origins, and invalid checkout roots.
2. For an authorized missing destination, require and check the existing parent directory, then allocate a unique sibling staging directory. If the parent is missing or unusable, report failure rather than creating it.
3. Clone into staging with `core.sharedRepository=group` supplied as repository-local clone configuration, including forwarding the Git clone configuration option through the `gh` adapter. This is not `git clone --shared`, which uses local object alternates and is unrelated.
4. Verify the local sharing value and basic checkout identity. Run any workflow-owned new-clone preparation and validation before publication. Failure must not report readiness.
5. Reserve the destination atomically without replacing even an empty directory created by another invocation. If another target appears, preserve it and report the collision; do not silently adopt it in the losing creation attempt.
6. Publish the verified staged contents into the reserved directory. Preserve directory sharing semantics when publishing; do not replace a group-sharing repository root with a differently configured reservation directory unnoticed.
7. Report success only after complete publication. Always clean up only this invocation's staging data. If publication partially fails, preserve the partial destination and report its path for inspection rather than recursively deleting or retrying over it.

Publication is protected against target replacement but is not an atomic visibility guarantee for the whole repository. A concurrent resolver may temporarily observe an incomplete target and must fail closed; it must never repair, erase, or treat that target as clean automatically. Existing workflows' later partial failures, such as Bench PR selection failure, remain workflow-owned recovery cases.

Group-sharing configuration belongs in the core so every backend receives it before checkout writes, and it persists for future Git operations. It is not a promise that arbitrary users can write working-tree files: appropriate group membership, directory permissions, umask/ACL setup, and root provisioning remain deployment responsibilities. Do not recursively chmod/chown existing repositories or relax unrelated directories to make a clone succeed.

### 7. Document sharing and Git trust separately

Repository-local `core.sharedRepository` does not resolve Git's ownership trust checks. Document per-user trust setup for repositories under the managed root, including directory-scoped `safe.directory` support and version considerations. Scope examples to the actual managed checkout directories; never recommend a universal `safe.directory=*` as the default.

Do not modify global Git configuration, inject trust bypasses, or assume privileged and sandboxed users share a home directory. Report ownership/trust failures as actionable errors. Existing repositories are neither reconfigured nor silently trusted by checkout-manager resolution.

## Risks / Trade-offs

- **Breaking destination behavior** -> Remove the standalone `path` argument and `$OBA_WORKSPACE` overrides explicitly in schema, workspace context, docs, and skills; do not silently fall back to external checkouts.
- **Shared-module extraction changes caller behavior** -> Retain clone variants, authorization, logging/cancellation, and workflow-owned ref/update operations; test each integration rather than only the core.
- **Concurrent creation or publication failure** -> Reserve targets exclusively, preserve competing or partially published destinations, and report incomplete results without automatic replacement.
- **Sharing configuration is mistaken for full multi-user provisioning** -> Verify repository-local configuration and document permissions and trust as separate prerequisites.
- **New clone options leak workflow policy into the core** -> Keep structured creation options and new-clone preparation bounded; prohibit existing-repository update behavior in checkout-manager methods.

## Migration Plan

1. Add the storage properties and explicit directory-ensure operation, root-independent core, and checkout manager with isolated tests. Reuse existing root configuration and path layout; add no persistent checkout registry or state migration.
2. Replace all four direct clone paths with checkout-manager calls. Retain existing caller-owned update and lifecycle behavior. Update standalone tool arguments, workspace context, documentation, and skills together.
3. Remove `$OBA_WORKSPACE` handling from standalone and companion checkout placement. Leave external repositories untouched and explain the changed lookup behavior; relocation is an explicit operator action outside this change.
4. Verify storage directory provisioning and error reporting, read-only property access/planning, core refusal of missing parents, core failure/cleanup behavior, checkout-manager destinations, both clone backends, early local sharing configuration, concurrent-target preservation, and all four integration paths using temporary storage and injected/local Git execution.
5. Verify the standalone tool remains a checkout-manager wrapper and no workflow retains a direct clone path outside the shared implementation. Run deterministic tests and extension registration validation when tool arguments change.
6. Rollback is a package/code rollback, not a repository rollback. New repositories remain at the same conventional locations and keep their local sharing configuration. Do not delete or relocate repositories as part of rollback.
