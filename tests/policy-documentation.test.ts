import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { checkPolicyProgress, recordPolicyProgress, resetPolicyProgress } from "../extensions/policy-progress.ts";
import { validatePolicyContract } from "../extensions/policy-contract.ts";

const read = (path: string) => readFile(new URL(`../${path}`, import.meta.url), "utf8");
test("authoring skill follows Pi structure and all declaration examples validate", async () => {
	const text = await read("skills/maglev-policy-authoring/SKILL.md");
	assert.match(text, /^---\nname: maglev-policy-authoring\ndescription: .+\n---/);
	assert.match(text, /## Policy contract/);
	const examples = [...text.matchAll(/```yaml\npolicy_id: ([a-z-]+)\napplicability: \[([^\]]+)\]\n```/g)];
	assert.equal(examples.length, 3);
	assert.deepEqual(examples.map(m => validatePolicyContract({ policy_id: m[1], applicability: m[2].split(", ") }).applicability), [["issue"], ["pr"], ["issue", "pr"]]);
	assert.match(await read("README.md"), /`maglev-policy-authoring`/);
});
test("README inventories match the tool registration and workspace discovery", async () => {
	const readme = await read("README.md"), index = await read("extensions/index.ts"), tool = await read("extensions/policy-progress-tools.ts"), context = await read("extensions/workspace-context.ts");
	for (const name of ["maglev-policy-authoring", "maglev-policy-progress"]) assert.match(readme, new RegExp(`\x60${name}\x60`));
	assert.match(readme, /`maglev_policy_progress`/); assert.match(tool, /name: "maglev_policy_progress"/);
	assert.match(index, /registerPolicyProgressTool\(pi\)/); assert.match(context, /policyProgressTool: "maglev_policy_progress"/);
	assert.match(readme, /policy-progress.json/); assert.match(readme, /separately authorized adoption/);
	assert.match(readme, /Personal cache\/parameter policies and alignment prompts remain untouched/);
});
test("progress skill retains checkpoint-last, failure and unresolved-work obligations", async () => {
	const text = await read("skills/maglev-policy-progress/SKILL.md");
	assert.match(text, /^---\nname: maglev-policy-progress\ndescription: .+\n---/);
	for (const phrase of [/Caller acquires fresh/, /Check before dispatch/, /distinct\n   policies sharing an ID/, /parent accepts completed/, /Required-save failures must not advance progress/, /checkpoint last/, /retry the same progress input/, /pure skip creates no new analysis\n   record/, /pending proposals and unresolved owner decisions/, /Stop or drain in-flight/, /separate explicit authorization/]) assert.match(text, phrase);
});
test("documented API examples correspond to domain inputs and results", async () => {
	const text = await read("docs/policy-triage-progress.md");
	const [check, record, reset] = [...text.matchAll(/```json\n([\s\S]*?)\n```/g)].map(m => JSON.parse(m[1]));
	assert.equal(checkPolicyProgress(check, []).status, "assess");
	const saved = recordPolicyProgress(record, [], "2026-12-12T12:05:00Z");
	assert.equal(checkPolicyProgress(check, saved.checkpoints).status, "skip");
	assert.equal(resetPolicyProgress(reset, saved.checkpoints).removed, 1);
	for (const phrase of [/checkpoint last/, /drain in-flight/, /force.*bypasses/, /timestamp-only/, /pure skip is not a new analysis/, /failed required saves/]) assert.match(text, phrase);
});
test("contract documentation example uses the shared validator", async () => {
	const text = await read("docs/triage-policy-contract.md");
	const example = JSON.parse(text.match(/```json\n([\s\S]*?)\n```/)![1]);
	assert.deepEqual(validatePolicyContract(example), example);
	assert.match(text, /independently depend/);
	assert.match(text, /no implicit skill-name fallback/);
	assert.match(text, /no .*version field/);
});
