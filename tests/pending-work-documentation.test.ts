import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path: string) => readFile(new URL(`../${path}`, import.meta.url), "utf8");
for (const path of ["README.md", "docs/design.md", "AGENTS.md", "skills/maglev-artifacts/SKILL.md", "skills/maglev-pr-review-draft/SKILL.md"]) {
	test(`${path} documents conversational pending work and separate PR state truthfully`, async () => {
		const doc = (await read(path)).replace(/\s+/g, " ");
		for (const requirement of [
			/pending-work|pending_work/,
			/individual[- ]files?|one storage file at a time/,
			/no[- ](?:proposed )?change/i,
			/PR decision schemas, buckets[\s\S]*history[\s\S]*unchanged/,
			/(?:[Dd]o not|not) (?:add|introduce|create)\s+issue decisions|No issue decisions are added/,
			/(?:not|never)[\s\S]*store proposals in[\s\S]*decision observation|proposals never belong in decision observation/,
			/canonical pending-work|canonical proposal|same canonical/,
			/not implemented/,
			/(?:separately selectable|selecting|separately\s+selectable)/,
		]) assert.match(doc, requirement);
	});
}
test("pending-work documentation inventories only local tools and exposes implementation limits", async () => {
	const readme = await read("README.md"), design = await read("docs/design.md"), info = await read("extensions/index.ts");
	for (const action of ["list", "load", "create", "update", "activity", "context"]) {
		const name = `maglev_pending_work_${action}`;
		for (const text of [readme, design, info]) assert.ok(text.includes(name), `missing inventory ${name}`);
	}
	for (const doc of [readme, design]) {
		assert.match(doc, /pending-work\/context/);
		assert.match(doc, /no executor|No\s+GitHub-write executor/i);
		assert.match(doc, /fingerprints[\s\S]*not[\s\S]*(?:gates|proof)/);
	}
	const format = await read("docs/pending-work.md");
	assert.match(format, /Manual editors bypass locks/);
	assert.match(format, /can still race/);
	assert.match(format, /No outcome or fingerprint automatically completes/);
});
