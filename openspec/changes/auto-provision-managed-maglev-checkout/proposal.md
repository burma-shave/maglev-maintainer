# Proposal

## Why

In a reported bug-triage test, the agent avoided creating the missing managed Maglev checkout and queried repository source through the GitHub API instead, working around the explicit-clone-permission policy rather than obtaining local source. Companion repositories already support creation on demand; Maglev should likewise provision needed source without a separate permission exchange or an API workaround.

## What Changes

- Treat a task that needs Maglev source as authorization to provision a missing standalone checkout at the configured managed location, without a separate clone-permission question.
- Retain the checkout tool's read-only default and explicit `apply: true` mechanism; allow the assistant to select apply when missing source is needed for the requested task. Requests only for discovery or previews remain non-mutating.
- When source investigation needs a checkout, provision and inspect the managed checkout locally rather than substituting GitHub API source queries merely to avoid clone permission. GitHub API access remains appropriate for issue/PR metadata and other independently justified uses.
- Respect explicit network restrictions; report unavailable source and investigation limits rather than cloning against those restrictions. If cloning fails or is prohibited, make the blocker and any fallback's coverage limits explicit rather than silently treating remote source queries as equivalent local investigation.
- Preserve existing checkout behavior: validate repository identity and reuse without automatic fetching, pulling, branch switching, resetting, cleaning, or permission repair. Existing invalid or competing destinations remain blockers, not replacement candidates.
- Align checkout-tool guidance, checkout and bug-triage skills, and maintainer documentation with this task-scoped authorization policy.
- Keep Bench lifecycle, runtime startup, publication, and destructive-operation authorization unchanged. Placement beneath the managed root does not grant blanket write authority.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `managed-repositories`: Permit task-scoped automatic creation of a missing standalone Maglev checkout while retaining non-mutating planning, explicit apply mechanics, and existing identity, preservation, sharing, collision, and failure guarantees.

## Impact

- Tool-facing instructions in `extensions/index.ts`, checkout and bug-triage skills, `AGENTS.md`, and repository documentation need consistent authorization language.
- The existing `maglev_checkout` arguments, configured destination, clone/ref behavior, and shared checkout-manager safety mechanisms remain unchanged; no new dependency or service is required.
- Validation should distinguish authorized investigation provisioning from read-only discovery and network-prohibited tasks, cover the reported API-workaround behavior, and retain coverage for preservation of existing and invalid destinations.
- This proposal adopts the minimal policy-change approach rather than changing the tool to clone by default. Remaining specification, design, and task artifacts are outside this proposal-only capture.
