import { mkdir, stat } from "node:fs/promises";
import { join, resolve } from "node:path";
import { resolveMaintainerRoot } from "./identity.ts";

/** Path discovery is read-only. Only ensureDirectory provisions directories.
 * Ensure a managed parent, never the final repository destination.
 */
export class Storage {
	readonly root: string;
	readonly checkoutRoot: string;
	readonly companionRepoRoot: string;
	readonly legacySourceRoot: string;

	constructor(root = resolveMaintainerRoot()) {
		this.root = resolve(root);
		this.checkoutRoot = join(this.root, "checkouts");
		this.companionRepoRoot = join(this.root, "companion-repos");
		this.legacySourceRoot = join(this.root, "runtimes", "source");
	}

	async ensureDirectory(directory: string): Promise<void> {
		if (![this.checkoutRoot, this.companionRepoRoot, this.legacySourceRoot].includes(directory)) {
			throw new Error(`Not a managed repository parent: ${directory}`);
		}
		try {
			await mkdir(directory, { recursive: true });
			if (!(await stat(directory)).isDirectory()) throw new Error("not a directory");
		} catch (error) {
			throw new Error(`Could not provision managed directory ${directory}: ${String(error)}`);
		}
	}
}
