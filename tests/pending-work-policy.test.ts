import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const skill = await readFile(new URL("../skills/maglev-pending-work/SKILL.md", import.meta.url), "utf8");
const scenarios = [
	["Bulk issue triage", /activity note/, /without generating a script or completing/],
	["PR comments and follow-up issues", /separate PR comment/, /Selecting one does not select all/],
	["Single-issue comments\/labels", /label work stays pending/, /No output or remote check/],
	["Later session\/activity", /across activities/, /retain useful earlier reasons\/text/, /explain the conflict/],
	["Clear update", /completion from context/, /without asking for an ID/],
	["Ambiguous update", /Ask which issue/, /do not close unclear work/],
	["Partial update", /Retain earlier content/, /adding confirmed pending/, /Do not complete all/],
	["Old text posted successfully", /Compare actual text/, /Different fingerprints do not block judgment/],
	["Text changed back", /matching text[\s\S]*not proof/, /not an extra revision ID/],
	["Conflicting evidence", /Investigate/, /keep uncertainty visible/, /Do not repeat a write/],
] as const;
for (const [title, ...requirements] of scenarios) {
	test(`pending-work policy scenario: ${title}`, () => {
		const scenario = skill.match(new RegExp(`- \\*\\*${title}:\\*\\*([\\s\\S]*?)(?=\\n- \\*\\*|$)`))?.[1];
		assert.ok(scenario, `Missing ${title}`);
		for (const requirement of requirements) assert.match(scenario, requirement);
	});
}
test("policy distinguishes local safeguards from authorization, completion, and PR history", () => {
	for (const requirement of [/maglev_pending_work_list/, /maglev_pending_work_load/, /expectedToken/, /token protects local writes, not remote execution/, /does not authorize publication/, /separate user request/, /Do not add issue decisions/, /not PR decision observation/, /activity links are context/, /does\s+not prove that nothing was posted/, /Do not automatically retry writes/, /Parent|parent/, /one at a time/]) assert.match(skill, requirement);
});
