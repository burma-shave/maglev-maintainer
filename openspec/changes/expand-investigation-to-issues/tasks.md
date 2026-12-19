# Tasks

## 1. Issue Analyst

- [ ] 1.1 Package a self-contained Issue Analyst using `gh` in the sandbox with a read-only token. Expose `package.issueAnalyst` in workspace context, document direct use and verify identity, fresh context and disabled skill inheritance.
- [ ] 1.2 Exercise open and closed issue fixtures, including reopening, wrong target kind, supplied-only evidence, missing pages and capture drift. Verify single-issue attribution, linked leads and follow-up basis recovery.

## 2. Unified Investigator

- [ ] 2.1 Rename the packaged coordinator and workspace identifier, migrate callers and document the breaking rename in README and commissioning guidance. Verify identity and workspace-context tests and check active references for stale names.
- [ ] 2.2 Give the Investigator compact autonomous discovery through existing tools and `gh` without skill dependencies. Document sandbox and read-only token assumptions. Verify mocked searches cover iterative refinement, unknown merge status, pagination, partial results and restricted scope.
- [ ] 2.3 Route open and closed issues to the Issue Analyst and open PRs to the unchanged PR Analyst. Test PR-only, issue-only and mixed inquiries, cycles, shared concurrency and blocked nesting. Verify closed and merged PRs remain unexamined leads without history retrieval or dispatch.
- [ ] 2.4 Adapt output recovery, follow-ups, synthesis and handoff for both kinds. Verify target and run matching, lost context, changed captures and partial coverage. Check that only actual PR analysis attempts require PR history and no issue records are created.

## 3. End-to-end verification

- [ ] 3.1 Verify isolated Pi loading and exercise a fixture investigation where a closed issue reveals an open PR and a merged lead. Confirm the existing PR Analyst retains its skills and snapshot access, the merged lead stays unexamined and a follow-up reuses attributed evidence.
- [ ] 3.2 Run `npm test`, per-file syntax checks, `git diff --check` and `openspec validate expand-investigation-to-issues --strict`; verify all pass and no real maintainer state was used.
