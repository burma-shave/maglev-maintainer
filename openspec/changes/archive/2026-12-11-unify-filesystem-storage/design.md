# Design

## Context

See proposal.md for motivation. The CheckoutManager feature established `workflow -> CheckoutManager -> Storage + checkoutCore`. Today Storage only exposes repository-parent paths and guarded parent provisioning. `paths.ts` adds state constants; workspace context and individual workflows independently construct the rest of the layout. Multiple extension modules import Node filesystem APIs directly.

Important seams already exist: checkout-core accepts command execution and entry-move dependencies; state helpers accept file paths; workspace context accepts independently supplied paths. These are useful test seams but currently permit inconsistent layouts. Identity bootstrap reads package.json synchronously and Storage imports identity for root resolution, so moving all filesystem access into a module that imports Storage would introduce a cycle.

Existing specs for managed repositories, durable pending work, and handoffs remain unchanged. The new managed-filesystem spec adds coherent discovery and shared filesystem guarantees rather than replacing workflow policy.

## Goals / Non-Goals

**Goals:**
- Extend Storage instead of introducing a competing storage manager.
- Make layout construction pure and filesystem access substitutable.
- Keep the root-independent repository core usable without knowledge of environment configuration.
- Make the architectural boundary testable across all production extension modules.

**Non-Goals:**
- A virtual filesystem, security sandbox, global singleton requirement, or interception of third-party syscalls.
- New state formats, layout migration, ownership/permission repair, Git trust changes, or fixes to unrelated lifecycle findings.
- Moving proposal validation, evidence-reference decisions, or lifecycle authorization into a generic storage class.

## Decisions

### 1. Evolve Storage into the facade over layout and I/O

Storage owns one immutable absolute root and a pure layout API. Provide named general locations and resource-specific resolvers for Bench IDs, canonical companion names, runtime IDs, and legacy versions. Scoped child resolution supports variable artifact filenames without allowing callers to reconstruct root-relative conventions.

Cover the existing layout completely: state and state filenames; checkouts; Bench definition, startup context and reports; companion repositories; pending contribution notes; runtime source, manifests, Compose/config files and logs; scripts; plans. Operation-local staging names, incomplete markers, lock paths, and temporary sibling files are resolved by storage-side helpers rather than recreated by workflows. Domain code supplies resource identities, not relative directory recipes.

`paths.ts` may retain existing exported constants as projections of the production Storage instance, but cannot remain an independent layout implementation. Root configuration retains manifest-derived defaults and the explicit legacy environment alias. Do not accept independently overridden child roots.

Alternative rejected: a larger constants file alone. That still leaves direct I/O and inconsistent child roots possible.

### 2. Separate the native filesystem adapter from root configuration

Create a narrowly scoped filesystem implementation module, such as `storage-filesystem.ts`, that alone imports Node filesystem APIs. It has no dependency on Storage, identity, workflow modules, or root configuration. Storage uses this adapter and exposes scoped operations; root-independent cores receive the filesystem interface through dependencies. The interface supports only required mechanics: text/JSON persistence, synchronous packaged-input reading for bootstrap, metadata and directory inspection, realpath/access checks, file handles needed by locks, exclusive creation, staging, move/rename, append, chmod, unlink, and recursive cleanup.

Identity reads the package manifest through the root-free adapter. This avoids `identity -> Storage -> identity`. Other packaged resources use explicit resource access through the same boundary. Do not resolve a managed root just to read package identity.

A low-level interface may use explicit absolute paths for repository inspection and transaction internals. The high-level managed API must resolve named resources first; arbitrary path primitives are not a replacement for layout authority. File handles and filesystem errors must preserve required semantics rather than be flattened into misleading booleans.

Alternative rejected: require checkoutCore to import a configured Storage singleton. This would couple reusable mechanics to environment/root policy.

### 3. Keep policy in its owning domain

Decision and pending-work modules retain schema validation and transaction callbacks. Locking uses shared I/O mechanics but retains complete read-modify-write coverage, cancellation, owner checks, and no age-based lock stealing. Pending-work retains stale manual-edit detection and exclusive mode-0600 temporary files; do not replace it with the weaker generic JSON writer.

CheckoutManager retains repository selection and creation authorization. checkoutCore retains staged publication, competing-destination protection, sharing verification, and partial-publication preservation, using injected I/O. Bench and contribution cleanup retain their existing preservation checks. No generic remove method grants permission to delete.

Alternative rejected: turn Storage into a service that owns all domain mutations. That would centralize unrelated business rules rather than filesystem access.

### 4. Use a shared instance for production wiring, explicit instances in tests

Construct production Storage at the composition boundary and pass it or its narrow interfaces through workflow dependencies. Replace independently supplied workspace root/state/checkout paths with the coherent layout dependency. Internal helper signatures can change; public tools and on-disk locations do not.

Tests may use isolated Storage instances and native temporary-directory fixtures. They do not need to route fixture setup through the abstraction under test. Cross-process tests must configure the same temporary root for participating processes.

### 5. Workspace context is a projection, not a second authority

Preserve existing context fields and derive them from Storage. Add `artifacts.plansDir` and an ownership map for canonical documents identifying their mutating tools/tool families. Resolve target-specific locations using the existing Bench registry and stable identity; do not fabricate a reports directory without a target. Keep path discovery read-only even on unprovisioned roots.

Update skills and architecture documentation to use returned locations, not instructions to join root-relative strings. Inference remains able to use shell tools; this is discoverability and project discipline, not enforcement of agent behavior.

Alternative rejected: expose only the root plus prose conventions. That still requires inference to implement the layout itself.

### 6. External inputs and subprocesses are explicit boundary cases

An explicitly selected external source checkout remains supported. Package assets live with the package. Neither becomes another managed root. Access to these inputs goes through the filesystem interface; generated managed outputs still use Storage locations.

Git and Docker execution remain in their existing adapters. Managed destinations, working directories, bind-mount paths, and generated files must come from layout/scoped resource resolution. Do not require interception of Git/Docker internals, Docker volumes, or human-executed handoff scripts. Scripts' default managed destinations come from discovery; explicit user-requested output locations retain existing guidance and authorization.

### 7. Enforce the architecture in deterministic tests

Add a source-boundary test covering production extension modules: reject Node filesystem imports/requires/dynamic imports outside the narrowly named native adapter, including bare `fs` and `fs/promises` forms. Reject newly introduced shell filesystem commands used as bypasses; existing repository/Docker command execution is not such a bypass. Keep any allowed bootstrap code inside the same adapter, not a growing exception list.

Use focused source checks and layout contract tests to catch duplicated managed directory recipes outside storage-owned layout modules. Contract tests compare operations and context across alternate roots, all resource categories, and PR-associated branch Benches. Source checks are architectural guardrails, not proof against deliberately obfuscated code.

## Risks / Trade-offs

- Broad dependency changes can alter filesystem error handling -> migrate consumer groups with existing regression tests and preserve native error codes where callers depend on them.
- Generic atomic helpers can weaken transactional guarantees -> retain separate documented transaction strategies and run cross-process tests.
- Lexical containment is not symlink security -> validate resource identifiers and scoped children, preserve existing lstat/realpath refusals, and do not claim TOCTOU-proof sandboxing. Root ancestors may be intentionally provisioned through system layout; avoid an unrelated blanket symlink ban.
- A facade can become a grab bag -> separate pure layout, native mechanics, and domain policy behind narrow interfaces.
- Discovery output can drift from operations -> derive both from the same instance and assert parity; additive output must preserve current consumers.
- Import-boundary tests can miss filesystem subprocess bypasses -> pair source checks with review of all command adapters and document their intentional scope.

## Migration Plan

1. Introduce storage layout and native adapter with isolated tests, preserving existing paths and configuration.
2. Move repository, state/locking, Bench, runtime, and evidence consumers in testable groups. Remove direct filesystem imports and independent layout construction as each group migrates.
3. Switch workspace discovery and production wiring to Storage; update skills/docs and enable whole-project boundary checks.
4. Run deterministic regressions, per-file syntax checks, diff checks, and isolated Pi extension-loading validation. Do not execute destructive lifecycle operations on real maintainer state.

No data migration or deployment-time writes are required. Rollback is a code rollback using the same configured root and unchanged state formats; leave existing data and resources in place.
