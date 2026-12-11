# Proposal

## Why

CheckoutManager introduced Storage as a shared root and repository-parent helper, but state, Benches, runtimes, and artifacts still define paths and perform filesystem I/O independently. Extending that foundation gives project code one filesystem boundary and inference one authoritative view of the same layout, without creating another managed root.

## What Changes

- Expand the existing Storage abstraction to own the complete managed layout and the project's direct filesystem operations, including reads, inspection, provisioning, exclusive creation, atomic replacement, and removal.
- Route tools, extension modules, CheckoutManager, and filesystem-dependent domain helpers through that abstraction; retain root-independent checkout mechanics through injected filesystem access.
- Derive workspace context and target-specific artifact paths from the same layout, including a concrete general plans directory and ownership guidance for canonical state.
- Keep one configured managed root; distinguish explicit external inputs and packaged resources from managed storage. Git and Docker retain their own I/O, with managed destinations supplied by Storage.
- Add architectural checks against direct filesystem imports and duplicated managed layout definitions outside the abstraction.
- Preserve existing on-disk locations, root configuration aliases, read-only planning, authorization, locking, collision handling, and preservation semantics. No state migration, sandbox enforcement, or new publication mechanism.

## Capabilities

### New Capabilities

- `managed-filesystem`: A single-root layout and filesystem access authority shared by project operations and inference-facing discovery.

### Modified Capabilities

None. Existing managed-repositories, pending-work, and handoff requirements remain authoritative; this change broadens their shared infrastructure without changing their workflow contracts.

## Impact

- `extensions/storage.ts`, `paths.ts`, `workspace-context.ts`, root/identity bootstrap, and production dependency wiring.
- Repository management, Bench lifecycle and registry/context, runtime generation/logging, state readers, atomic-write helpers, decision locks, and pending-work persistence/context.
- Tests for storage, paths/context, checkout safety, transaction concurrency, lifecycle preservation, and extension loading; project architecture and artifact guidance.
- No new runtime dependency is expected. Internal helper signatures may change; public tool names and existing storage locations remain stable. Workspace context gains additive discovery information.
