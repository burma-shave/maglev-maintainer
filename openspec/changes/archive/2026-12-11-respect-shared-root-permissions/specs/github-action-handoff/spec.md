# Spec Delta

## ADDED Requirements

### Requirement: Managed handoff artifacts cooperate with shared-root access
Guidance SHALL create managed handoff scripts, directories and retained nonsensitive output compatibly with the operator's shared-root group policy. With setgid parents and a cooperative umask, scripts SHALL be group-readable, group-writable and group-executable, and output SHALL be group-readable and group-writable. ACLs and a configured group name SHALL NOT be required.

#### Scenario: Prepare and execute through different accounts
- **WHEN** one execution user prepares a managed script and another group member inspects and executes it under a cooperative deployment policy
- **THEN** the script remains accessible through its absolute path and editable by either account
- **AND** the package does not copy credentials or configure either account's authentication
- **AND** preparing the script still does not authorize its execution

#### Scenario: Return captured output to the preparing account
- **WHEN** the execution user captures nonsensitive output in an agreed shared managed directory
- **THEN** the preparing account can read and update that output through owning-group access
- **AND** output creation retains existing destination checks, exclusive creation and no-overwrite behavior

#### Scenario: Temporary payload stays private
- **WHEN** the script creates an invocation-local request payload
- **THEN** a restrictive temporary directory and cleanup remain valid
- **AND** a temporary restrictive umask does not inadvertently make retained shared output owner-only

#### Scenario: Respect operator access choices
- **WHEN** scripts are created beneath a parent with optional default ACLs or a restrictive umask
- **THEN** guidance preserves inherited access choices rather than prescribing unconditional `chmod 0755` or world-accessible directories
- **AND** unmet sharing prerequisites are explained without changing unrelated paths or automatically granting publication access
