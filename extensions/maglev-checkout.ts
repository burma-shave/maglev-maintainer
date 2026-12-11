import { dirname, join, resolve } from "node:path";
import { CheckoutManager } from "./checkout-manager.ts";
import { Storage } from "./storage.ts";
import type { ExecutionResult } from "./checkout-core.ts";

export interface MaglevCheckoutInput { apply?: boolean; ref?: string }
export interface MaglevCheckoutOptions {
	checkoutDir: string;
	runGit?: (args: string[]) => Promise<ExecutionResult>;
	manager?: Pick<CheckoutManager, "checkoutMaglev">;
}

export function maglevCheckoutPath(options: Pick<MaglevCheckoutOptions, "checkoutDir">): string {
	return resolve(join(options.checkoutDir, "maglev"));
}

export function isMaglevOrigin(url: string): boolean {
	return /^(?:https?:\/\/github\.com\/|git:\/\/github\.com\/|git@github\.com:|ssh:\/\/git@github\.com\/)onebusaway\/maglev(?:\.git)?\/?$/i.test(url.trim());
}

/** Thin compatibility adapter; creation and standalone policy belong to the manager. */
export async function resolveMaglevCheckout(input: MaglevCheckoutInput, options: MaglevCheckoutOptions) {
	for (const key of Object.keys(input)) {
		if (!["apply", "ref"].includes(key)) throw new Error(`Unsupported maglev_checkout argument: ${key}`);
	}
	const manager = options.manager ?? new CheckoutManager(new Storage(dirname(options.checkoutDir)),
		options.runGit ? { execute: (_command, args) => options.runGit!(args) } : {});
	return manager.checkoutMaglev(input);
}

export function formatMaglevCheckout(result: Awaited<ReturnType<typeof resolveMaglevCheckout>>): string {
	return [
		`Maglev checkout: ${result.path}`,
		`State: ${result.ready ? result.cloned ? "cloned" : "existing" : result.ok ? "planned (not applied)" : "refused"}`,
		result.head ? `Revision: ${result.head} (${result.branch ?? "detached HEAD"})` : undefined,
		...result.warnings.map((message) => `Warning: ${message}`),
		...result.errors.map((message) => `Error: ${message}`),
	].filter(Boolean).join("\n");
}
