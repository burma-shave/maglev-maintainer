import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import test from "node:test";
import { executeCheckout } from "../extensions/checkout-core.ts";

const exec = promisify(execFile);

test("all creation workflows delegate to the manager without direct clone execution", async () => {
	for (const [file, method] of [["maglev-checkout.ts", "checkoutMaglev"], ["bench-core.ts", "checkoutBench"], ["companion-repos.ts", "checkoutCompanionRepo"], ["api-runtime.ts", "checkoutLegacySource"]]) {
		const source = await readFile(new URL(`../extensions/${file}`, import.meta.url), "utf8");
		assert.ok(source.includes(`.${method}(`), `${file} must delegate creation`);
		assert.doesNotMatch(source, /\[\s*["']clone["']|\[\s*["']git["']\s*,\s*["']clone["']|\[\s*["']repo["']\s*,\s*["']clone["']/);
	}
});

test("all four manager paths use common sharing and incomplete Bench publication fails closed", async (t) => {
	const temp = await mkdtemp(join(tmpdir(), "managed-workflows-"));
	t.after(() => rm(temp, { recursive: true, force: true }));
	const source = join(temp, "source");
	async function git(args: string[]) {
		const result = await executeCheckout("git", args);
		assert.equal(result.ok, true, result.stderr);
	}
	await git(["init", "--initial-branch=main", source]);
	await git(["-C", source, "config", "user.email", "test@example.com"]);
	await git(["-C", source, "config", "user.name", "Test"]);
	await writeFile(join(source, "tracked"), "fixture");
	await git(["-C", source, "add", "."]);
	await git(["-C", source, "commit", "-m", "initial"]);
	await git(["-C", source, "tag", "v2.7.1"]);
	const root = join(temp, "managed");
	const managerUrl = new URL("../extensions/checkout-manager.ts", import.meta.url).href;
	const coreUrl = new URL("../extensions/checkout-core.ts", import.meta.url).href;
	const registryUrl = new URL("../extensions/bench-registry.ts", import.meta.url).href;
	const benchUrl = new URL("../extensions/bench.ts", import.meta.url).href;
	const benchCoreUrl = new URL("../extensions/bench-core.ts", import.meta.url).href;
	const script = `
		import assert from 'node:assert/strict';
		import {writeFile} from 'node:fs/promises';
		import {join} from 'node:path';
		import {CheckoutManager} from ${JSON.stringify(managerUrl)};
		import {executeCheckout} from ${JSON.stringify(coreUrl)};
		import {branchBenchDefinition,saveBenchDefinition} from ${JSON.stringify(registryUrl)};
		import {inspectGeneralBench} from ${JSON.stringify(benchUrl)};
		import {planBenchStart} from ${JSON.stringify(benchCoreUrl)};
		const calls=[];
		const manager=new CheckoutManager(undefined,{execute:async(command,args)=>{
			if(command==='gh'||args[0]==='clone'){
				calls.push({command,args});
				const destination=command==='gh'?args[3]:args.at(-1);
				const url=command==='gh'?args[2]:args.at(-2);
				const flags=command==='gh'?args.slice(5):args.slice(1,-3);
				const cloned=await executeCheckout('git',['clone',...flags,'--',${JSON.stringify(`file://${source}`)},destination]);
				if(!cloned.ok)return cloned;
				return executeCheckout('git',['-C',destination,'config','remote.origin.url',url]);
			}
			return executeCheckout(command,args);
		}});
		const target=branchBenchDefinition('main');
		const results=[await manager.checkoutMaglev({apply:true}), await manager.checkoutBench(target.id,{apply:true}),
			await manager.checkoutCompanionRepo('wayfinder',{apply:true}),await manager.checkoutLegacySource('2.7.1',{apply:true})];
		for(const result of results){
			assert.equal(result.outcome,'created',result.errors.join(';'));
			const sharing=await executeCheckout('git',['-C',result.path,'config','--local','--get','core.sharedRepository']);
			assert.equal(sharing.stdout.trim(),'group');
		}
		assert.equal(calls.length,4);
		assert.equal(calls.filter(call=>call.command==='gh').length,1);
		for(const call of calls)assert.ok(call.args.includes('core.sharedRepository=group'));
		await saveBenchDefinition(target);
		await writeFile(join(results[1].path,'.checkout-incomplete'),'partial publication');
		const {bench}=await inspectGeneralBench(target.id);
		assert.equal(bench.checkoutKind,'unknown');
		assert.match(bench.warnings.join(';'),/Incomplete checkout publication/);
		assert.equal(planBenchStart({target,existingBench:bench}).status,'refused');
		console.log('ok');
	`;
	const result = await exec(process.execPath, ["--input-type=module", "-e", script], { env: { ...process.env, MAGLEV_MAINTAINER_ROOT: root } });
	assert.equal(result.stdout.trim(), "ok");
});
