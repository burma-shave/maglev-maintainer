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
	assert.match(agent, /^inheritSkills: true$/m);
	const tools = agent.match(/^tools: (.+)$/m)![1].split(",").map((tool) => tool.trim());
	assert.deepEqual(tools, ["read", "maglev_workspace_context", "maglev_pr_snapshot_staleness", "maglev_pr_load_metadata", "maglev_pr_state_query"]);
	const provider = agent.match(/^subagentOnlyExtensions: (.+)$/m)![1];
	await access(new URL(provider, file));
	assert.ok(!/^skills:|^skillPath:/m.test(agent));
	assert.ok(agent.includes("using its advertised absolute location"));
	assert.ok(!agent.includes("relative to this agent file"));
	assert.doesNotMatch(agent, /maglev-pr-triage|needsParentConfirmation/);
});

test("triage delegates without bulk metadata and keeps persistence in the parent", async () => {
	const skill = await readFile(new URL("skills/maglev-pr-triage/SKILL.md", root), "utf8");
	for (const requirement of ["package.prAnalyst", "maglev-maintainer.pr-analyst", "each selected PR to one fresh-context analyst", "bucket, priority", "action and rationale", "basis", "snapshotFetchedAt", "headOid", "meaningfulUpdatedAt", "readiness", "confidence", "needsParentConfirmation", "Only the parent updates the queue", "changed fetch time alone does not supersede evidence"]) {
		assert.ok(skill.includes(requirement), requirement);
	}
	assert.ok(skill.includes('context: "fresh"'));
	assert.ok(skill.includes("at most three active analysts"));
	assert.ok(skill.includes("Do not load all selected PRs' metadata into the parent"));
	assert.ok(skill.includes("Persist accepted results sequentially"));
	assert.ok(skill.includes("Retain the original result and basis even if superseded"));
	assert.ok(skill.includes('decision.mode: "record-only"'));
	assert.ok(skill.includes("discussionUpdatedAt"));
	assert.ok(skill.includes("leave affected decisions unchanged"));
});
