import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);
const read = (path: string) => readFile(new URL(path, root), "utf8");

async function skillDocs() {
	const entries = await readdir(new URL("skills/", root), { withFileTypes: true });
	return Promise.all(entries.filter((entry) => entry.isDirectory()).map(async (entry) => ({
		name: entry.name,
		text: await read(`skills/${entry.name}/SKILL.md`),
	})));
}

test("README inventories all packaged skills, extension modules, tools, and commands", async () => {
	const doc = await read("README.md");
	for (const { name } of await skillDocs()) assert.ok(doc.includes(`\`${name}\``), `missing skill ${name}`);
	for (const name of await readdir(new URL("extensions/", root))) {
		if (name.endsWith(".ts")) assert.ok(doc.includes(`\`extensions/${name}\``), `missing module ${name}`);
	}
	for (const path of ["extensions/index.ts", "extensions/bench-tools.ts", "extensions/policy-progress-tools.ts"]) {
		const source = await read(path);
		for (const match of source.matchAll(/registerCommand\("([^"]+)"/g)) {
			assert.ok(doc.includes(`\`/${match[1]}\``), `missing command ${match[1]}`);
		}
		for (const match of source.matchAll(/name: "(maglev_[^"]+)"/g)) {
			assert.ok(doc.includes(`\`${match[1]}\``), `missing tool ${match[1]}`);
		}
	}
	for (const action of ["start", "stop", "status"]) assert.ok(doc.includes(`\`maglev_api_runtime_${action}\``));
	for (const action of ["list", "load", "create", "update", "activity", "context"]) assert.ok(doc.includes(`\`maglev_pending_work_${action}\``));
});

async function registeredToolNames() {
	const names = new Set<string>();
	for (const path of ["extensions/index.ts", "extensions/bench-tools.ts", "extensions/api-runtime-tools.ts", "extensions/pending-work-tools.ts", "extensions/policy-progress-tools.ts"]) {
		const source = await read(path);
		for (const block of source.split("pi.registerTool({").slice(1)) {
			assert.match(block, /namespace: MAGLEV_TOOL_NAMESPACE/, `missing namespace in ${path}`);
		}
		for (const match of source.matchAll(/name: "(maglev_[^"]+)"/g)) {
			assert.ok(!names.has(match[1]), `duplicate tool ${match[1]}`);
			names.add(match[1]);
		}
		if (path.endsWith("pending-work-tools.ts")) {
			assert.ok(source.includes("name: `maglev_pending_work_${action}`"));
			for (const match of source.matchAll(/register\("([a-z]+)"/g)) {
				const name = `maglev_pending_work_${match[1]}`;
				assert.ok(!names.has(name), `duplicate tool ${name}`);
				names.add(name);
			}
		}
		if (path.endsWith("api-runtime-tools.ts")) {
			assert.ok(source.includes("name: `maglev_api_runtime_${action}`"));
			for (const action of ["start", "stop", "status"]) names.add(`maglev_api_runtime_${action}`);
		}
	}
	return names;
}

test("skill, agent, and capability references resolve to namespaced tools", async () => {
	const tools = await registeredToolNames();
	const docs = (await skillDocs()).map(({ name, text }) => ({ name, text }));
	for (const dir of ["agents"]) {
		for (const name of await readdir(new URL(`${dir}/`, root))) {
			if (name.endsWith(".md")) docs.push({ name: `${dir}/${name}`, text: await read(`${dir}/${name}`) });
		}
	}
	for (const { name, text } of docs) {
		for (const match of text.matchAll(/\bmaglev_[a-z_]+\b/g)) {
			assert.ok(tools.has(match[0]), `${name} references unregistered tool ${match[0]}`);
		}
	}
	const context = await read("extensions/workspace-context.ts");
	for (const match of context.matchAll(/(?:\w+Tool|resolverTool): "([^"]+)"/g)) {
		assert.ok(tools.has(match[1]), `unregistered capability ${match[1]}`);
	}
	for (const legacy of ["maglev_pr_workspace_context", "maglev_pr_checkout", "maglev_pr_companion_repos", "maglev_pr_api_start", "maglev_pr_api_stop", "maglev_pr_api_status", "maglev_pr_review_json", "maglev_pr_review_json_clear", "maglev_pr_review_json_list", "maglev_pr_review_json_load", "maglev_pr_bench_kickoff", "maglev_pr_bench_list", "maglev_pr_bench_inspect", "maglev_pr_bench_start", "maglev_pr_bench_reset", "maglev_pr_bench_close"]) {
		assert.ok(!tools.has(legacy), `unexpected legacy alias ${legacy}`);
	}
});

test("documentation no longer inventories bundled review execution or kickoff", async () => {
	for (const path of ["README.md", "docs/design.md"]) {
		const text = await read(path);
		assert.doesNotMatch(text, /(?:Use|Call|invoke|run) `maglev_pr_(?:code_review|review_instructions_load)`/);
		assert.doesNotMatch(text, /- `extensions\/(?:code-review|bench-kickoff)\.ts`/);
		assert.doesNotMatch(text, /- `prompts\/bench-kickoff\.md`/);
		assert.doesNotMatch(text, /  - `maglev_pr_(?:code_review|review_instructions_load)`/);
		assert.doesNotMatch(text, /The wrapper invokes|wrapper does not\s+prove/);
	}
});

test("review-provider boundary documents independent discovery and state preservation", async () => {
	for (const path of ["README.md", "docs/design.md"]) {
		const text = await read(path);
		assert.match(text, /separately loaded review extensions and skills/);
		assert.match(text, /does\s+not guarantee|does not guarantee/);
		assert.match(text, /without\s+a review\s+provider or Claude CLI/);
		assert.match(text, /Breaking removal/);
		assert.match(text, /Reload Pi/);
		assert.match(text, /without\s+aliases or\s+replacements/);
		assert.match(text, /observations, drafts, logs, and Bench artifacts are not\s+migrated or deleted/);
	}
});

test("packaged slash-skill handoffs resolve to packaged skills", async () => {
	const docs = await skillDocs();
	const names = new Set(docs.map(({ name }) => name));
	for (const { name, text } of docs) {
		for (const match of text.matchAll(/\/skill:([a-z0-9-]+)/g)) {
			assert.ok(names.has(match[1]), `${name} invokes missing skill ${match[1]}`);
		}
	}
});

test("packaged skill names and relative skill handoffs remain consistent", async () => {
	for (const { name, text } of await skillDocs()) {
		assert.match(text, new RegExp(`^name: ${name}$`, "m"));
		for (const match of text.matchAll(/`(\.\.\/[^`]+\/SKILL\.md)`/g)) {
			await readFile(new URL(match[1], new URL(`skills/${name}/`, root)), "utf8");
		}
	}
});

test("supporting skill names use Maglev ownership and preserve workflow safeguards", async () => {
	const docs = await skillDocs();
	const names = new Set(docs.map(({ name }) => name));
	for (const [former, current] of [
		["oba-workspace", "maglev-companion-repos"],
		["maglev-api", "maglev-api-runtime"],
		["legacy-oba-api", "maglev-legacy-api-runtime"],
		["privileged-handoff-script", "maglev-handoff-script"],
	]) {
		assert.ok(names.has(current), `missing skill ${current}`);
		assert.ok(!names.has(former), `unexpected legacy skill ${former}`);
		for (const { name, text } of docs) {
			assert.ok(!text.includes(`\`${former}\``), `${name} references former skill ${former}`);
		}
	}
	for (const name of ["maglev-api-runtime", "maglev-legacy-api-runtime"]) {
		const text = await read(`skills/${name}/SKILL.md`);
		assert.match(text, /Manage service lifecycle only/);
		assert.match(text, /explicit permission/);
		assert.match(text, /maglev_api_runtime_start/);
	}
	const handoff = await read("skills/maglev-handoff-script/SKILL.md");
	assert.match(handoff, /Do not execute\s+the generated script/);
	assert.match(handoff, /mode\s+`0777`/);
	assert.match(handoff, /preserving inherited group\s+write and ACL access/);
	const repos = await read("skills/maglev-companion-repos/SKILL.md");
	assert.match(repos, /does not pull it automatically/);
	assert.match(repos, /warning.*note/);
});

test("shared-root guidance separates deployment access, Git sharing, trust and private scratch", async () => {
	const readme = await read("README.md");
	const repos = await read("docs/managed-repositories.md");
	for (const pattern of [/no package group setting/i, /umask 0002/, /umask `0007`/, /setgid alone does not inherit\s+access permissions/, /Optional default ACLs/, /one-time operator adjustment/, /does \*\*not\*\* transfer tmux/, /Credentials,[\s\S]*remain external/, /Older package versions can recreate owner-only/]) assert.match(readme, pattern);
	for (const pattern of [/Filesystem inheritance/, /Git metadata sharing/, /Per-user ownership trust/, /without\s+copying staged mode bits/, /Existing checkouts\s+are never retroactively configured or repaired/]) assert.match(repos, pattern);
	assert.match(await read("extensions/storage-filesystem.ts"), /Invocation-local scratch[\s\S]*private/);
});

test("one Bench skill covers unified ID-based lifecycle without weakening safeguards", async () => {
	const names = new Set((await skillDocs()).map(({ name }) => name));
	assert.ok(names.has("maglev-bench"));
	assert.ok(names.has("maglev-artifacts"));
	assert.ok(!names.has("maglev-pr-bench"));
	assert.ok(!names.has("librarian"));
	const bench = await read("skills/maglev-bench/SKILL.md");
	for (const tool of ["maglev_bench_start", "maglev_bench_list", "maglev_bench_inspect", "maglev_bench_close", "maglev_bench_associate_pr", "maglev_bench_resolve_pr", "maglev_bench_reset"]) {
		assert.ok(bench.includes(`\`${tool}\``), `missing lifecycle guidance for ${tool}`);
	}
	assert.match(bench, /Reset does \*\*not\*\* have close's committed-work protection/);
	assert.match(bench, /Starting or\s+recovering a Bench runs neither automatically/);
	assert.match(bench, /allowLocalCommits/);
	assert.match(bench, /removeCheckout: false/);
	const artifacts = await read("skills/maglev-artifacts/SKILL.md");
	assert.match(artifacts, /artifacts\.generatedScriptsDir/);
	assert.match(artifacts, /Never relocate or overwrite tool-owned/);
});

test("freshness documentation distinguishes applicability from readiness and coverage", async () => {
	for (const path of ["README.md", "docs/design.md"]) {
		const text = await read(path);
		for (const state of ["current", "superseded", "unknown"]) assert.ok(text.includes(`\`${state}\``));
		assert.match(text, /discussionUpdatedAt/);
		assert.match(text, /legacy|Older decisions/);
		assert.match(text, /[Ss]ame-timestamp/);
		assert.match(text, /inline.*threads|inline review threads/);
		assert.match(text, /CI\/merge-readiness/);
		assert.match(text, /[Cc]ompact.*discovery|Compact needs-inference/);
		assert.match(text, /previous bucket/);
		assert.doesNotMatch(text, /writer's current snapshot basis/);
	}
});

test("decision mutation contract documents record-only intent and truthful basis", async () => {
	const schema = await read("extensions/schemas.ts");
	assert.match(schema, /Type.Literal\("record-only"\)/);
	assert.match(schema, /discussionUpdatedAt/);
	assert.match(await read("extensions/index.ts"), /Recorded observations without reevaluating recommendation/);
	for (const path of ["README.md", "docs/design.md"]) {
		const text = await read(path);
		assert.match(text, /record-only/);
		assert.match(text, /omitted basis/i);
		assert.match(text, /not a.*atomic-history/);
	}
});

test("standalone guidance uses the conventional location without destination overrides", async () => {
	for (const file of ["README.md", "docs/design.md", "skills/maglev-checkout/SKILL.md"]) {
		const text = await read(file);
		assert.match(text, /checkouts\/maglev|storage-derived standalone path/);
		assert.doesNotMatch(text, /Pass `path`|separate `path`|"path":"\/custom/);
	}
});

test("companion/runtime guidance uses managed placement and retains authorization policy", async () => {
	for (const file of ["README.md", "docs/design.md", "skills/maglev-companion-repos/SKILL.md", "skills/oba-api-change-review/README.md"]) {
		const text = await read(file);
		assert.doesNotMatch(text, /OBA_WORKSPACE` is an explicit override|Set `\$OBA_WORKSPACE`|or under `\$OBA_WORKSPACE`|changes the workspace override/);
		assert.match(text, /checkout manager|checkout-manager|CheckoutManager/);
	}
	const runtime = await read("skills/maglev-legacy-api-runtime/SKILL.md");
	assert.match(runtime, /runtimes\/source\/oba-<version>/);
	assert.match(runtime, /Plans and status do not create source directories/);
	assert.match(runtime, /apply: true.*explicitly requests/);
});

test("artifact placement and script execution guidance match current policy", async () => {
	for (const path of ["skills/oba-api-change-review/SKILL.md", "skills/oba-api-pr-spec-review/SKILL.md", "skills/oba-api-change-review/README.md", "skills/maglev-artifacts/SKILL.md"]) {
		const text = await read(path);
		assert.ok(text.includes("artifacts.plansDir"), `missing concrete no-Bench destination in ${path}`);
		assert.doesNotMatch(text, /<maintainerRoot>\/plans\//);
		assert.doesNotMatch(text, /(?:fall back to|use) `tmp\/oba-/);
	}
	const artifacts = await read("skills/maglev-artifacts/SKILL.md");
	assert.match(artifacts, /state.ownership/);
	assert.match(artifacts, /Respect an explicitly requested destination/);
	assert.match(await read("skills/maglev-handoff-script/SKILL.md"), /returned `artifacts.generatedScriptsDir`/);
	const doc = await read("README.md");
	assert.match(doc, /writes immediately when the human runs it/);
	assert.doesNotMatch(doc, /Preview is local-only and the default/);
	assert.match(await read("docs/design.md"), /\*\*Planned, not implemented:\*\*/);
});
