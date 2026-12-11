/** Source-level guardrails, not a parser or protection against obfuscated code. */
export function shellFilesystemBypasses(source: string): string[] {
	const commands = "mkdir|rmdir|rm|cp|mv|touch|chmod|chown|install|cat|stat|readlink|realpath|test|find|ls";
	const invocation = new RegExp(`(?:\\b(?:exec(?:File)?(?:Sync|Async)?|spawn(?:Sync)?|runText|runJson|run|execute|commandSucceeds)\\s*\\(\\s*(?:\\[\\s*)?)[\"'\u0060](?:\\/(?:usr\\/)?bin\\/)?(?:${commands})(?=[\"'\u0060\\s])`, "g");
	// Also catches literal shell -c payloads and simple command strings. Exact
	// command-name literals alone are allowed in filesystem interface type Picks.
	const payload = new RegExp(`[\"'\u0060](?:\\/(?:usr\\/)?bin\\/)?(?:${commands})[ \\t]+[^\"'\u0060\\n]+[\"'\u0060]`, "g");
	const redirect = /\b(?:exec(?:Sync)?|runText)\s*\(\s*(["'`])[^\n]*?\s[<>]\s[^\n]*?\1/g;
	return [...source.matchAll(invocation), ...source.matchAll(payload), ...source.matchAll(redirect)].map(match => match[0]);
}

export function filesystemImports(source: string): string[] {
	return [...source.matchAll(/(?:\bfrom\s*|\bimport\s*(?:\(\s*)?|\brequire\s*\(\s*)(["'])(?:node:)?fs(?:\/promises)?\1/g)].map(match => match[0]);
}

export function managedLayoutRecipes(source: string): string[] {
	const directories = "state|checkouts|benches|companion-repos|runtimes|pending-work|scripts|plans";
	const files = "github-snapshot\\.json|decisions\\.json|pending-work\\.json|bench\\.json|contribution\\.md|runtime\\.json|compose\\.json|\\.checkout-incomplete|\\.checkout-clone-";
	const calls = new RegExp(`\\b(?:join|resolve)\\s*\\([^;\\n]*?[\"'](?:${directories}|${files})[\"']`, "g");
	const literals = new RegExp(`[\"'](?:\\/(?:[^\"'\\n]+\\/)*|)(?:${directories})\\/[^\"'\\n]*[\"']`, "g");
	return [...source.matchAll(calls), ...source.matchAll(literals)].map(match => match[0]);
}
