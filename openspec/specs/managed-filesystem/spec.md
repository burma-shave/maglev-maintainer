# managed-filesystem Specification

## Purpose

Provide one authoritative managed filesystem layout so maintainer operations and agent discovery agree on resource locations while preserving existing data and workflow safeguards.

## Requirements

### Requirement: Coherent single-root layout
The system SHALL derive all maintainer-owned state, checkout, Bench, runtime, evidence, and artifact locations from one configured managed root. Discovery and operations SHALL agree on those locations. Existing conventional locations and explicit root configuration aliases SHALL remain supported without automatic relocation or legacy-path discovery.

#### Scenario: Configure an alternate root
- **WHEN** the maintainer root is configured to a new absolute location
- **THEN** all managed locations resolve beneath that root using their existing relative layout
- **AND** discovery reports the same destinations that operations use
- **AND** no child location independently selects another managed root

#### Scenario: Existing installation is used
- **WHEN** an installation adopts the filesystem abstraction with its existing root configuration
- **THEN** its state, checkouts, Bench identities, and runtime locations remain unchanged
- **AND** the system does not move data or discover another root implicitly

### Requirement: Read-only layout discovery
Obtaining general or target-specific managed locations SHALL NOT create directories, write files, initialize state, or change repository configuration, including when the root does not yet exist.

#### Scenario: Discover an unprovisioned root
- **WHEN** workspace context is requested for a missing managed root
- **THEN** it returns the conventional locations
- **AND** the root remains absent after discovery

### Requirement: Actionable layout authority for inference
Workspace discovery SHALL expose concrete general artifact destinations, including plans, scripts, and durable pending context, and selected-target destinations where applicable. It SHALL distinguish ordinary working artifacts from canonical state requiring its owning tools. Existing discovery fields SHALL retain their meanings.

#### Scenario: No Bench is selected
- **WHEN** inference requests general workspace context
- **THEN** it receives an absolute plans directory without having to reconstruct the layout
- **AND** it receives the scripts and pending-context directories
- **AND** it is not given a fabricated target Bench reports directory

#### Scenario: Associated branch Bench is selected
- **WHEN** context is requested for a branch Bench associated with a PR
- **THEN** its checkout and report destinations use the stable Bench identity
- **AND** they match the lifecycle operations' destinations

#### Scenario: Canonical state is discoverable
- **WHEN** context identifies a canonical state document
- **THEN** discovery identifies the owning tool or tool family for mutation
- **AND** exposing its path does not imply permission for direct editing

### Requirement: Explicit external inputs do not redefine storage
Explicit source checkouts and packaged resources SHALL remain distinguishable from managed storage. Using such inputs SHALL NOT select a second managed root or relocate generated runtime state. The system SHALL NOT claim to sandbox inference, Git, Docker, or human-executed scripts.

#### Scenario: Runtime uses an external source checkout
- **WHEN** an authorized runtime start selects a source checkout outside the managed root
- **THEN** the source remains an explicit input
- **AND** generated runtime configuration, manifest, and logs use the configured managed root

### Requirement: Managed resource identifiers cannot escape their scope
Managed locations derived from resource identifiers or relative child names SHALL reject absolute-path substitutions and parent traversal outside their intended scope. Filesystem access SHALL preserve applicable symlink and destination identity refusals rather than silently following them during destructive operations.

#### Scenario: Resource name attempts traversal
- **WHEN** a managed resource identifier attempts to resolve outside its assigned directory
- **THEN** the system rejects the request before performing filesystem writes
- **AND** it leaves locations outside that scope unchanged

#### Scenario: Protected destination is a symlink
- **WHEN** a lifecycle or evidence operation encounters a symlink that its existing safety policy rejects
- **THEN** using the shared filesystem boundary preserves that refusal
- **AND** it does not remove the symlink target as a substitute

### Requirement: Shared access preserves workflow guarantees
Filesystem centralization SHALL preserve authorization, exclusive creation, transaction locking, atomic replacement, error reporting, and invocation-owned cleanup guarantees. It SHALL NOT grant publication authority, clear preservation blockers, or broaden lifecycle deletion scope.

#### Scenario: Concurrent durable mutations
- **WHEN** independent processes update different pending proposals under the shared access boundary
- **THEN** both accepted updates survive
- **AND** malformed documents and stale edits retain their existing rejection behavior

#### Scenario: Competing checkout destination appears
- **WHEN** a checkout destination appears during staged creation
- **THEN** the competitor is preserved and the collision is reported
- **AND** cleanup removes only invocation-owned temporary work

#### Scenario: Removal has unresolved preservation blockers
- **WHEN** a Bench or evidence cleanup request has blockers under its existing workflow policy
- **THEN** central filesystem access does not bypass those blockers
- **AND** planned operations remain non-mutating
