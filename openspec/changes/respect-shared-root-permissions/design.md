# Design

## Context

See `proposal.md` for motivation. This is a cross-cutting storage change, so a design is required.

Observed implementation:

- `Storage` centralizes paths and exposes an injectable filesystem; directory provisioning normally uses recursive mkdir with ordinary inherited permissions.
- Pending-work atomic writes explicitly create sibling replacements with `0600`; rename publishes that restrictive inode. General `atomicWriteJson` instead uses normal file creation defaults.
- Pending contribution directories/notes use `0700`/`0600`, Bench context uses `0600`, and mutation locks/owner metadata use `0700`/`0600`.
- Checkout staging uses `mkdtemp`, then clones into a child with local Git group sharing. Publication reserves a destination and copies the staged checkout root's mode before moving entries. Renames preserve source ownership, mode and ACLs, not destination inheritance.
- Workspace guidance, skills, README and AGENTS prescribe fixed `0755` handoff scripts. The handoff fixture uses a global `umask 077`, insists the output parent belongs to the execution UID, rejects group-writable parents and chmods output to `0640`. Those assumptions conflict with a trusted shared group.
- Tests explicitly assert private Bench context and pending replacement modes and fixed script conventions. Existing checkout tests verify Git sharing and staged root modes, but do not certify two-user access.

## Goals / Non-Goals

**Goals:** use the existing storage/filesystem boundary to make shared content group-cooperative; preserve existing persistence, collision and publication semantics; support setgid plus umask without ACL tooling.

**Non-Goals:** no identity registry, named-group setting, credential handling, account isolation, execution authorization service, recursive repair, global Git trust changes or data-format migration. This does not make tmux sockets, user-owned processes or Docker daemon resources transferable between accounts; those remain external execution-context concerns.

## Decisions

### 1. Let Unix supply group identity and policy

Use ordinary creation modes for shared regular files (`0666`) and directories (`0777`), filtered by the operator's umask and inherited ACL policy. Setgid ancestors supply the group and propagate directory setgid. Do not change the process-wide umask, derive a hard-coded group or force `chown`.

This yields typical files/directories of `0664`/`2775` with `0002`, or `0660`/`2770` with `0007`, beneath appropriately provisioned parents. A restrictive `0077` remains restrictive: the package cooperates with deployment rather than overriding it.

ACLs are optional. Requesting ordinary shared modes allows inherited ACL entries to remain effective; unconditional chmod can suppress them. Do not implement an ACL-management layer or attempt to reconstruct arbitrary ACLs from mode bits.

Alternative rejected: mandatory default ACLs. They add a deployment dependency and do not cure application-created `0600` files by themselves. A configured group plus recursive chmod/chown would duplicate Unix provisioning and alter existing work.

### 2. Apply the policy to shared writers, not every scratch file

Align existing shared write sites through a small documented creation convention at the storage/filesystem boundary; use existing normal defaults where sufficient rather than wrapping every filesystem call. Remove owner-only modes from pending state replacements, contributions, Bench context and shared lock metadata. Audit remaining state, Bench, runtime and artifact writers, including subprocess-created retained logs.

Lock directories remain exclusive acquisitions and retain token/inode checks, timeout behavior and no age-based stealing. Group-readable owner metadata helps operators inspect locks; permissions are not the concurrency mechanism.

Keep invocation-local scratch containers private where no other context consumes them, including temporary handoff request payloads. These are not retained workflow artifacts. Creation remains exclusive where it is exclusive today.

Alternative rejected: retaining private modes for shared context or locks as an isolation feature. The accounts are trusted execution contexts of the same operator; that isolation is neither wanted nor effective in a mutually writable parent.

### 3. Publish correctly created inodes rather than repair destinations

Continue creating atomic replacement files as exclusive siblings of their destination. Request shared file modes at creation; never rely on the old destination's permissions surviving rename. Keep validation, stale-edit checks, locking, cancellation and cleanup behavior unchanged. An ordinary authorized replacement is not a bulk repair mechanism.

For checkouts, review the existing staging/publication choices and change them only if a package-imposed restriction or permission-clobbering operation is found; otherwise leave the checkout code unchanged. Keep staging on the destination filesystem beneath the same managed parent. Ensure the staged checkout tree is created under the inherited group/setgid/default-ACL policy even if its outer scratch container remains private. A private container must not impose private modes on the actual published checkout. Any mode adjustment required for an invocation-owned temporary container must be narrowly scoped, retain inherited setgid/access policy, and avoid copying arbitrary ACL masks from unrelated locations.

Retain the destination reservation and collision guard. Do not copy a staged mode onto the final root if that would narrow or discard its inherited access; review and test only the package's own publication decisions. Existing repositories remain untouched on reuse, and Git's existing local sharing configuration remains responsible for Git internals, some of which are deliberately not ordinary editable files.

Alternative rejected: clone privately anywhere and recursively repair after publication. Renames do not inherit the destination's ACLs, and readiness would have an avoidable inaccessible interval plus a broad repair path.

### 4. Align executable artifacts and handoff output with the same policy

Replace fixed `0755` prescriptions in workspace conventions, AGENTS, skills and documentation with executable shared-file creation requesting `0777` subject to deployment policy (typically `0775` or `0770`). For an existing newly generated file, add execution without stripping inherited group write or ACL access; do not chmod unrelated existing artifacts or require world access.

The handoff fixture and guidance must accept trusted group-writable output directories instead of requiring the current execution UID to own an owner-only directory. Retain explicit absolute paths, destination validation, no symlink traversal assumptions, exclusive output creation, no overwrite, failure reporting and nonsensitive output. Do not add a configured trusted-group list: the operator supplies the directory and group policy. Continue rejecting inappropriate world-writable locations rather than treating group-write as equivalent to world-write.

Retained output uses normal shared creation; a restrictive scratch umask must be scoped to temporary work rather than leaking into output creation. Human inspection/execution and publication authorization remain unchanged.

### 5. Test package decisions, not Unix mechanisms

Treat setgid, umask, inherited ACLs and ordinary Unix group access as operating-system contracts, not functionality for this package to certify. Do not add an OS-inheritance test matrix, ACL fixtures, account-switching tests or a two-account validation procedure.

Update existing assertions that require owner-only creation or fixed `0755` conventions. Add focused regression assertions only where package logic could reintroduce restrictive creation modes, clobber inherited permissions during publication, or reject a shared group-writable output directory. Prefer the existing injected filesystem and handoff fixtures; do not duplicate coverage across every adapter merely to reconfirm OS behavior.

Retain existing no-overwrite, interrupted-write, locking, collision and cleanup tests. Run the normal suite and repository checks. No live managed-root changes, account provisioning or real publication are needed.

## Risks / Trade-offs

- Restrictive or inconsistent deployment settings -> explain the setgid/umask prerequisite; do not promise root-only permission inheritance without a cooperative umask or default ACL.
- More shared write access than previous private modes -> intentional for trusted group members; credentials and login context remain outside the managed root.
- Git and filesystem sharing are different -> retain existing Git-sharing coverage and scoped per-user Git trust documentation, and preserve Git-managed read-only object semantics.
- Renamed inodes keep their existing access metadata -> review the package's staging/publication choices and avoid blanket chmod after creation; rely on Unix for inheritance semantics.
- Permission changes could accidentally weaken concurrency/failure handling -> retain existing protocol invariants and targeted fault-injection coverage.
- Existing installations contain owner-only descendants -> provide explicit operator adjustment guidance, never silent startup repair.

## Migration Plan

1. Ship code, guidance and tests together; canonical JSON schemas and configured root remain unchanged.
2. Document provisioning the root's group/setgid and selecting `0002` or `0007` for both execution contexts. Default ACLs are an optional alternative for coordinating inheritance, not a prerequisite.
3. Explain that existing directories/files need a separately reviewed operator adjustment, with directory and executable distinctions; do not supply an automatic recursive repair in normal workflows.
4. Run the normal package checks and focused regressions for changed creation/publication decisions. No two-account validation fixture or OS permission certification is required.
5. Rollback is a package-version rollback, not a data migration. Warn that older writers can recreate private replacement files; do not claim that a one-time chmod permanently compensates for old behavior.
