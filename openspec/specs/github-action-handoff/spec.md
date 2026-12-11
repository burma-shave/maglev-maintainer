# github-action-handoff Specification

## Purpose

Help the agent prepare readable scripts for a human to inspect and run, then use the script and its output to update pending work without a publication-tracking system.

## Requirements

### Requirement: Prepare handoffs only on request
Agent guidance SHALL prepare handoffs only when the user requests them for selected work, defaulting to Bash unless the user requests another language or format. Generation and validation SHALL NOT publish or mark proposals completed. Human execution SHALL perform the shown writes without extra preview/apply gates unless requested.

#### Scenario: Default handoff
- **WHEN** the user asks for a script covering selected proposals without specifying a language
- **THEN** the agent prepares a Bash script and explains its targets, prerequisites, and execution effects
- **AND** no GitHub write occurs during generation or syntax checking

#### Scenario: User overrides the default
- **WHEN** the user requests a different language or handoff format
- **THEN** the agent follows that request while keeping the scope and writes clear to a human reader

### Requirement: Make scripts easy to inspect
Generated scripts SHALL show explicit targets, text to be posted, and GitHub writes in readable form. Simple loops over explicit targets and small named helpers SHALL be permitted. Encoded text, hidden runtime pending-work inputs, and general-purpose execution frameworks SHALL be avoided. Proposal IDs and fingerprints SHALL be optional references, not required execution metadata.

#### Scenario: Repeated label changes
- **WHEN** selected work applies the same label change to several explicit issues
- **THEN** the script can use a simple loop over visible issue identifiers
- **AND** the actual high-level write command and label changes remain easy to inspect

#### Scenario: Text contains shell syntax
- **WHEN** an issue body or review contains quotes, substitutions, or shell metacharacters
- **THEN** its text remains visible and is passed as literal data rather than evaluated
- **AND** private supporting reasons are not silently added to the posted body

### Requirement: Prefer high-level GitHub commands
Handoff guidance SHALL favor high-level `gh` commands and avoid `gh api` or raw REST/GraphQL fallbacks. When a command cannot make the exact change, the agent SHALL discuss an efficient alternative with the user rather than defaulting to awkward repetitive manual steps. Any change in meaning SHALL require explicit agreement.

#### Scenario: Thread operation is unsupported
- **WHEN** the proposed thread operation lacks a suitable high-level command
- **THEN** the agent discusses practical alternatives and how they differ
- **AND** it does not silently substitute a comment, inject a raw API call, or assign many repetitive manual changes

#### Scenario: No acceptable alternative
- **WHEN** no efficient alternative achieves the user's agreed goal
- **THEN** the unsupported work remains pending while the user decides how to proceed
- **AND** the handoff does not claim to complete it

### Requirement: Show targets and practical safety checks
Generated handoffs SHALL use explicit repositories and targets and visible checks for conflicting remote changes where practical. They SHALL preserve unrelated labels, stop conflicting writes rather than silently changing the proposal, and explain that GitHub can change between a check and a write. They SHALL warn about duplicate writes on reruns where relevant.

#### Scenario: Description changed before execution
- **WHEN** a guarded description replacement finds remote content differing from the expected and desired content
- **THEN** the script skips or stops that write and reports the conflict without overwriting it

#### Scenario: Unrelated labels exist
- **WHEN** the script adds or removes selected labels
- **THEN** it changes only those labels and leaves unrelated labels untouched

### Requirement: Support execution as another user
Handoff guidance SHALL support human execution via `su`, using absolute script and output paths where files are used, explicit repository arguments, and documented runtime and authentication prerequisites. It SHALL NOT assume the working directory or inherited environment, expose credentials, or require the execution user to change the pending-work store. Temporary payload files SHALL be created securely and cleaned up.

#### Scenario: Human switches execution user
- **WHEN** the human runs a generated script as another user with a different working directory and HOME
- **THEN** the script uses the explicit targets and paths rather than repository or directory defaults
- **AND** the human can determine which prerequisites and authentication are required

### Requirement: Keep captured output safe and readable
When a handoff captures output in a file, guidance SHALL arrange a destination the execution user can safely write and the agent can read. It SHALL check the destination before publication and avoid symlink hazards, accidental overwrites, and overly permissive directories. Output SHALL be nonsensitive; credentials and unrelated files SHALL NOT be exposed to solve access problems.

#### Scenario: Output destination is unusable
- **WHEN** an agreed output location cannot be safely written or made readable to the agent
- **THEN** the script reports the problem before publication
- **AND** it does not broadly relax unrelated permissions to work around it

#### Scenario: Output recording fails during execution
- **WHEN** an agreed output file cannot be written after an action
- **THEN** the script reports the failure and stops further writes rather than silently losing feedback
- **AND** the failed recording does not imply that the action itself failed

### Requirement: Keep feedback simple
Scripts SHALL make actions and their outcomes understandable through ordinary output, action summaries, URLs, or brief errors. Separate result files, JSON schemas, proposal/revision tuples, and pre-write attempt records SHALL NOT be required. Useful earlier output SHALL be preserved after later failures where practical. Missing output SHALL NOT imply that a remote write failed.

#### Scenario: Partial execution
- **WHEN** one action succeeds and a later action fails
- **THEN** available output distinguishes their outcomes and retains captured remote identifiers where practical
- **AND** it does not suggest that all actions succeeded or failed together

#### Scenario: Execution is interrupted
- **WHEN** publication or output recording is interrupted or inconclusive
- **THEN** the agent treats unclear outcomes as uncertain and investigates before repeating a potentially duplicate write
- **AND** no complete interruption record or automatic retry is promised

### Requirement: Agent follows up using available evidence
Agent guidance SHALL compare scripts, ordinary output, user statements, saved context, and current goals to decide what happened and what remains. It SHALL use read-only GitHub checks where useful and ask when genuinely unclear. Fingerprint matching SHALL NOT be a completion gate. No reusable executor, automatic result importer, or deterministic remote tracking service SHALL be added.

#### Scenario: Script and output return to the agent
- **WHEN** the user passes back the script and ordinary output after running it
- **THEN** the agent can inspect the actual targets, text, and reported actions and update pending work with a brief explanation
- **AND** no structured result file or revision tuple is required

#### Scenario: Returned script differs from current proposal
- **WHEN** the returned script used earlier text or targets
- **THEN** the agent compares what happened with the current goal and decides whether to keep, revise, or complete the proposal
- **AND** neither success output nor a fingerprint decides completion automatically

#### Scenario: User confirms work without output
- **WHEN** the user clearly confirms they performed the intended changes through another route
- **THEN** the agent can update pending work from that confirmation without requiring a script, result file, or mandatory remote check
- **AND** work outside the confirmed scope remains pending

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
