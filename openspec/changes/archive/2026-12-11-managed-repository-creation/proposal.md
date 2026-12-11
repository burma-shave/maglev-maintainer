# Proposal

## Why

Maglev Maintainer creates repositories through four independent paths, duplicating creation mechanics and making repository-sharing behavior inconsistent. Common creation mechanics and storage-derived locations should simplify these workflows and support use by both sandboxed and privileged users on the same system.

## What Changes

- Route creation of standalone Maglev, Bench, companion, and pinned legacy runtime source checkouts through a common CheckoutManager that applies workflow-specific repository, location, and clone policy.
- Add a storage abstraction built on the existing maintainer-root configuration. It exposes directory properties and ensures required parent directories exist during authorized creation.
- Add a root-independent checkout core that accepts an explicit destination with an existing parent and handles cloning, staging, sharing configuration, publication, and cleanup.
- Preserve conventional locations: `checkouts/maglev`, `checkouts/<bench-id>`, `companion-repos/<canonical-repo-name>`, and `runtimes/source/oba-<version>` beneath the configured root.
- Keep planning and path discovery read-only. Verify existing checkout identity, preserve local work, and report creation errors without overwriting existing or competing destinations.
- Configure `core.sharedRepository=group` during repository creation and persist it in repository-local configuration, consistently across all four creation paths.
- Explain the separate Git trust setup needed when users access repositories owned by another user, including directory-scoped trust where supported. Do not silently modify users' global Git trust configuration.
- Make `maglev_checkout` a thin wrapper around CheckoutManager, retaining plan/apply and optional ref behavior.
- **BREAKING**: Remove the standalone checkout tool's `path` argument and remove `$OBA_WORKSPACE` overrides from standalone and companion checkout resolution. Use the standard storage-derived locations.
- Preserve workflow-specific clone options, ref selection, updates, and lifecycle behavior. Fetch, pull, switch, reset, and Bench lifecycle operations remain workflow-owned rather than becoming core creation operations. Preserve each caller's existing authorization behavior.

## Capabilities

### New Capabilities

- `managed-repositories`: Consistent repository creation and reuse at conventional storage locations, with repository-local group sharing and preservation of existing work across Maintainer workflows.

### Modified Capabilities

None.

## Impact

- Creation paths in `extensions/maglev-checkout.ts`, `extensions/bench-core.ts`, `extensions/companion-repos.ts`, and `extensions/api-runtime.ts`.
- Root/path integration in `extensions/identity.ts` and `extensions/paths.ts`, plus storage, CheckoutManager, and root-independent checkout-core abstractions.
- Checkout tool schema, registration, workspace-context output, tests, skills, and documentation where destination semantics, sharing setup, or workspace overrides are exposed.
- Existing repositories are not migrated, relocated, or retroactively reconfigured by this change. External workspace repositories remain untouched.
