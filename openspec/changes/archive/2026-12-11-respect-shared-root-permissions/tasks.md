# Tasks

## 1. Shared creation and persistence

- [x] 1.1 Establish the shared-file/directory creation convention at the existing storage/filesystem boundary without group configuration or process-wide umask changes; verify by reviewing requested creation modes and permission-changing calls, relying on Unix for inheritance behavior.
- [x] 1.2 Update pending-work sibling replacements; adjust existing owner-only mode assertions in `tests/pending-work-store.test.ts` to check cooperative creation while retaining interrupted-write, cancellation, stale-edit and rename-failure preservation/cleanup coverage.
- [x] 1.3 Update pending contribution directories/notes and Bench startup context creation; adjust restrictive-mode assertions where present and retain existing exact-content and no-overwrite tests in the context test suites.
- [x] 1.4 Update shared mutation lock directories and owner metadata; verify requested creation modes with a focused assertion if needed and retain existing competing-writer, timeout, cancellation, token/inode ownership and no-age-stealing coverage.
- [x] 1.5 Review remaining snapshot, decision, Bench definition, runtime configuration/log and retained artifact writers for conflicting creation or chmod choices; align any conflicts, run affected existing tests and document the shared-versus-private-scratch rule. Do not add tests solely to confirm OS permissions.

## 2. Repository staging and publication

- [x] 2.1 Review invocation-owned checkout staging/publication for package-imposed restrictions or permission-clobbering mode copies and correct them where needed; cover changed package decisions in existing checkout-core tests, without adding setgid, umask or ACL test matrices.
- [x] 2.2 Run existing standalone, Bench, companion and legacy-source creation tests, retaining Git-sharing, reuse preservation, collision, preparation-failure and partial-publication coverage; avoid duplicating OS-sharing assertions across adapters.
- [x] 2.3 Update `docs/managed-repositories.md` to distinguish inherited filesystem access, Git metadata sharing and per-user ownership trust; verify examples use operator-supplied groups, do not require ACLs and do not prescribe automatic global trust or existing-repository repair.

## 3. Handoff artifacts and execution feedback

- [x] 3.1 Replace fixed `0755` script/directory prescriptions in workspace conventions, relevant artifact/handoff skills, README and AGENTS with cooperative executable creation guidance; update existing convention/documentation assertions and review that prescribed commands do not strip inherited group access.
- [x] 3.2 Update `testdata/handoff-example.sh` and handoff guidance to accept operator-agreed shared group-writable output parents without requiring ownership by the execution UID; scope restrictive umasks to scratch data and create retained output cooperatively. Verify with stubbed `gh` tests that group-write is accepted while symlink, existing-output, inappropriate world-write and recording-failure checks remain effective.
- [x] 3.3 Align handoff example documentation with the shared-output convention; run existing tests for private temporary payload cleanup, HOME/cwd independence, literal text and stubbed writes, without adding cross-user or OS-inheritance tests.

## 4. Operator contract and normal checks

- [x] 4.1 Document setgid plus `0002`/`0007` provisioning, optional default ACLs, the absence of a package group setting, external credentials/login context and one-time operator adjustment of existing descendants; verify documentation distinguishes group inheritance from access inheritance and does not claim transferable tmux/process ownership or automatic repair. No account-switching fixture or OS validation procedure is required.
- [x] 4.2 Run `npm test`, explicit per-file `node --check` for `extensions/*.ts`, `testdata/*.ts` and `tests/*.test.ts`, `git diff --check` and strict OpenSpec validation; record outcomes without touching the live managed root or publishing to GitHub.

## Validation outcomes

- `npm test`: 259 tests passed; no failures or skips. Includes isolated Pi loading and stubbed handoff execution.
- Explicit per-file `node --check`: all 98 extension, fixture and test files passed (syntax validation, not TypeScript typechecking).
- `git diff --check`: passed.
- `openspec validate respect-shared-root-permissions --strict`: passed.
- No live managed-root mutation, account provisioning, real GitHub publication or Docker lifecycle execution performed. Unix setgid/umask/ACL inheritance remains an OS contract, not an added cross-user certification suite.
