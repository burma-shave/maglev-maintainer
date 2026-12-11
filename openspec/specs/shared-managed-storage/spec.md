# shared-managed-storage Specification

## Purpose

Allow execution users sharing an operator-provisioned Unix group to continue the same maintainer work through one managed root, using ordinary inherited filesystem permissions rather than package-managed identities.

## Requirements

### Requirement: Operator-provisioned sharing without group configuration
The system SHALL support a managed root provisioned with a shared owning group, setgid directories and a cooperative process umask, without requiring ACLs, a group-name setting or configured execution-user identities. The system SHALL leave account membership, credentials, login context and global umask policy to the operator.

#### Scenario: Ordinary Unix sharing without ACLs
- **WHEN** an operator provisions a setgid root accessible to two execution users in its group and both run with umask `0002` or `0007`, without default ACLs
- **THEN** supported managed writes can create group-accessible content without additional package group configuration
- **AND** the package does not modify either account's credentials, membership or process-wide umask

### Requirement: Shared managed content remains group-accessible
With a correctly provisioned parent and cooperative umask, newly created managed shared files SHALL permit owning-group read/write access and shared directories SHALL permit owning-group read/write/traverse access while retaining inherited group ownership and directory setgid. This SHALL cover state, evidence, Bench context, reports, runtime configuration, logs and lock metadata; executable artifacts SHALL also permit group execution.

#### Scenario: Continue work from the other account
- **WHEN** either execution user creates managed state, a contribution directory or Bench context beneath the shared root
- **THEN** the other group member can read the files and continue authorized updates through the normal workflow
- **AND** newly created descendants remain in the inherited group

#### Scenario: Inspect a mutation lock
- **WHEN** one execution user holds a managed mutation lock
- **THEN** another group member can inspect its owner metadata
- **AND** the normal lock protocol still serializes mutations and never steals a lock because of its age or creator account

### Requirement: Replacement and publication retain cooperative access
Atomic replacement and staged publication SHALL produce shared destinations compatible with the destination parent's inherited sharing policy. The system SHALL NOT assume that renaming a new inode preserves the replaced file's mode or inherits destination ACLs. Existing atomicity, exclusive creation, collision preservation and failure cleanup guarantees SHALL remain intact.

#### Scenario: Alternate state writers
- **WHEN** both execution users alternately update a shared state document using atomic replacement
- **THEN** each published replacement remains readable and writable by the owning group under the cooperative deployment policy
- **AND** accepted unrelated records survive the existing locking and validation protocol

#### Scenario: Failed state replacement
- **WHEN** writing or publishing a replacement fails
- **THEN** the previous document remains intact according to the existing persistence guarantees
- **AND** invocation-owned temporary files are cleaned up without broad permission repair

### Requirement: Deployment policy remains authoritative
The system SHALL respect restrictive operator umasks and optional inherited ACLs rather than force shared access by broadening existing paths. Discovery and plans SHALL remain read-only. Ordinary operations SHALL NOT recursively repair existing permissions, change ownership or global Git trust, or introduce a credential or execution-user security policy.

#### Scenario: Restrictive umask
- **WHEN** an execution user creates managed content with umask `0077` and no default ACL
- **THEN** creation respects that mask instead of silently adding group access
- **AND** guidance explains that setgid alone inherits group identity, not access permissions

#### Scenario: Existing owner-only content
- **WHEN** existing managed files exclude the other execution user
- **THEN** discovery or reuse does not recursively chmod or chown them
- **AND** deployment guidance describes a separate operator-performed permissions adjustment

#### Scenario: Optional default ACL
- **WHEN** a shared parent supplies a default ACL
- **THEN** newly created shared content does not unnecessarily suppress inherited group access through owner-only creation modes or post-creation mode resets
- **AND** ACL tooling remains optional rather than a runtime dependency

### Requirement: Ephemeral work does not constrain published sharing
Invocation-local scratch data that is not a shared workflow artifact SHALL be allowed to remain private. Any content promoted from scratch storage into a shared destination SHALL satisfy the shared-destination access contract before being reported ready.

#### Scenario: Temporary handoff payload
- **WHEN** a handoff execution creates a temporary request payload outside shared artifact storage
- **THEN** it can use a private temporary directory with cleanup
- **AND** this does not make the retained handoff or captured shared output owner-only
