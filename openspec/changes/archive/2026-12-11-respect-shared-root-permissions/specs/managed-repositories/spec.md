# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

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
