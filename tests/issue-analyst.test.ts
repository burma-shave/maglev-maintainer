import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";
import { ISSUE_ANALYST } from "../extensions/identity.ts";

const role = readFileSync(new URL("../agents/issue-analyst.md", import.meta.url), "utf8");

test("Issue Analyst is a fresh, self-contained specialist", () => {
	assert.equal(`${role.match(/^package: (.+)$/m)![1]}.${role.match(/^name: (.+)$/m)![1]}`, ISSUE_ANALYST);
	assert.match(role, /^defaultContext: fresh$/m);
	assert.match(role, /^inheritSkills: false$/m);
	assert.match(role, /^acceptanceRole: read-only$/m);
	assert.match(role, /^tools: bash, read, maglev_workspace_context$/m);
});

// Exercise the prompt's gh projections locally, without live GitHub reads.
function project(endpoint: string, fixture: unknown) {
	const line = role.split("\n").find(line => line.startsWith("gh api ") && line.includes(`issues/$n${endpoint}"`));
	const filter = line?.match(/--jq '(.+)'$/)?.[1];
	assert.ok(filter);
	return execFileSync("jq", ["-c", filter], { input: JSON.stringify(fixture), encoding: "utf8" })
		.trim().split("\n").filter(Boolean).map(row => JSON.parse(row));
}

const issue = { html_url: "https://github.com/OneBusAway/maglev/issues/7", number: 7, state: "closed",
	updated_at: "2026-01-01T00:00:00Z", comments: 2, user: { login: "reporter" } };

test("issue projections retain type, attribution, closure, reopening and linked leads", () => {
	const [closed] = project("", issue);
	assert.equal(closed.kind, "issue");
	assert.equal(closed.author, "reporter");
	assert.equal(closed.state, "closed");
	assert.equal(project("", { ...issue, pull_request: {} })[0].kind, "pr");
	assert.match(role, /Stop on a PR or mismatch/);
	const [event] = project("/events", [{ id: 10, event: "reopened", actor: {login: "maintainer"}, created_at: issue.updated_at }]);
	assert.deepEqual([event.id, event.event, event.actor, event.created_at], [10, "reopened", "maintainer", issue.updated_at]);
	const [comment] = project("/comments", [{ html_url: `${issue.html_url}#issuecomment-2`, user: {login: "dev"}, body: "Fixed by #9", created_at: issue.updated_at }]);
	assert.deepEqual([comment.author, comment.body, comment.url, comment.created_at], ["dev", "Fixed by #9", `${issue.html_url}#issuecomment-2`, issue.updated_at]);
	assert.match(role, /leads without following them/);
});

test("incomplete discussion and changed capture remain distinguishable on follow-up", () => {
	const [before] = project("", issue);
	const [after] = project("", { ...issue, state: "open", updated_at: "2026-02-01T00:00:00Z" });
	assert.equal(after.state, "open");
	assert.notEqual(before.updated_at, after.updated_at);
	assert.ok(project("/comments", [{ id: 1 }]).length < before.comments);
	assert.match(role, /drift, missing pages or unread portions as incomplete/);
	assert.match(role, /supplied-only evidence.*without network requests/);
	assert.match(role, /original evidence unless asked to update/);
	assert.match(role, /reconstruct the basis.*or disclose gaps/);
});
