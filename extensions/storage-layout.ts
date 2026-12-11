import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path";

/** Pure lexical containment, not a symlink security boundary. */
export function scopedChild(scope: string, child: string): string {
	if (!child || isAbsolute(child) || child.includes("\0") || child.includes("\\")) throw new Error(`Invalid scoped child: ${child}`);
	const root = resolve(scope), path = resolve(root, child), rel = relative(root, path);
	if (!rel || rel === ".." || rel.startsWith(`..${sep}`) || isAbsolute(rel)) throw new Error(`Child escapes scope: ${child}`);
	return path;
}

export function resourceId(value: string, pattern: RegExp, label: string): string {
	if (!pattern.test(value)) throw new Error(`Invalid ${label}: ${value}`);
	return value;
}

// Root-independent transaction/checkout mechanics use these same path recipes.
export function lockPaths(file: string) {
	const directory = `${resolve(file)}.lock`;
	return { directory, owner: join(directory, "owner.json") };
}
export function temporarySibling(file: string, token: string): string {
	resourceId(token, /^[a-zA-Z0-9.-]+$/, "temporary token");
	return join(dirname(file), `${basename(file)}.${token}.tmp`);
}
export function checkoutStagingPrefix(destination: string): string { return join(dirname(destination), ".checkout-clone-"); }
export function stagedCheckout(staging: string): string { return scopedChild(staging, "checkout"); }
export function incompleteCheckoutMarker(checkout: string): string { return scopedChild(checkout, ".checkout-incomplete"); }
export function benchContextPath(directory: string, token: string): string {
	resourceId(token, /^[a-zA-Z0-9-]+$/, "context token");
	return scopedChild(directory, `context-${token}.md`);
}
