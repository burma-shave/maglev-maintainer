# Tasks

## 1. Storage directories

- [x] 1.1 Add an injectable storage abstraction using the existing maintainer-root resolver and derived directory properties; verify default and configured roots, conventional locations, and agreement with existing path exports through isolated tests.
- [x] 1.2 Add explicit directory provisioning owned by storage; verify it creates missing ancestors, preserves existing directories, reports unusable paths and filesystem errors, and does not pre-create repository destinations.
- [x] 1.3 Keep storage construction and property access read-only; verify no directories are created in an empty temporary root and document the property-access versus directory-ensure contract in the storage API documentation.

## 2. Root-independent checkout core

- [x] 2.1 Extract a core checkout API accepting an explicit destination, creation mode, clone options, and injected execution dependencies; verify it works with temporary paths independent of Maintainer configuration and refuses applied creation with a missing parent without provisioning that parent.
- [x] 2.2 Implement existing-checkout inspection and structured outcomes; verify valid dirty repositories are preserved, configuration is unchanged, and files, empty directories, wrong origins, and nested non-root destinations are reported without replacement.
- [x] 2.3 Centralize Git and GitHub CLI clone execution with structured options and local group-sharing configuration supplied during cloning; verify argument forwarding for both backends and use local Git fixtures to verify the effective setting persists before new-clone preparation runs.
- [x] 2.4 Preserve staged new-clone preparation and validation before publication; verify the hook runs only on new staged repositories, never on existing destinations, and clone, sharing-setup, and preparation failures report failure and clean up only invocation-owned staging.
- [x] 2.5 Implement exclusive destination reservation and publication with existing no-overwrite behavior; verify competing empty and populated destinations remain unchanged, successful publication retains intended sharing semantics, and partial publication is preserved and reported without readiness.
- [x] 2.6 Document the core's existing-parent requirement, outcomes, backend options, new-clone preparation hook, and cleanup responsibilities; verify the documented API matches its tests and does not depend on storage or workflow categories.

## 3. Checkout manager

- [x] 3.1 Add checkout-manager entry points for standalone, Bench, companion, and pinned legacy source creation using injected storage and the shared core; verify each derives the conventional destination and supplies the expected repository and clone options.
- [x] 3.2 Resolve companion URLs and aliases through the existing repository definitions and retain existing identifier checks for Bench IDs and versions; verify canonical alias reuse and workflow-specific destination derivation in manager tests.
- [x] 3.3 Coordinate directory provisioning only for authorized missing-checkout creation; verify plans and existing-checkout reuse do not provision directories, storage failures prevent cloning, and manager methods perform no existing-repository update operations.
- [x] 3.4 Document storage, manager, and core responsibilities in `docs/design.md`; verify the documented entry points match the manager API and describe clone policy separately from workflow-owned updates and lifecycle operations.

## 4. Standalone tool and workspace context

- [x] 4.1 Route standalone resolution through the checkout manager and retain optional ref behavior; verify default-branch creation, detached explicit-ref creation, matching existing refs, mismatch refusal without fetch/switch/reset, dirty-work preservation, and planned versus ready results.
- [x] 4.2 Make `maglev_checkout` a thin schema/manager/result adapter and remove its `path` argument without adding a replacement destination argument; verify unsupported destination arguments are rejected and tool tests confirm creation is delegated to the manager.
- [x] 4.3 Use shared storage-derived locations in workspace context and remove standalone `$OBA_WORKSPACE` placement handling; verify workspace context and checkout results agree, context remains read-only, and external workspace repositories remain untouched.
- [x] 4.4 Update standalone checkout and workspace-context guidance in `README.md`, `docs/design.md`, relevant skills, and tool descriptions; verify examples use the conventional location and retained apply/ref options without destination overrides.

## 5. Bench integration

- [x] 5.1 Replace Bench's direct clone operation with checkout-manager delegation while retaining GitHub CLI cloning, execution reporting, and error propagation; verify Bench tests exercise manager creation and applied failures preserve recoverable state.
- [x] 5.2 Preserve Bench branch/PR selection, registry identity, plan/apply behavior, tmux/Pi startup, and existing-checkout recovery outside shared creation; verify existing Bench regression tests and new integration cases pass without weakening lifecycle safeguards.
- [x] 5.3 Update Bench architecture documentation to show checkout-manager delegation while retaining workflow-owned lifecycle operations; verify documented paths and operation ordering against Bench integration tests.

## 6. Companion and legacy runtime integration

- [x] 6.1 Replace companion direct cloning with checkout-manager delegation and remove companion `$OBA_WORKSPACE` placement handling; verify shallow clone options, canonical aliases, local sharing configuration, standard locations, and preservation of external workspace repositories.
- [x] 6.2 Preserve companion resolution's existing creation authorization and post-resolution update policies; verify conditional reference fast-forwards and editable-wiki freshness checks remain workflow-owned and the wiki is not automatically pulled.
- [x] 6.3 Replace legacy runtime source-cache cloning with checkout-manager delegation; verify pinned shallow tag selection, conventional cache reuse, local sharing configuration, no creation during runtime planning/status, and creation errors reported before build/start work continues.
- [x] 6.4 Update companion/runtime documentation, relevant skills, and tool guidance to reflect shared creation and storage-derived locations; verify no active guidance advertises removed workspace placement overrides and that pinned/runtime authorization behavior remains accurately described.
- [x] 6.5 Document group membership, filesystem permissions, and per-user Git trust separately from local sharing configuration, including appropriately scoped directory trust where supported; verify error tests report trust/configuration failures without global Git configuration, ownership, permission, or existing-repository changes.

## 7. Cross-workflow validation

- [x] 7.1 Add a cross-workflow regression check covering all four creation paths; verify they delegate through the checkout manager, no workflow retains direct clone execution, and newly created repositories receive the common sharing behavior using isolated storage and local/injected execution.
- [x] 7.2 Run `npm test`, explicit per-file `node --check` over extension/test sources, and `git diff --check`; verify all pass and record any validation limits without using real maintainer state, network-dependent clone tests, or destructive lifecycle operations.
- [x] 7.3 Verify isolated Pi extension loading and changed tool registration/schema behavior with temporary storage; confirm `maglev_checkout` exposes only its supported arguments and workspace-context calls create no directories.
- [x] 7.4 Run `openspec validate managed-repository-creation --strict` and review proposal/spec/design/task coherence against the finished implementation; verify every capability scenario is covered by tests or an explicit documented validation result.
