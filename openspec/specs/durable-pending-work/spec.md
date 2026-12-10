# durable-pending-work Specification

## Purpose

Save proposed GitHub changes so the agent and user can review and update them together, across sessions and independently of Benches or how the changes are published.

## Requirements

### Requirement: Structured JSON proposals
The store SHALL keep proposals in one JSON document with stable IDs, explicit repositories and targets, proposed content, reasons, and links to sources or evidence. It SHALL support issue/PR comments, PR reviews, new issues, thread resolution, PR-description changes, and label changes. Saving proposals SHALL NOT require an executable plan or publication authorization.

#### Scenario: Several targets from one activity
- **WHEN** one investigation proposes changes across multiple PRs and issues
- **THEN** the store keeps separately identifiable proposals with their proposed content
- **AND** related proposals can share context without defining execution dependencies

#### Scenario: No suitable high-level command
- **WHEN** a proposed thread resolution cannot be expressed using a suitable high-level GitHub command
- **THEN** the proposal can still be saved and reviewed
- **AND** saving it neither publishes nor requires an API execution plan

#### Scenario: Malformed proposal
- **WHEN** a proposal contains an invalid target, unsupported kind, malformed review comments, or conflicting label additions/removals
- **THEN** validation reports a specific error rather than accepting the invalid proposal

### Requirement: Shared activity context
Proposals SHALL be able to link to several activities without belonging exclusively to one. Activity grouping SHALL help the agent find and understand work, not define execution order or require proposals to run together. Activity notes SHALL support recording that no change is needed without creating a proposal.

#### Scenario: Bulk issue triage
- **WHEN** one activity triages several issues with proposed comments, label changes, and no-change outcomes
- **THEN** the agent can present their shared context together
- **AND** only actual proposed changes appear as pending work

#### Scenario: PR review with follow-up issues
- **WHEN** a PR investigation produces comments and follow-up issue proposals
- **THEN** the proposals can share context while remaining separately selectable
- **AND** later work can update those proposals without having to adopt or execute the original group

### Requirement: Review related proposals together
Local tools and agent guidance SHALL support short filtered listings and loading selected proposals together. Users SHALL be able to understand proposed changes, reasons, and unresolved outcomes without opening individual storage files. A dedicated UI SHALL NOT be required.

#### Scenario: Review pending work together
- **WHEN** the user asks for pending work across several PRs
- **THEN** the agent can obtain short summaries with proposal IDs and load selected details
- **AND** the user can ask to keep, revise, discard, or select proposals in conversation

### Requirement: Find and refine existing proposals
Agent guidance SHALL use judgment to find related existing work, preserve useful reasons and sources, and keep different proposals separate. It SHALL explain ambiguous or contradictory proposals rather than silently combining them.

#### Scenario: Follow-up refines a pending description
- **WHEN** new evidence improves the same proposed PR-description change
- **THEN** the agent updates the existing proposal rather than creating a duplicate
- **AND** useful earlier reasons and content remain available

#### Scenario: Follow-up from another activity
- **WHEN** a later session investigates an issue with an existing proposal from bulk triage
- **THEN** the agent finds and updates the existing proposal where appropriate
- **AND** useful context from both activities remains available

### Requirement: Safe local persistence
Mutations SHALL validate stored data and use locked atomic read-modify-write updates. They SHALL reject detected stale local edits and preserve unrelated proposals and context. Invalid or unsupported documents SHALL produce errors rather than be overwritten or lose records. Storage checks SHALL NOT decide whether remote work fulfills a proposal.

#### Scenario: Conflicting local edits
- **WHEN** two writers submit conflicting local edits based on the same earlier data
- **THEN** the stale edit is rejected rather than overwriting the accepted change
- **AND** the agent can reload the proposal and discuss any remaining disagreement

#### Scenario: Different proposals updated concurrently
- **WHEN** two processes update distinct proposals in the same document
- **THEN** both accepted changes survive without overwriting unrelated records

#### Scenario: Invalid stored document
- **WHEN** the document contains malformed or unsupported data
- **THEN** access reports the problem and mutation does not overwrite the document

### Requirement: Evidence survives Bench removal
Proposals SHALL keep links to sources and supporting evidence independently of Bench lifetime. Child agents SHALL be able to leave separate discoverable notes for the parent to review and accept into the store. Cleanup SHALL preserve referenced, unresolved, or uniquely useful evidence and historical outcomes.

#### Scenario: Originating Bench closes
- **WHEN** a child contributes notes and its originating Bench is removed
- **THEN** the parent can still discover the proposal, targets, reasons, and evidence
- **AND** Bench cleanup does not remove saved proposals or their referenced context

#### Scenario: Incorporated contribution is cleaned up
- **WHEN** useful information has been saved and no references or unresolved evidence require the contribution file
- **THEN** explicit housekeeping can remove it without losing retained reasons or sources

### Requirement: Record status and explanations
The store SHALL distinguish `pending`, `completed`, and `discarded` proposals and retain earlier content and brief dated update notes. Tools SHALL allow the agent to record a supported decision without matching an execution revision or supplying a structured result file. Preparing a script SHALL NOT complete work. Unresolved outcomes SHALL remain visible on pending proposals.

#### Scenario: Script is prepared
- **WHEN** selected proposals are included in a generated script
- **THEN** they remain pending until follow-up establishes what happened

#### Scenario: User confirms completion
- **WHEN** the user clearly confirms they performed the proposed change
- **THEN** the agent can record completion and a note explaining the confirmation
- **AND** no script result, fingerprint match, or mandatory GitHub check is required

#### Scenario: Outcome is uncertain
- **WHEN** a script may have published but available evidence does not establish what happened
- **THEN** the proposal remains pending with an uncertainty note
- **AND** missing or failure output does not justify blindly repeating the write

### Requirement: Agent judges what remains
Agent guidance SHALL compare current proposals with scripts, ordinary output, user statements, saved context, and read-only GitHub checks where useful. It SHALL record what happened and preserve remaining work. Fingerprints SHALL be optional context, not proof or completion gates. The feature SHALL NOT require unique publication-revision IDs or a record of every execution attempt.

#### Scenario: Old script posts earlier text
- **WHEN** a returned script shows earlier comment text and its output reports that the comment was posted
- **THEN** the agent compares that action with the user's current goal and explains whether the proposal should stay pending, change, or be completed
- **AND** the decision does not require matching execution and proposal fingerprints

#### Scenario: Text changes back to its earlier wording
- **WHEN** a proposal changes and later returns to the same text, and evidence of an earlier action is supplied
- **THEN** the agent judges whether that action fulfills the current goal using the available context
- **AND** matching text alone neither proves completion nor requires an extra revision ID

#### Scenario: Evidence disagrees
- **WHEN** output, user statements, or current GitHub state appear to disagree
- **THEN** the agent uses context and further checks where useful to work out what happened
- **AND** it asks a focused question if the disagreement remains genuinely unclear

### Requirement: Accept conversational updates
Agent guidance SHALL infer affected proposals and remaining work from user statements and context. It SHALL ask when the target or scope is genuinely unclear, not require users to supply proposal IDs, revisions, or result files.

#### Scenario: User handled the comment
- **WHEN** the user says they posted the proposed issue comment and context makes the scope clear
- **THEN** the agent records user-confirmed completion of the comment
- **AND** distinct pending label changes remain pending

#### Scenario: Partial work within a proposal
- **WHEN** user confirmation covers only part of a proposal
- **THEN** the agent records what was handled and updates the proposal to keep the unhandled work pending
- **AND** earlier content and the reason for the update remain available

#### Scenario: Ambiguous update
- **WHEN** "I updated that issue already" could refer to several different targets or changes
- **THEN** the agent asks the focused question needed before marking unclear work complete

### Requirement: PR decisions remain separate
The feature SHALL leave PR decision storage, buckets, and analysis history unchanged. Proposals SHALL NOT be stored as decision observation text or require issue decisions. Agents SHALL be able to consult existing decisions without replacing them.

#### Scenario: Comment is completed
- **WHEN** the agent records a proposed PR comment as completed
- **THEN** that change does not implicitly alter the PR bucket or analysis record
- **AND** separately required PR analysis recording still uses the existing decision workflow

### Requirement: No implied approval or execution
Saving, viewing, selecting, or revising proposals SHALL NOT authorize publication. Pending-work resources SHALL NOT require approval markers, frozen execution bundles, execution dependencies, or an automatic executor/result importer. Generating a handoff SHALL require a user request separate from merely saving proposals.

#### Scenario: User keeps proposals
- **WHEN** the user decides several proposals are worth retaining
- **THEN** they remain saved without granting publication authority or generating a script automatically

#### Scenario: Package loads
- **WHEN** the package loads and exposes local pending-work tools
- **THEN** no GitHub-write executor or approval-granting tool is registered

### Requirement: Direct review-draft integration
Existing draft save/clear/list/load tool names and the viewer command SHALL operate directly on canonical pending-work proposals. Newly saved reviews SHALL preserve event, body, inline comments, commit attribution, and review validation. The feature SHALL NOT create per-PR draft JSON files, compatibility exports, or a synchronization/recovery layer for a second store.

#### Scenario: Shared review state
- **WHEN** a review is saved or updated through the review-draft or pending-work interface
- **THEN** listing, loading, and viewing that review reads the same canonical proposal
- **AND** no export, file repair, or synchronization step is required

#### Scenario: Unified kind-specific review validation
- **WHEN** review content is created or changed through either interface
- **THEN** the same kind-specific operation validates the GitHub head and every inline comment against a consistent diff and records the reviewed commit
- **AND** changing only status, notes, or private context remains local and does not require a remote-completion check

#### Scenario: Repository-specific selection
- **WHEN** reviews are saved for the same PR number in different repositories
- **THEN** explicit repository/PR selection distinguishes their canonical proposals
- **AND** accessing one does not replace or return the other

#### Scenario: Existing tool saves a review
- **WHEN** a caller saves a valid prospective review through the existing interface
- **THEN** the result exposes its proposal identity and pending-work path instead of a per-PR JSON output path
- **AND** inline comments and the reviewed commit are not lost

#### Scenario: Clear current review
- **WHEN** the existing clear tool clears a prospective review
- **THEN** that review no longer appears pending in either view
- **AND** other proposal kinds, historical content and notes, and analysis decisions remain intact

#### Scenario: Draft selection without file paths
- **WHEN** a caller loads or views a saved draft
- **THEN** it selects by repository/PR or proposal identity as appropriate to the interface
- **AND** draft-file path parameters and file-path viewer arguments are retired rather than backed by compatibility files

#### Scenario: Draft operations have no workflow side effects
- **WHEN** a caller accesses, saves, or clears a draft
- **THEN** analysis history is not replaced and no review, Bench, or script is launched or generated
- **AND** no findings alone is not treated as approval

### Requirement: No existing-data migration
The feature SHALL NOT import, convert, or migrate existing draft data, discover legacy drafts, or track migration source hashes. Legacy JSON SHALL NOT be used as canonical pending-work input. Adoption SHALL leave legacy artifacts and saved analysis decisions untouched.

#### Scenario: Adoption without existing-data migration
- **WHEN** an installation containing legacy JSON drafts adopts pending-work storage or accesses the draft tools
- **THEN** legacy-only files are not imported, converted, or treated as current pending reviews
- **AND** adoption does not move or delete legacy artifacts or alter saved analysis decisions
