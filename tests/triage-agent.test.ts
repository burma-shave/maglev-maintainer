import assert from "node:assert/strict";
import { readFile, access } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);

// Resource contract tests; actual agent execution requires a configured Pi host/model.
test("package exposes the fresh-context read-only PR analyst", async () => {
	const manifest = JSON.parse(await readFile(new URL("package.json", root), "utf8"));
	assert.deepEqual(manifest.pi.subagents.agents, ["./agents"]);
	const file = new URL("agents/pr-analyst.md", root);
	const agent = await readFile(file, "utf8");
	assert.match(agent, /^name: pr-analyst$/m);
	assert.match(agent, /^package: maglev-maintainer$/m);
	assert.match(agent, /^defaultContext: fresh$/m);
	assert.match(agent, /^acceptanceRole: read-only$/m);
	assert.match(agent, /^inheritSkills: false$/m);
	const tools = agent.match(/^tools: (.+)$/m)![1].split(",").map((tool) => tool.trim());
	assert.deepEqual(tools, ["read", "maglev_workspace_context", "maglev_pr_snapshot_staleness", "maglev_pr_load_metadata", "maglev_pr_state_query"]);
	const provider = agent.match(/^subagentOnlyExtensions: (.+)$/m)![1];
	await access(new URL(provider, file));
	assert.ok(!/^skills:|^skillPath:/m.test(agent));
	assert.doesNotMatch(agent, /SKILL\.md|maglev-pr-(data|triage)|advertised absolute location|needsParentConfirmation/);
	assert.match(agent, /Do not look up skills or discover candidates/);
	assert.match(agent, /supplied evidence only.*verify repository, PR, capture and revision.*without querying snapshot or joined state/);
	assert.match(agent, /`maglev_workspace_context` first.*`maglev_pr_snapshot_staleness` fetchedAt.*commissioned snapshotFetchedAt/);
	assert.match(agent, /Block on missing or mismatched captures.*explicit offline permission and a caveat/);
	assert.match(agent, /known attribution and refresh needs to the caller.*never substitute a newer capture or seek live evidence/);
	assert.ok(agent.includes("Load only `maglev_pr_load_metadata({prs: [N]})`"));
	assert.ok(agent.includes("`maglev_pr_state_query({prs: [N]})` for requested history or local constraints"));
	assert.match(agent, /Verify repository, PR number, snapshot and requested revision on every response/);
});

test("triage delegates without bulk metadata and keeps persistence in the parent", async () => {
	const skill = await readFile(new URL("skills/maglev-pr-triage/SKILL.md", root), "utf8");
	for (const requirement of ["package.prAnalyst", "maglev-maintainer.pr-analyst", "each selected PR to one fresh-context analyst", "bucket, priority", "action and rationale", "basis", "snapshotFetchedAt", "headOid", "meaningfulUpdatedAt", "readiness", "confidence", "needsParentConfirmation", "Only the parent updates the queue", "changed fetch time alone does not supersede evidence"]) {
		assert.ok(skill.includes(requirement), requirement);
	}
	const assignment = skill.split("## Analyst assignment")[1].split("## Buckets")[0];
	assert.match(assignment, /bucket definitions, applicable prioritization rules, output requirements and any review-history checks directly in the assignment/);
	assert.doesNotMatch(assignment, /SKILL\.md|advertised absolute path|direct the analyst to/i);
	assert.ok(skill.includes('context: "fresh"'));
	assert.ok(skill.includes("at most three active analysts"));
	assert.ok(skill.includes("Do not load all selected PRs' metadata into the parent"));
	assert.ok(skill.includes("Persist accepted results sequentially"));
	assert.ok(skill.includes("Retain the original result and basis even if superseded"));
	assert.ok(skill.includes('decision.mode: "record-only"'));
	assert.ok(skill.includes("discussionUpdatedAt"));
	assert.ok(skill.includes("leave affected decisions unchanged"));
});
