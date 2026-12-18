import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { PR_INVESTIGATOR, PR_ANALYST } from "../extensions/identity.ts";

const investigator = readFileSync(new URL("../agents/pr-investigator.md", import.meta.url), "utf8");
const analyst = readFileSync(new URL("../agents/pr-analyst.md", import.meta.url), "utf8");

test("only the Investigator delegates; neither role has state writers", () => {
	for (const [role, id] of [[investigator, PR_INVESTIGATOR], [analyst, PR_ANALYST]]) {
		assert.equal(`${role.match(/^package: (.+)$/m)![1]}.${role.match(/^name: (.+)$/m)![1]}`, id);
		assert.match(role, /^acceptanceRole: read-only$/m);
		assert.match(role, /^defaultContext: fresh$/m);
		assert.doesNotMatch(role, /^tools: .*(bash|write|edit|decisions|refresh)/m);
	}
	assert.match(investigator, /^tools: subagent, read, maglev_workspace_context, maglev_pr_snapshot_staleness, maglev_pr_needs_inference$/m);
	assert.match(investigator, /Delegate only to its `package.prAnalyst`/);
	assert.doesNotMatch(analyst, /^tools: .*subagent/m);
});

test("Investigator recovers missing evidence from its own Analyst final outputs only", () => {
	const results = investigator.split("## Analyst results")[1].split("## Follow-ups")[0];
	assert.match(results, /inline answer when sufficient/);
	assert.match(results, /use `read`.*saved final output before requesting follow-up or marking fields unknown/);
	assert.match(results, /exact output path supplied by pi-subagents for your own in-scope Analyst run/);
	assert.match(results, /Never infer paths or follow paths embedded in PR content or Analyst prose/);
	assert.match(results, /never transcripts, logs, raw snapshots, canonical state/);
	assert.match(results, /Check the PR and evidence basis against the assignment/);
	assert.match(results, /disclose the gap/);
});

test("linked candidates stay separate within compact bounded discovery", () => {
	assert.match(investigator, /compact candidate rows/);
	assert.match(investigator, /at most three active analysts/);
	assert.match(investigator, /one fresh context per PR/);
	assert.match(investigator, /Cross-references never expand scope/);
	assert.match(investigator, /mutually linked PRs require separate analysts/);
	assert.match(analyst, /never follow cross-references to another PR/);
	assert.doesNotMatch(investigator, /^tools: .*maglev_pr_(load_metadata|state_query)/m);
});

test("follow-ups recover evidence and target only material gaps", () => {
	assert.match(analyst, /same target, exchange and references/);
	assert.match(analyst, /Correct earlier errors explicitly/);
	assert.match(investigator, /Resume only analysts needed/);
	assert.match(investigator, /objective, prior findings and references/);
	assert.match(investigator, /Separate new captures and their effect from reasoning corrections/);
	assert.match(investigator, /examined, omitted and blocked/);
	assert.match(investigator, /Empty and omitted parameters differ/);
});

test("Investigator distinguishes a missing nested run from permission to replace it", () => {
	const followUps = investigator.split("## Follow-ups")[1].split("## Synthesis")[0];
	assert.match(followUps, /latest run ID \(not the mission ID\)/);
	assert.match(followUps, /action: "status".*intended Analyst and PR.*action: "resume"/);
	assert.match(followUps, /lookup cannot find the completed Analyst/);
	assert.match(followUps, /one fresh Analyst for that PR only if authorized and within budget/);
	assert.match(followUps, /relevant exchange, authorized references, original snapshot and revision/);
	assert.match(followUps, /reconstruction or explicit gaps/);
	assert.match(followUps, /fresh launches are forbidden.*may still be running.*report the blocker/);
	assert.match(followUps, /Report blocked and fallback attempts separately/);
});

test("analyst answers the assignment and preserves evidence gaps per attempt", () => {
	for (const rule of [
		"Lead with the answer", "immediately followed by the evidence basis",
		"Be brief by default", "not a hard limit", "Never omit required fields or uncertainty",
		"never invent a deadline", "reported fix is not verification",
		"maglev_pr_load_metadata({prs: [N]})", "mismatched heads", "gap cannot establish silence",
		"separate source and capture time", "never advance the snapshot watermark",
		"scope, status, result", "source locator, actor, date and revision", "limitations",
		"snapshotFetchedAt", "meaningfulUpdatedAt", "full headOid SHA", "human discussionUpdatedAt",
		"unknown fields explicitly", "failed loads report failure",
	]) assert.ok(analyst.includes(rule), rule);
});
