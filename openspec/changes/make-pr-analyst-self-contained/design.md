# Design

## Context

The PR Analyst has focused read tools but inherits skills and explicitly loads guidance covering refresh and shell discovery. The triage assignment also permits passing a skill path instead of criteria. Removing just the skill file would break both delegation guidance and the fallback suggested by truncated tool responses.

## Goals / Non-Goals

**Goals:** Make the same analyst usable without skills from direct, investigation and triage callers. Keep compact enumeration available when missing/stale decisions are not the entire requested selection.

**Non-goals:** No new enumeration API, live reader, Investigator changes, altered queue policy, extra analyst permissions or changes to response budgets and decision storage.

## Decisions

1. **Make the analyst prompt sufficient.** Disable skill inheritance and remove the skill lookup. Retain workspace discovery, capture checks, one-number metadata reads and focused joined-state reads for requested history or local constraints. Preserve supplied-only assignments and explicitly caveated offline use. Return blockers through the caller to the maintainer session. Copying the whole skill would reintroduce conflicting refresh and discovery duties.
2. **Pass policy as assignment data.** Triage sends relevant bucket definitions, prioritization rules, output expectations and any review-history checks, never skill paths. Keep the existing bounded direct fanout, follow-ups, parent acceptance and serialized records. Embedding triage policy in the analyst would couple factual investigations to queue decisions.
3. **Keep discovery proportional to the request.** Default to needs-inference and compact decisions. For exhaustive selection, put a tested, fixed jq example in triage that extracts repository, capture time and all captured numbers from the workspace-provided snapshot. Keep untrusted strings out of shell programs. If jq is unavailable, report the gap, never dump histories. A new tool would avoid snapshot layout knowledge but is unnecessary for this narrow use. Topic searches remain with the Investigator.
4. **Preserve tool behavior.** Update registration hints and bulk recovery text, not selection or limits. Explain how to identify incomplete results and recover with compact discovery or focused reads against the same capture. Do not direct specialists to load a replacement skill.

## Risks / Trade-offs

- Inline criteria increase assignment size. Mitigate by sending only applicable criteria, not orchestration or PR histories.
- Guidance may drift from snapshot structure. Exercise the triage example against isolated fixtures, including already-triaged PRs, and retain bulk-to-focused recovery tests.
- Resource tests currently require inheritance and skill discovery. Replace those assertions with checks for isolation, direct criteria and the absence of stale guidance.

## Migration Plan

Ship prompt, skill removal, caller guidance and tests together. Update explicit skill references and reload Pi resources before new assignments. Leave archived changes untouched. Roll back the resource and guidance changes together and reload; no state conversion is needed.
