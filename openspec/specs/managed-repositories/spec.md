# managed-repositories Specification

## Purpose

Provide consistent repository creation and reuse for Maglev Maintainer workflows, using configured storage locations while preserving existing work and applying repository-local group-sharing configuration to new clones.

## Requirements

### Requirement: Conventional checkout locations

The system SHALL place standalone Maglev, Bench, companion, and legacy runtime source checkouts at their conventional locations beneath the configured maintainer root. Workspace context and checkout operations SHALL agree on those locations. `$OBA_WORKSPACE` SHALL NOT change standalone or companion checkout locations.

#### Scenario: Resolve checkout locations
- **WHEN** the maintainer root is configured
- **THEN** standalone Maglev resolves to `checkouts/maglev` beneath that root
- **AND** Benches resolve to `checkouts/<bench-id>`
- **AND** companions resolve to `companion-repos/<canonical-repo-name>`
- **AND** pinned legacy runtime sources resolve to `runtimes/source/oba-<version>`

#### Scenario: Workspace override is present
- **WHEN** `$OBA_WORKSPACE` is set and standalone or companion checkout resolution is requested
- **THEN** the system uses the configured maintainer-root location
- **AND** it leaves repositories in the external workspace untouched

#### Scenario: Companion alias
- **WHEN** legacy Java is requested through the `oba-java` alias
- **THEN** it resolves to the same companion checkout as `onebusaway-application-modules`

### Requirement: Standalone checkout tool uses its standard destination

The `maglev_checkout` tool SHALL resolve or create the standard standalone Maglev checkout without accepting a destination override. It SHALL retain plan/apply and optional ref selection behavior and report whether the result is planned, existing, newly created, or unsuccessful.

#### Scenario: Destination override is supplied
- **WHEN** a caller supplies the removed `path` argument to `maglev_checkout`
- **THEN** the tool rejects the unsupported argument rather than using it or silently ignoring it

#### Scenario: Standard checkout is available
- **WHEN** the standard standalone checkout exists and satisfies the request
- **THEN** the tool reports its resolved path and existing-checkout status
- **AND** it does not report that a new clone was created

### Requirement: Read-only planning and path discovery

Obtaining storage paths, reading workspace context, and planning checkout creation SHALL NOT create directories, clone repositories, or change Git configuration. A plan for a missing checkout SHALL distinguish a planned result from a usable checkout.

#### Scenario: Storage is not yet provisioned
- **WHEN** paths or workspace context are requested with no managed directories present
- **THEN** the system returns the conventional paths without creating directories

#### Scenario: Plan a missing standalone checkout
- **WHEN** standalone checkout resolution is requested without apply and the checkout is missing
- **THEN** the system reports a plan rather than readiness
- **AND** it performs no clone or directory/configuration writes

### Requirement: Authorized creation provisions parent directories

Authorized checkout creation SHALL ensure the required managed parent directories exist before cloning. Filesystem errors SHALL be reported as failures without claiming the checkout is ready. Existing workflow authorization behavior SHALL be preserved.

#### Scenario: Create under missing managed directories
- **WHEN** creation is authorized and the required parent directories are missing
- **THEN** the system creates those directories and attempts the requested clone

#### Scenario: Parent directory cannot be created
- **WHEN** a required parent directory cannot be created or used
- **THEN** the operation reports the filesystem failure
- **AND** it does not claim successful checkout creation

#### Scenario: Companion resolver requests a missing repository
- **WHEN** companion resolution requests a missing known repository
- **THEN** it retains its existing ability to create that repository as part of resolution
- **AND** standalone, Bench, and runtime creation retain their respective apply requirements

### Requirement: Existing checkout identity and preservation

Creation or reuse SHALL verify that an existing destination is the expected Git checkout root with the expected origin. It SHALL preserve existing contents and repository configuration. Unusable destinations SHALL produce errors without replacement. Any subsequent workflow-authorized updates SHALL remain separate from creation or reuse.

#### Scenario: Dirty checkout already exists
- **WHEN** a valid existing checkout contains local changes
- **THEN** creation or reuse preserves the changes and repository configuration
- **AND** it does not clone over, reset, or automatically repair the destination

#### Scenario: Destination is not the expected checkout
- **WHEN** a destination is a file, empty directory, unrelated repository, or nested directory rather than the expected checkout root
- **THEN** the operation reports an unusable destination
- **AND** it preserves that destination

### Requirement: New repositories use local group-sharing configuration

Every newly created standalone, Bench, companion, and legacy runtime source repository SHALL receive `core.sharedRepository=group` as repository-local clone configuration before checkout writes. Creation SHALL verify that the setting persists locally and SHALL NOT report success if configuration cannot be established.

#### Scenario: Create any supported checkout category
- **WHEN** a new repository is created for any of the four workflows
- **THEN** its local Git configuration contains an effective group-sharing setting
- **AND** subsequent Git operations can read that setting without a process-only configuration override

#### Scenario: Sharing setup fails
- **WHEN** local sharing configuration cannot be established or verified for a new clone
- **THEN** creation reports failure rather than readiness

#### Scenario: Existing repository lacks sharing configuration
- **WHEN** a valid existing checkout does not have local group-sharing configuration
- **THEN** creation or reuse leaves its configuration unchanged

### Requirement: Workflow clone and update behavior is preserved

Shared creation SHALL preserve workflow-specific clone options and subsequent ref/update behavior: standalone ref selection, Bench PR/branch setup, shallow companions, and shallow pinned legacy sources. Creation or reuse SHALL NOT itself update existing repositories.

#### Scenario: Standalone explicit ref
- **WHEN** a missing standalone checkout is created with an explicit valid ref
- **THEN** the new checkout has that ref selected at detached HEAD before it is reported ready

#### Scenario: Existing standalone checkout has a different ref
- **WHEN** an explicit requested ref does not resolve locally to the existing standalone checkout's HEAD
- **THEN** the operation reports the mismatch without fetching, switching, or resetting that checkout

#### Scenario: Pinned legacy source creation
- **WHEN** a missing legacy runtime source checkout is created for a pinned version
- **THEN** it uses a shallow clone of the corresponding version tag

#### Scenario: Companion workflow continues after resolution
- **WHEN** a companion checkout has been resolved or created
- **THEN** reference repositories retain their existing conditional fast-forward behavior
- **AND** the editable wiki is not automatically pulled

#### Scenario: Bench creation continues into setup
- **WHEN** a missing Bench repository has been created
- **THEN** its existing workflow performs PR or branch setup and lifecycle management under the existing authorization rules

### Requirement: Competing destinations are not overwritten

If a destination appears during creation, the creating operation SHALL preserve it and report the collision without replacing or adopting it as its own successful creation. An empty competing directory SHALL receive the same protection as a populated destination.

#### Scenario: Another invocation creates the destination
- **WHEN** a clone is in progress and another invocation creates its destination
- **THEN** the operation reports a collision
- **AND** the competing destination remains unchanged

### Requirement: Creation failures preserve useful state

Clone or preparation failures SHALL clean up only invocation-owned temporary work. Incomplete publication SHALL preserve the partial destination for inspection, report its path, and not claim readiness. The system SHALL NOT automatically erase or overwrite an incomplete destination on a later attempt.

#### Scenario: Clone or ref preparation fails
- **WHEN** cloning or preparation of a new staged checkout fails before publication
- **THEN** the operation reports failure and removes its temporary clone data
- **AND** it preserves any existing destination and managed parent directories

#### Scenario: Publication partially fails
- **WHEN** publishing a prepared checkout fails after some contents reach the destination
- **THEN** the operation preserves that destination and reports the incomplete result and path
- **AND** it does not report a ready checkout

### Requirement: Git trust and access prerequisites remain explicit

Guidance SHALL distinguish repository-local sharing from inherited filesystem access and Git ownership trust. It SHALL explain operator-provisioned setgid/group access and cooperative umasks, with optional ACLs, separately from per-user Git trust. Creation SHALL cooperate with that filesystem policy without requiring a group setting or automatically modifying global Git configuration, ownership or existing repository permissions.

#### Scenario: Users need access to shared repositories
- **WHEN** guidance describes shared use by sandboxed and privileged users
- **THEN** it explains group membership and filesystem permissions separately from `core.sharedRepository`
- **AND** it describes appropriately scoped Git trust configuration for each execution user
- **AND** it describes setgid plus a cooperative umask as sufficient without mandatory ACLs or a package group setting

#### Scenario: Git rejects repository ownership
- **WHEN** Git refuses access because the repository is not trusted by the execution user
- **THEN** the operation reports the trust failure without automatically changing global trust settings

### Requirement: Published checkouts preserve inherited sharing
New standalone, Bench, companion and legacy runtime source checkouts SHALL preserve the configured parent's inherited group and cooperative access through staging and publication. Git metadata SHALL retain verified repository-local sharing, and ordinary writable working-tree content SHALL be group-writable under a cooperative umask. Reuse SHALL NOT repair existing checkout permissions.

#### Scenario: Publish any supported checkout category
- **WHEN** a new checkout is created beneath a setgid shared parent with umask `0002` or `0007` and no default ACL
- **THEN** the published root and descendants retain inherited group ownership and directories retain setgid
- **AND** another group member can traverse the checkout, edit ordinary writable working-tree files and perform Git writes subject to that account's Git trust configuration

#### Scenario: Private staging directory
- **WHEN** checkout creation uses a private invocation-owned staging container
- **THEN** that container's private permissions do not make the published checkout owner-only or remove the destination's inherited sharing policy
- **AND** collision and partial-publication preservation behavior remains unchanged

#### Scenario: Reuse an existing checkout
- **WHEN** a valid existing checkout has restrictive permissions or lacks Git sharing configuration
- **THEN** reuse preserves its files and configuration without automatic chmod, chown or trust changes
