import { lstat } from "node:fs/promises";
import { dirname, join } from "node:path";
import { checkoutCore, executeCheckout, type CheckoutDependencies, type CheckoutRequest, type CheckoutResult } from "./checkout-core.ts";
import { Storage } from "./storage.ts";
import { DEFINITIONS, type CompanionRepoInputName } from "./companion-definitions.ts";
import { validBenchId } from "./bench-registry.ts";

export const MAGLEV_URL = "https://github.com/OneBusAway/maglev.git";
export const LEGACY_URL = "https://github.com/OneBusAway/onebusaway-application-modules.git";
export interface CreationOptions { apply?: boolean; prepare?: CheckoutRequest["prepare"] }
export interface CheckoutManagerDependencies extends CheckoutDependencies {
	core?: typeof checkoutCore;
}

/** Workflow destinations/options, with storage provisioning only for authorized missing targets. */
export class CheckoutManager {
	readonly storage: Storage;
	readonly dependencies: CheckoutManagerDependencies;

	constructor(storage = new Storage(), dependencies: CheckoutManagerDependencies = {}) {
		this.storage = storage;
		this.dependencies = dependencies;
	}

	get maglevPath(): string { return join(this.storage.checkoutRoot, "maglev"); }

	private async checkout(request: CheckoutRequest): Promise<CheckoutResult> {
		try {
			if (request.apply) {
				let missing = false;
				try { await lstat(request.destination); }
				catch (error) { if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error; missing = true; }
				if (missing) await this.storage.ensureDirectory(dirname(request.destination));
			}
			return await (this.dependencies.core ?? checkoutCore)(request, this.dependencies);
		} catch (error) {
			return { path: request.destination, url: request.url, outcome: "refused", ok: false, ready: false, errors: [String(error)] };
		}
	}

	async checkoutMaglev(options: { apply?: boolean; ref?: string } = {}) {
		const execute = this.dependencies.execute ?? executeCheckout;
		const git = (args: string[]) => execute("git", args);
		const details = { requestedRef: options.ref, cloned: false, branch: undefined as string | undefined,
			head: undefined as string | undefined, dirty: undefined as boolean | undefined, warnings: [] as string[] };
		const refused = (error: unknown) => ({ path: this.maglevPath, url: MAGLEV_URL, outcome: "refused" as const,
			ok: false, ready: false, errors: [String(error)], ...details });
		try {
			if (options.ref !== undefined && (!options.ref || options.ref.startsWith("-") || !(await git(["check-ref-format", "--allow-onelevel", options.ref])).ok)) {
				return refused("Invalid ref: use a branch, tag, full ref name, or commit SHA, not a revision expression or option.");
			}
			const inspect = async (path: string, fetched: boolean) => {
				const head = await git(["-C", path, "rev-parse", "--verify", "HEAD^{commit}"]);
				const status = await git(["-C", path, "status", "--porcelain", "--untracked-files=all"]);
				if (!head.ok || !status.ok) throw new Error(`Could not inspect HEAD or local changes: ${head.stderr} ${status.stderr}`);
				details.head = head.stdout.trim();
				details.dirty = Boolean(status.stdout.trim());
				const branch = await git(["-C", path, "symbolic-ref", "--short", "HEAD"]);
				details.branch = branch.ok ? branch.stdout.trim() : undefined;
				if (options.ref) {
					let wanted: string | undefined;
					for (const ref of fetched ? ["FETCH_HEAD"] : [options.ref, `refs/remotes/origin/${options.ref}`]) {
						const resolved = await git(["-C", path, "rev-parse", "--verify", "--end-of-options", `${ref}^{commit}`]);
						if (resolved.ok) { wanted = resolved.stdout.trim(); break; }
					}
					if (!wanted || wanted !== details.head) throw new Error(`Existing HEAD does not match locally resolved ref ${options.ref}; no fetch, branch switch, or reset was performed.`);
				}
			};
			const result = await this.checkout({ destination: this.maglevPath, url: MAGLEV_URL, apply: options.apply,
				...(options.ref ? { clone: { noCheckout: true } } : {}), prepare: async (staged) => {
					if (options.ref) {
						const fetch = await git(["-C", staged, "fetch", "--no-tags", "origin", options.ref]);
						if (!fetch.ok) throw new Error(`Could not fetch requested ref: ${fetch.stderr}`);
						const select = await git(["-C", staged, "checkout", "--detach", "FETCH_HEAD"]);
						if (!select.ok) throw new Error(`Could not check out requested ref: ${select.stderr}`);
					}
					await inspect(staged, Boolean(options.ref));
				} });
			if (result.outcome === "existing") {
				await inspect(result.path, false);
				details.warnings.push("Existing checkout preserved as-is; no fetch or update performed, so remote freshness is unknown.");
				if (details.dirty) details.warnings.push("Local changes are present and were preserved.");
			}
			if (result.outcome === "missing") details.warnings.push(`Checkout is missing. Set apply: true to clone ${options.ref ?? "the remote default branch"}; no files or network requests were made.`);
			details.cloned = result.outcome === "created";
			return { ...result, ...details };
		} catch (error) { return refused(error); }
	}

	checkoutBench(benchId: string, options: CreationOptions = {}) {
		if (!validBenchId(benchId)) throw new Error("Invalid Bench ID");
		return this.checkout({ destination: join(this.storage.checkoutRoot, benchId), url: MAGLEV_URL, clone: { backend: "gh" }, ...options });
	}

	checkoutCompanionRepo(repo: CompanionRepoInputName | string, options: CreationOptions = {}) {
		const definition = DEFINITIONS[repo as CompanionRepoInputName] ?? Object.values(DEFINITIONS).find((entry) => entry.url === repo);
		if (!definition) throw new Error(`Unknown companion repository: ${repo}`);
		return this.checkout({ destination: join(this.storage.companionRepoRoot, definition.name), url: definition.url, clone: { depth: 1 }, ...options });
	}

	checkoutLegacySource(version: string, options: CreationOptions = {}) {
		if (!/^\d+\.\d+\.\d+(?:[-.][a-zA-Z0-9]+)*$/.test(version)) throw new Error("Invalid legacy source version");
		return this.checkout({ destination: join(this.storage.legacySourceRoot, `oba-${version}`), url: LEGACY_URL,
			clone: { depth: 1, branch: `v${version}` }, ...options });
	}
}
