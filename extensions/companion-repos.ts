import { dirname } from "node:path";
import { CheckoutManager } from "./checkout-manager.ts";
import { executeCheckout, type ExecutionResult } from "./checkout-core.ts";
import { Storage } from "./storage.ts";
import { ALL_COMPANION_REPOS, DEFINITIONS, type CompanionRepoInputName, type CompanionRepoCanonicalName, type CompanionRepoDefinition } from "./companion-definitions.ts";
export { ALL_COMPANION_REPOS, DEFINITIONS } from "./companion-definitions.ts";
export type { CompanionRepoInputName, CompanionRepoCanonicalName, CompanionRepoDefinition } from "./companion-definitions.ts";

export type CompanionRepoSource = "maintainer-root";
export type CompanionRepoSeverity = "note" | "warning" | "error";
export interface CompanionRepoAnomaly { severity: CompanionRepoSeverity; message: string }
export interface CompanionRepoResult {
	inputName: CompanionRepoInputName;
	name: CompanionRepoCanonicalName;
	url: string;
	path: string;
	source: CompanionRepoSource;
	referenceOnly: boolean;
	ok: boolean;
	cloned: boolean;
	updated: boolean;
	branch?: string;
	head?: string;
	dirty?: boolean;
	anomalies: CompanionRepoAnomaly[];
}
export interface ResolveCompanionReposInput { repos?: CompanionRepoInputName[] }
export interface ResolveCompanionReposOptions { companionReposDir: string }
export type GitResult = ExecutionResult;
export interface ResolveCompanionReposDeps {
	runGit?: (args: string[]) => Promise<GitResult>;
	checkoutManager?: Pick<CheckoutManager, "checkoutCompanionRepo">;
}

async function gitField(runGit: (args: string[]) => Promise<GitResult>, path: string, args: string[]): Promise<string | undefined> {
	const result = await runGit(["-C", path, ...args]);
	return result.ok ? result.stdout.trim() || undefined : undefined;
}

async function inspectRepoState(runGit: (args: string[]) => Promise<GitResult>, target: string, result: CompanionRepoResult): Promise<void> {
	result.branch = await gitField(runGit, target, ["symbolic-ref", "--short", "HEAD"]);
	result.head = await gitField(runGit, target, ["rev-parse", "HEAD"]);
	const status = await gitField(runGit, target, ["status", "--porcelain"]);
	result.dirty = Boolean(status);
}

async function updateReferenceCheckout(definition: CompanionRepoDefinition, target: string, runGit: (args: string[]) => Promise<GitResult>, result: CompanionRepoResult): Promise<void> {
	if (!result.branch) {
		result.anomalies.push({ severity: "warning", message: `Reference repo ${definition.name} is in a detached HEAD state; not pulling automatically.` });
		return;
	}
	if (result.branch !== "main" && result.branch !== "master") {
		result.anomalies.push({ severity: "warning", message: `Reference repo ${definition.name} is on branch ${result.branch}, not main/master; not pulling automatically.` });
		return;
	}
	if (result.dirty) {
		result.anomalies.push({ severity: "warning", message: `Reference repo ${definition.name} has local changes; not pulling automatically.` });
		return;
	}
	const pull = await runGit(["-C", target, "pull", "--ff-only", "--quiet", "origin", result.branch]);
	if (pull.ok) {
		result.updated = true;
		await inspectRepoState(runGit, target, result);
	} else {
		result.anomalies.push({ severity: "warning", message: `Failed to fast-forward reference repo ${definition.name}: ${pull.stderr.trim() || "git pull failed"}` });
	}
}

async function checkEditableFreshness(definition: CompanionRepoDefinition, target: string, runGit: (args: string[]) => Promise<GitResult>, result: CompanionRepoResult): Promise<void> {
	if (!result.branch) {
		result.anomalies.push({ severity: "note", message: `${definition.name} is in a detached HEAD state; skipping freshness check.` });
		return;
	}
	const fetch = await runGit(["-C", target, "fetch", "--quiet", "origin", result.branch]);
	if (!fetch.ok) {
		result.anomalies.push({ severity: "note", message: `Could not fetch to check freshness of ${definition.name}; offline, or no matching upstream branch.` });
		return;
	}
	const upstream = `refs/remotes/origin/${result.branch}`;
	const verify = await runGit(["-C", target, "rev-parse", "--verify", "--quiet", upstream]);
	if (!verify.ok) {
		result.anomalies.push({ severity: "note", message: `No origin/${result.branch} ref found for ${definition.name}; freshness could not be confirmed.` });
		return;
	}
	const counts = await runGit(["-C", target, "rev-list", "--left-right", "--count", `HEAD...${upstream}`]);
	const [ahead, behind] = counts.stdout.trim().split(/\s+/);
	if (counts.ok && (ahead !== "0" || behind !== "0")) {
		result.anomalies.push({ severity: "warning", message: `${definition.name} differs from origin/${result.branch} (ahead: ${ahead ?? "?"}, behind: ${behind ?? "?"}). Editable checkout was not updated automatically.` });
	}
}

export async function resolveCompanionRepo(name: CompanionRepoInputName, options: ResolveCompanionReposOptions, deps: ResolveCompanionReposDeps = {}): Promise<CompanionRepoResult> {
	const definition = DEFINITIONS[name];
	if (!definition) throw new Error(`Unknown OBA companion repo: ${name}`);
	const runGit = deps.runGit ?? ((args) => executeCheckout("git", args));
	const manager = deps.checkoutManager ?? new CheckoutManager(new Storage(dirname(options.companionReposDir)), { execute: (_command, args) => runGit(args) });
	// Companion resolution retains its existing authorization to create missing repos.
	const checkout = await manager.checkoutCompanionRepo(name, { apply: true });
	const result: CompanionRepoResult = {
		inputName: name, name: definition.name, url: definition.url, path: checkout.path,
		source: "maintainer-root", referenceOnly: definition.referenceOnly,
		ok: checkout.ready, cloned: checkout.outcome === "created", updated: false,
		anomalies: checkout.errors.map((message) => ({ severity: "error", message })),
	};
	if (!checkout.ready) return result;
	await inspectRepoState(runGit, checkout.path, result);
	if (definition.referenceOnly) await updateReferenceCheckout(definition, checkout.path, runGit, result);
	else await checkEditableFreshness(definition, checkout.path, runGit, result);
	if (result.anomalies.some((anomaly) => anomaly.severity === "error")) result.ok = false;
	return result;
}

export async function resolveCompanionRepos(input: ResolveCompanionReposInput, options: ResolveCompanionReposOptions, deps: ResolveCompanionReposDeps = {}) {
	const requested = input.repos?.length ? input.repos : ALL_COMPANION_REPOS;
	const repos: CompanionRepoResult[] = [];
	for (const repo of requested) repos.push(await resolveCompanionRepo(repo, options, deps));
	return { companionReposDir: options.companionReposDir, repos, ok: repos.every((repo) => repo.ok) };
}

export function formatCompanionReposReport(result: Awaited<ReturnType<typeof resolveCompanionRepos>>): string {
	const lines = [`Resolved ${result.repos.length} OBA companion repo${result.repos.length === 1 ? "" : "s"}.`];
	for (const repo of result.repos) {
		const flags = [repo.referenceOnly ? "reference-only" : "editable", repo.cloned ? "cloned" : undefined, repo.updated ? "updated" : undefined, repo.dirty ? "dirty" : undefined, repo.ok ? undefined : "error"].filter(Boolean).join(", ");
		lines.push(`- ${repo.inputName} → ${repo.path} (${repo.source}${flags ? `; ${flags}` : ""})`);
		for (const anomaly of repo.anomalies) lines.push(`  ${anomaly.severity}: ${anomaly.message}`);
	}
	return lines.join("\n");
}
