import { nativeFilesystem, type StorageFilesystem } from "./storage-filesystem.ts";
import { join, resolve } from "node:path";
import { resolveMaintainerRoot } from "./identity.ts";
import { ALL_COMPANION_REPOS } from "./companion-definitions.ts";
import { resourceId, scopedChild, benchContextPath } from "./storage-layout.ts";
export { scopedChild, lockPaths, temporarySibling, checkoutStagingPrefix, stagedCheckout, incompleteCheckoutMarker, benchContextPath } from "./storage-layout.ts";

/** Path discovery is read-only. Only ensureDirectory provisions directories.
 * Ensure a managed parent, never the final repository destination.
 */
export class Storage {
	readonly root: string;
	readonly checkoutRoot: string;
	readonly companionRepoRoot: string;
	readonly legacySourceRoot: string;
	readonly stateDir: string;
	readonly snapshotFile: string;
	readonly decisionsFile: string;
	readonly pendingWorkFile: string;
	readonly policyProgressFile: string;
	readonly benchStateDir: string;
	readonly pendingContextDir: string;
	readonly runtimeDir: string;
	readonly scriptsDir: string;
	readonly plansDir: string;

	readonly fs: Readonly<StorageFilesystem>;

	constructor(root = resolveMaintainerRoot(), fs: Readonly<StorageFilesystem> = nativeFilesystem) {
		this.fs = fs;
		this.root = resolve(root);
		this.checkoutRoot = join(this.root, "checkouts");
		this.companionRepoRoot = join(this.root, "companion-repos");
		this.runtimeDir = join(this.root, "runtimes");
		this.legacySourceRoot = join(this.runtimeDir, "source");
		this.stateDir = join(this.root, "state");
		this.snapshotFile = join(this.stateDir, "github-snapshot.json");
		this.decisionsFile = join(this.stateDir, "decisions.json");
		this.pendingWorkFile = join(this.stateDir, "pending-work.json");
		this.policyProgressFile = join(this.stateDir, "policy-progress.json");
		this.benchStateDir = join(this.root, "benches");
		this.pendingContextDir = join(this.root, "pending-work", "context");
		this.scriptsDir = join(this.root, "scripts");
		this.plansDir = join(this.root, "plans");
	}

	get maglevPath(): string { return join(this.checkoutRoot, "maglev"); }
	bench(id: string) {
		resourceId(id, /^(?:pr-[1-9]\d*|branch-[a-z0-9][a-z0-9-]*-[a-f0-9]{12})$/, "Bench ID");
		const directory = scopedChild(this.benchStateDir, id);
		return { directory, checkout: join(this.checkoutRoot, id), definition: join(directory, "bench.json"), reports: join(directory, "reports") };
	}
	benchContext(id: string, token: string): string { return benchContextPath(this.bench(id).directory, token); }
	companion(name: string): string {
		if (!ALL_COMPANION_REPOS.includes(name as typeof ALL_COMPANION_REPOS[number])) throw new Error(`Invalid canonical companion: ${name}`);
		return scopedChild(this.companionRepoRoot, name);
	}
	legacySource(version: string): string {
		resourceId(version, /^\d+\.\d+\.\d+(?:[-.][a-zA-Z0-9]+)*$/, "legacy source version");
		return scopedChild(this.legacySourceRoot, `oba-${version}`);
	}
	contribution(id: string) {
		resourceId(id, /^contribution-[a-f0-9-]{36}$/, "contribution ID");
		const directory = scopedChild(this.pendingContextDir, id);
		return { directory, note: join(directory, "contribution.md") };
	}
	runtime(id: string) {
		resourceId(id, /^(?:legacy|maglev-[a-f0-9]{12})$/, "runtime ID");
		const directory = scopedChild(this.runtimeDir, id);
		return { directory, manifest: join(directory, "runtime.json"), compose: join(directory, "compose.json"), config: join(directory, "config.json"), log: join(directory, "runtime.log") };
	}

	async ensureDirectory(directory: string): Promise<void> {
		if (![this.checkoutRoot, this.companionRepoRoot, this.legacySourceRoot].includes(directory)) {
			throw new Error(`Not a managed repository parent: ${directory}`);
		}
		try {
			await this.fs.mkdir(directory, { recursive: true });
			if (!(await this.fs.stat(directory)).isDirectory()) throw new Error("not a directory");
		} catch (error) {
			throw new Error(`Could not provision managed directory ${directory}: ${String(error)}`);
		}
	}
}
