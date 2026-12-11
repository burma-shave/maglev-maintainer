# Managed repository APIs

## Storage

`new Storage(root = resolveMaintainerRoot(), fs = nativeFilesystem)` uses the existing root configuration;
an explicit root supports isolated tests. `root`, `checkoutRoot` (`checkouts`),
`companionRepoRoot` (`companion-repos`), and `legacySourceRoot` (`runtimes/source`)
are read-only path properties. Construction and property access never create
anything, including when the configured root is absent. The facade also exposes
named state, Bench, runtime, evidence and artifact locations; see `design.md`.
Resource methods `maglevPath`, `bench(id).checkout`, `companion(canonicalName)`,
and `legacySource(version)` are the authority for repository destinations.
Standalone and companion adapters accept `{ storage }`, not independent child
roots. Workflow authorization and conditional updates are unchanged.

`await storage.ensureDirectory(parent)` explicitly provisions one of the three
managed repository parents, including missing ancestors. It preserves existing
directories and their contents and throws a path-qualified error for filesystem
failures or unusable paths. It rejects repository destinations: the checkout core,
not storage, owns staging and exclusive reservation of the final destination.
Callers must authorize creation before requesting provisioning. Plans and reuse
must not call it. Storage does not configure Git, trust, ownership, or permissions.

## Root-independent checkout core

`checkoutCore({ destination, url, apply?, clone?, prepare? }, dependencies?)`
accepts an explicit destination with an **existing parent**. It never provisions
parents and imports no configured Storage, workflow categories, Pi, or Maintainer
configuration. It uses root-free `storage-layout.ts` path mechanics and an
injectable `dependencies.fs` subset of `StorageFilesystem`; the native adapter
is the default. CheckoutManager passes its Storage filesystem through to core.
`CheckoutResult` exposes `path`, `url`, `outcome`, `ok`, `ready`, and `errors`:

- `missing`: a successful read-only plan, not ready.
- `existing`: verified checkout root and origin, ready, no update/config writes.
- `created`: fully prepared and published new checkout, ready.
- `refused`: filesystem, identity, execution, collision, or publication failure;
  not ready, with path-qualified errors.

`clone` has structured `backend` (`git`, default, or `gh`), `depth`, `branch`, and
`noCheckout` options. The adapters supply `--config core.sharedRepository=group`
to Git clone, forwarding flags after `--` for `gh repo clone`. This is not clone's
`--shared` alternates option. Invalid URLs/options fail before execution. Local
sharing is verified before `prepare(stagedPath)` runs. This optional async hook
performs new-clone-only preparation/validation and throws on failure; it is never
called on existing destinations. Identity is checked again after preparation.

`dependencies.execute(command, args)` injects execution/cancellation/logging;
its result contains `ok`, `stdout`, and `stderr`. The default uses argument arrays
and noninteractive Git. `moveEntry` is an injectable rename primitive for testing
publication failures, not an alternate clone implementation.

Creation uses a unique sibling staging directory, then exclusive `mkdir` to reserve
the target, preserving both empty and populated competitors. Publication copies
the staged root's mode (including setgid) to the invocation-owned reservation and
moves entries. Visibility is not atomic: `.checkout-incomplete` makes concurrent
inspection and later retries fail closed until publication completes. A failure
preserves the partial target and reports its path; manual inspection is required.
Only this invocation's staging is removed, never the target or its parents.
Clone/sharing/preparation failures therefore leave no destination behind. Existing
repositories, including dirty ones, are inspected without configuration changes,
fetch, switch, reset, repair, ownership changes, or trust bypasses.

## Shared access and Git trust

New clones receive repository-local `core.sharedRepository=group` before checkout
writes, and that setting is verified and persists for later Git operations.
Existing checkouts are never retroactively configured. This is not a complete
multi-user access setup: each execution user still needs appropriate group
membership, writable/traversable parent directories, and suitable working-tree
permissions, umask and/or ACLs. Provision the managed root and its shared group as
a deployment operation. The package does not recursively chmod/chown checkouts,
change group membership, or relax unrelated directories. During publication it
copies only the new staged root's mode to its own newly reserved destination.

Git ownership trust is independent. Git versions with ownership checks (introduced
in the 2.35.2 security releases) may reject another user's repository as a
"dubious ownership" error even when filesystem access and sharing are correct.
Configure trust explicitly **for each execution user**, in that user's protected
Git configuration. No package operation writes global configuration or injects
`safe.directory` overrides. A privileged user's home/config is not the sandboxed
user's home/config.

For example, an operator may manually trust one inspected checkout (replace the
path with the configured location):

```sh
git config --global --add safe.directory '/var/lib/maglev-maintainer/checkouts/maglev'
```

On Git versions whose `git help config` documents directory-scoped trailing
`/*` support, operators may instead scope trust to the actual managed repository
parents (use the configured root, quote each value):

```sh
git config --global --add safe.directory '/var/lib/maglev-maintainer/checkouts/*'
git config --global --add safe.directory '/var/lib/maglev-maintainer/companion-repos/*'
git config --global --add safe.directory '/var/lib/maglev-maintainer/runtimes/source/*'
```

Older versions may require enumerating exact checkout paths; consult the installed
Git documentation rather than assuming wildcard support. Do not use universal
`safe.directory=*` as a default. These are human setup examples, not commands run
by checkout resolution. Trust only directories controlled by trusted operators.
Report trust/configuration errors and fix deployment access explicitly; never
retry with a trust bypass or silently change existing repository configuration.

Tests: `tests/checkout-core.test.ts` uses local Git fixtures and injected failures,
including missing parents, both adapters, staged sharing, collisions, and partial
publication. `tests/storage.test.ts` covers path agreement and provisioning.

## Validation and limits

Implementation validation on 2026-12-11: `npm test` passed 242 tests; explicit
per-file `node --check` across extensions, test fixtures, and tests passed;
`git diff --check` passed. These are syntax checks, not TypeScript typechecking.
Creation tests use temporary roots, local Git fixtures, or injected execution.
GitHub CLI flag forwarding is checked without GitHub network access; Docker
build/start/stop and destructive lifecycle operations are not exercised.
Cross-user ownership, group membership, ACLs, and real ownership-trust rejection
are deployment prerequisites, not certified by injected trust-error tests.
An earlier Bench context-test attempt used outdated mocks and may have provisioned
managed parent directories; staging was cleaned and no checkout was published.
Those mocks now inject a manager; final tests use isolated creation paths and do
not mutate real canonical maintainer state. No uncertain directories were deleted.

Isolated Pi loading is exercised by `tests/managed-repository-tools.test.ts`, using
the installed loader and actual tool-argument validator. It confirms the registered
checkout schema accepts only `apply`/`ref`, rejects removed/alternative destination
arguments, and leaves an absent managed root absent after context and checkout
planning. `openspec validate managed-repository-creation --strict` passes.

### Capability scenario coverage

Paths below are under `tests/` unless otherwise specified. Local-Git tests validate
filesystem/configuration effects; execution stubs validate workflow boundaries.

| Managed-repositories scenario | Evidence |
| --- | --- |
| Resolve checkout locations | `storage.test.ts`, `checkout-manager.test.ts`, `managed-repositories.test.ts` |
| Workspace override is present | `maglev-checkout.test.ts`, `companion-repos.test.ts`, `managed-repository-tools.test.ts` |
| Companion alias | `checkout-manager.test.ts`, `companion-repos.test.ts` |
| Destination override is supplied | `maglev-checkout.test.ts`, actual Pi schema validation in `managed-repository-tools.test.ts` |
| Standard checkout is available | existing/ref/dirty cases in `maglev-checkout.test.ts` |
| Storage is not yet provisioned | `storage.test.ts`, isolated Pi context in `managed-repository-tools.test.ts` |
| Plan a missing standalone checkout | `maglev-checkout.test.ts`, `managed-repository-tools.test.ts` |
| Create under missing managed directories | provisioning cases in `storage.test.ts`, `checkout-manager.test.ts`, all-category local creation in `managed-repositories.test.ts` |
| Parent directory cannot be created | file/ancestor filesystem failures in `storage.test.ts`, injected storage denial in `checkout-manager.test.ts`, missing-parent refusal in `checkout-core.test.ts` |
| Companion resolver requests a missing repository | caller authorization in `companion-repos.test.ts`; standalone/Bench/runtime apply guards in their respective suites |
| Dirty checkout already exists | `checkout-core.test.ts`, `maglev-checkout.test.ts`, `companion-repos.test.ts` |
| Destination is not the expected checkout | file/empty/wrong-origin/nested refusal in `checkout-core.test.ts` |
| Create any supported checkout category | local Git config checks for all four paths in `managed-repositories.test.ts`; workflow cases in `general-bench.test.ts`, `api-runtime.test.ts`, `companion-repos.test.ts`, `maglev-checkout.test.ts` |
| Sharing setup fails | injected sharing read failure in `checkout-core.test.ts`; not-ready results stop workflow setup in Bench/companion/runtime suites |
| Existing repository lacks sharing configuration | unchanged local config in existing dirty fixture in `checkout-core.test.ts` |
| Standalone explicit ref | branch/tag/full-ref/SHA detached-HEAD cases in `maglev-checkout.test.ts` |
| Existing standalone checkout has a different ref | mismatch refusal and no-update assertions in `maglev-checkout.test.ts` |
| Pinned legacy source creation | shallow pinned tag and reuse checks in `api-runtime.test.ts` |
| Companion workflow continues after resolution | clean/dirty/custom/detached reference branches and editable-wiki freshness in `companion-repos.test.ts` |
| Bench creation continues into setup | `bench.test.ts`, `bench-context.test.ts`, real-Git branch creation/recovery in `general-bench.test.ts` |
| Another invocation creates the destination | empty/populated collision injection in `checkout-core.test.ts`, standalone collision in `maglev-checkout.test.ts` |
| Clone or ref preparation fails | stage cleanup and unrelated-stage preservation in `checkout-core.test.ts`; missing ref fetch in `maglev-checkout.test.ts` |
| Publication partially fails | injected entry-move failure, retained marker/target, and refused retry in `checkout-core.test.ts`; Bench recovery refusal in `managed-repositories.test.ts` |
| Users need access to shared repositories | shared-access guidance above; documentation validation in `documentation.test.ts`; deployment prerequisites not exercised across real users |
| Git rejects repository ownership | injected trust/configuration rejection with unchanged existing config/mode/owner and no trust bypass in `checkout-core.test.ts`; real multi-user trust remains a deployment validation limit |

Proposal, design, and implementation agree on conventional paths, caller-owned
authorization/updates, both clone backends, early local sharing, staged preparation,
exclusive publication, retained partial targets, and the removed placement overrides.
No state migration, automatic trust changes, or workflow update policy was added.
