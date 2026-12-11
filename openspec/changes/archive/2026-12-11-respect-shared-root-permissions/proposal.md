# Proposal

## Why

Maglev Maintainer is intended to let one individual use separate Unix execution contexts with a shared managed root, while privileged tokens and login context remain outside the package. Explicit owner-only files and directories currently break that collaboration even when the operator has provisioned a shared group correctly.

## What Changes

- Establish group-cooperative creation throughout the managed root: state, atomic replacements, locks and owner metadata, evidence, Bench context, artifacts and published repositories.
- Support ordinary setgid directories and cooperative umasks as the baseline; default ACLs remain optional. Do not require a configured group name or account identity.
- Preserve inherited access when publishing staged repositories and replacing state files, rather than assuming the destination's old permissions survive a rename.
- Align handoff guidance and examples with group-writable executable artifacts and shared nonsensitive output, replacing fixed owner-writable-only script conventions.
- Document operator provisioning and existing-data adjustment separately from normal package operations. Preserve read-only discovery, no-overwrite guarantees, locking and explicit publication authorization.

## Capabilities

### New Capabilities

- `shared-managed-storage`: Cooperative filesystem access for managed content across execution users sharing an operator-provisioned group, without package-managed identities or security separation.

### Modified Capabilities

- `managed-repositories`: Clarify that new checkout creation preserves inherited filesystem sharing independently of Git sharing and per-user ownership trust; existing repositories remain untouched by reuse.
- `github-action-handoff`: Require generated managed scripts and captured nonsensitive output to cooperate with shared-root permissions without depending on ACLs or a named group.

## Impact

- Storage creation paths in `extensions/storage.ts`, `utils.ts`, `pending-work-store.ts`, `pending-work-context.ts`, `bench-context.ts`, `decision-lock.ts` and staged publication in `checkout-core.ts`; audit remaining managed-root writers and subprocess outputs.
- Workspace conventions, handoff/artifact skills, `AGENTS.md`, README, filesystem/Git documentation and handoff examples.
- Update tests that currently assert private context or pending-work modes and fixed `0755` script conventions, with focused regressions for package permission choices. Rely on Unix inheritance semantics rather than adding OS-permission or cross-user validation suites.
- No new group configuration, credential handling, ACL dependency, global umask changes, automatic recursive permission repair, publication executor, or changes to canonical data schemas. Existing installations may need an operator-performed one-time permissions adjustment.
