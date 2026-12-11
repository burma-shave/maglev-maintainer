import assert from "node:assert/strict";
import test from "node:test";
import { mkdtemp, readFile, writeFile, mkdir, rm, access } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
const exec = promisify(execFile);
const source = await readFile(new URL("../testdata/handoff-example.sh", import.meta.url), "utf8");
async function scenario(mode = "success", transform = (s: string, _root: string) => s) {
	const root = await mkdtemp(join(tmpdir(), "handoff-stub-"));
	try {
		await mkdir(join(root, "bin")); await mkdir(join(root, "output"), { mode: 0o700 });
		await writeFile(join(root, 'labels.json'), JSON.stringify({ 7: ['unrelated', 'triage'], 8: ['another-label', 'triage'] }));
		const log = join(root, "calls.jsonl"), script = join(root, "example.sh");
		await writeFile(script, transform(source, root), { mode: 0o755 });
		const stub = `#!${process.execPath}
const fs = require('node:fs');
const args = process.argv.slice(2), log = process.env.STUB_LOG, mode = process.env.STUB_MODE;
const bodyIndex = args.indexOf('--body-file');
fs.appendFileSync(log, JSON.stringify({ args, body: bodyIndex < 0 ? undefined : fs.readFileSync(args[bodyIndex + 1] === '-' ? 0 : args[bodyIndex + 1], 'utf8') }) + '\\n');
if (args.includes('view')) {
  process.stdout.write(args.includes('headRefOid') ? (mode === 'moved-head' ? 'b'.repeat(40) : 'a'.repeat(40)) : (mode === 'description-conflict' ? 'Edited remotely.\\n' : 'Original PR description.\\n'));
} else if (mode === 'partial' && args[0] === 'issue' && args[1] === 'edit' && args[2] === '8') {
  console.error('connection lost; remote outcome uncertain'); process.exitCode = 1;
} else if (mode === 'interrupted' && args[1] === 'comment') {
  console.error('interrupted after request; outcome uncertain'); process.kill(process.pid, 'SIGTERM');
} else {
  if (args[0] === 'issue' && args[1] === 'edit') {
    const state = JSON.parse(fs.readFileSync(process.env.STUB_LABELS, 'utf8'));
    const labels = new Set(state[args[2]] || []);
    labels.add(args[args.indexOf('--add-label') + 1]); labels.delete(args[args.indexOf('--remove-label') + 1]);
    state[args[2]] = [...labels]; fs.writeFileSync(process.env.STUB_LABELS, JSON.stringify(state));
  }
  console.log('https://github.com/ExampleOrg/transit/issues/7#issuecomment-123');
}
`;
		await writeFile(join(root, "bin", "gh"), stub, { mode: 0o755 });
		await exec("bash", ["-n", script]);
		await assert.rejects(access(log), { code: "ENOENT" }, "generation and syntax checks must not execute gh");
		let stdout = "", stderr = "", code = 0;
		try { ({ stdout, stderr } = await exec("bash", [script], { cwd: "/", env: { PATH: `${join(root, "bin")}:/usr/bin:/bin`, HOME: root, STUB_LOG: log, STUB_MODE: mode, STUB_LABELS: join(root, 'labels.json') } })); }
		catch (error: any) { stdout = error.stdout; stderr = error.stderr; code = error.code; }
		const calls = await readFile(log, "utf8").then(s => s.trim().split("\n").filter(Boolean).map(s => JSON.parse(s))).catch(() => []);
		const output = await readFile(join(root, "output", "run.log"), "utf8").catch(() => undefined);
		assert.equal((await readFile(script, "utf8")).includes('pending-work.json'), false);
		await assert.rejects(access(join(root, "SHOULD_NOT_EXIST")), { code: "ENOENT" });
		return { calls, stdout, stderr, code, output, labels: JSON.parse(await readFile(join(root, 'labels.json'), 'utf8')) };
	} finally { await rm(root, { recursive: true, force: true }); }
}

test("standalone handoff is literal, cwd/environment-independent, with explicit actions and label deltas", async () => {
	const r = await scenario();
	assert.equal(r.code, 0, r.stderr);
	assert.equal(r.calls.length, 7);
	for (const c of r.calls) { assert.equal(c.args[c.args.indexOf('--repo') + 1], 'ExampleOrg/transit'); assert.notEqual(c.args[0], 'api'); }
	assert.match(r.calls[0].body, /\$\(touch SHOULD_NOT_EXIST\), `id`, "\$HOME"/);
	for (const call of r.calls.filter(c => c.args.includes('--body-file'))) {
		assert.equal(call.args[call.args.indexOf('--body-file') + 1], '-', 'posted bodies must be inline stdin, not payload files');
	}
	const replacement = r.calls.find(c => c.args[0] === 'pr' && c.args[1] === 'edit');
	assert.equal(replacement.body, source.match(/<<'DESIRED_BODY'\n([\s\S]*?)\nDESIRED_BODY/)![1] + '\n', 'conflict-check snapshot must match the inline replacement exactly');
	assert.equal(r.calls.filter(c => c.args[0] === 'issue' && c.args[1] === 'edit').length, 2);
	for (const c of r.calls.filter(c => c.args[1] === 'edit' && c.args[0] === 'issue')) {
		assert.deepEqual(c.args.slice(-4), ['--add-label', 'needs-tests', '--remove-label', 'triage']);
	}
	assert.match(r.stdout, /does not automatically complete/);
	assert.deepEqual(r.labels, { 7: ['unrelated', 'needs-tests'], 8: ['another-label', 'needs-tests'] });
	assert.equal(r.output, undefined, 'separate output files remain optional');
});

test("documented high-level command examples execute with literal payloads against the stub", async () => {
	const doc = await readFile(new URL('../docs/handoff-examples.md', import.meta.url), 'utf8');
	const commands = doc.match(/```bash\n([\s\S]*?)```/)![1];
	const r = await scenario('success', s => s.replace("record 'Posting issue comment: ExampleOrg/transit#7'", `${commands}\nrecord 'Posting issue comment: ExampleOrg/transit#7'`));
	assert.equal(r.code, 0, r.stderr);
	assert.ok(r.calls.some(c => c.args[0] === 'issue' && c.args[1] === 'create'));
	assert.ok(r.calls.some(c => c.args[0] === 'pr' && c.args[1] === 'comment'));
	assert.equal(r.calls.some(c => c.args[0] === 'api'), false);
	for (const call of r.calls.filter(c => c.args.includes('--body-file'))) {
		assert.equal(call.args[call.args.indexOf('--body-file') + 1], '-');
		assert.ok(call.body.endsWith('\n'));
	}
	for (const text of [doc, source]) {
		assert.doesNotMatch(text, /--body-file\s+["']?\$|\$payload_dir/);
		assert.match(text, /--body-file -[^\n]*<<'[A-Z_]+'/);
	}
});

test("partial failure and interrupted/uncertain output retain earlier successes without retries", async () => {
	const partial = await scenario('partial', (s, root) => s.replace("output_path=''", `output_path='${root}/output/run.log'`));
	assert.notEqual(partial.code, 0);
	assert.equal(partial.calls.length, 3);
	assert.match(partial.output!, /comment succeeded:[\s\S]*#7 labels succeeded:[\s\S]*#8 labels failed or uncertain/);
	const interrupted = await scenario('interrupted');
	assert.notEqual(interrupted.code, 0);
	assert.equal(interrupted.calls.length, 1);
	assert.match(interrupted.stdout, /failed or uncertain/);
});

test("moved heads and conflicting descriptions stop the selected write, preserving previous output", async () => {
	const head = await scenario('moved-head');
	assert.notEqual(head.code, 0);
	assert.equal(head.calls.some(c => c.args[1] === 'review'), false);
	assert.match(head.stdout, /head conflict/);
	const description = await scenario('description-conflict');
	assert.notEqual(description.code, 0);
	assert.equal(description.calls.some(c => c.args[0] === 'pr' && c.args[1] === 'edit'), false);
	assert.match(description.stdout, /review succeeded:[\s\S]*description conflict/);
});

test("agreed group-writable output parents are accepted without execution-UID ownership checks", async () => {
	const r = await scenario('success', (s, root) => s
		.replace("output_path=''", `chmod 0770 '${root}/output'\noutput_path='${root}/output/run.log'`));
	assert.equal(r.code, 0, r.stderr);
	assert.match(r.output!, /Listed actions finished/);
	assert.doesNotMatch(source, /stat -c %u|\$EUID|chmod 0640|\/proc\/self\/fd/);
	assert.match(source, /check_dir=\$\(umask 077; mktemp -d/);
	assert.doesNotMatch(source, /^umask /m, 'scratch policy must not leak into retained output');
});

test("unsafe/unusable optional output fails before writes; recording failure stops after a potentially successful action", async () => {
	for (const path of ['/missing-parent/run.log', '/dev/full']) {
		const r = await scenario('success', s => s.replace("output_path=''", `output_path='${path}'`));
		assert.notEqual(r.code, 0); assert.equal(r.calls.length, 0);
	}
	for (const setup of [
		(root: string) => `ln -s /dev/null '${root}/output/run.log'`,
		(root: string) => `printf 'preserve existing' > '${root}/output/run.log'`,
		(root: string) => `mv '${root}/output' '${root}/real-output'; ln -s '${root}/real-output' '${root}/output'`,
		(root: string) => `chmod 0777 '${root}/output'`,
	]) {
		const r = await scenario('success', (s, root) => s.replace("output_path=''", `${setup(root)}\noutput_path='${root}/output/run.log'`));
		assert.notEqual(r.code, 0); assert.equal(r.calls.length, 0);
	}
	// Simulate ENOSPC after the first gh action. This test-only injection never
	// appears in generated guidance and does not call live GitHub.
	const full = await scenario('success', (s, root) => s.replace("output_path=''", `output_path='${root}/output/run.log'`).replace('record "Issue #7 comment succeeded: $result"', 'exec 9> /dev/full\n  record "Issue #7 comment succeeded: $result"'));
	assert.notEqual(full.code, 0);
	assert.equal(full.calls.length, 1);
	assert.match(full.stderr, /preceding action may have succeeded/);
});

test("handoff/artifact guidance covers overridable Bash, high-level alternatives, ordinary feedback, and judgment", async () => {
	const skill = await readFile(new URL('../skills/maglev-handoff-script/SKILL.md', import.meta.url), 'utf8');
	const doc = await readFile(new URL('../docs/handoff-examples.md', import.meta.url), 'utf8');
	const combined = `${skill}\n${doc}`;
	for (const pattern of [/Default[\s\S]*standalone[\s\S]*Bash/i, /another language or format/, /small named helpers/i, /heredoc immediately attached to each/, /Output[\s\S]*capture is separate/, /Reserve files for operations that genuinely require them/, /fingerprints[\s\S]*optional references/, /avoid `gh api`/i, /agreement on any change in meaning/, /Separate[\s\S]*optional/, /via `su`/, /do not assume inherited cwd/i, /stop further writes/, /not prove nothing was posted/, /Old text posted successfully/, /Text changed back/, /Conflicting evidence/, /Missing output/, /remaining ambiguity matters/]) assert.match(combined, pattern);
	for (const command of ['gh issue comment', 'gh pr comment', 'gh issue create', 'gh pr review', 'gh pr edit', 'gh issue edit']) assert.ok(doc.includes(command));
});
