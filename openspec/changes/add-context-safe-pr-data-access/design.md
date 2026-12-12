# Design

## Context

See proposal.md for the incident. `extensions/index.ts` serializes joined state and appends a warning outside JSON. `extensions/triage-tool-results.ts` serializes full metadata. Both expose the payload in details. Selection and ordering differ between `extensions/state-query.ts` and `extensions/triage.ts`; neither needs to change to bound presentation.

## Goals / Non-Goals

**Goals:** Keep retrieval mechanics in one package skill and enforce the same output budget at both tool boundaries, independent of agent behavior.

**Non-Goals:** No new query service, sandbox, snapshot fields, pagination API, change to triage decisions, delegation policy or personal skills. No limit on explicitly focused records or guarantee about total session consumption.

## Decisions

1. **Project locally, inspect individually.** Rather than add a listing tool or fixed views, teach discovery using the workspace-provided snapshot path, staleness checks and existing refresh rules. Use quoted paths, fixed jq filters with data arguments, compact projections and counts before potentially large output. Show number-only and number/title examples, source identity and focused follow-up. Never execute snapshot content. If jq is absent, report the blocker rather than dump JSON. Package skills reference this guidance; policy callers define relevance, not storage mechanics.
2. **Classify by request, not output size.** Only effective `numbers` with one supplied number bypasses the guard. Resolve omitted selection consistently with existing tools. Broad selections stay bounded even with one match or `limit: 1`. This prevents accidental bypass while keeping focused responses intact.
3. **Share a pure response formatter.** Keep domain selection and joins unchanged. Adapt `rows` and `pullRequests` to a shared budget check. Preserve existing missing-number semantics and snapshot provenance. Use `totalSelected`, `returned`, `truncated` and explicit causes for caller and output limits. Carry forward state query's pre-limit count; metadata counts matched records. Put bulk warnings and recovery guidance inside JSON. Return the same bounded object in details, not the original result.
4. **Budget the final serialization.** A row cap cannot bound large discussions, and raw text clipping breaks JSON. Check the complete candidate envelope against both limits, including UTF-8, formatting and notices. If necessary, use a truncation envelope and find the longest fitting prefix, rechecking the final serialization. If auxiliary data alone is excessive, replace it with labeled counts or omission markers and retain minimal source identity, counts and guidance. Never skip an oversized first record to show later ones.

## Risks / Trade-offs

- Direct shell access is instructional, not enforced → restrict permission to read-only snapshot projections and warn against unbounded output.
- Snapshot coverage varies → distinguish captured PRs from all live PRs; descriptions and inline threads are not currently collected. Retain evaluated snapshot identity across delegated work.
- Focused requests can still be large → document this exception and recommend projections when full evidence is unnecessary.
- Bulk callers may assume completeness → document the new flags and recovery path before adoption.

## Migration Plan

Ship both formatters, skill and guidance together. Verify tool discovery and bounded responses with isolated fixtures. Callers needing exhaustive coverage should enumerate identities and request details individually. Rollback requires only reverting package changes; no persisted state changes. Reverting restores the original bulk-output risk.
