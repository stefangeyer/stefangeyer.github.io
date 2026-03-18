const ROOT_PATH = '/';

export function dirname(path: string): string {
	if (path === ROOT_PATH) {
		return ROOT_PATH;
	}

	const parts = splitPath(path);
	parts.pop();
	return parts.length === 0 ? ROOT_PATH : `/${parts.join('/')}`;
}

export function basename(path: string): string {
	if (path === ROOT_PATH) {
		return ROOT_PATH;
	}

	const parts = splitPath(path);
	return parts.at(-1) ?? ROOT_PATH;
}

export function isAbsolutePath(path: string): boolean {
	return path.startsWith(ROOT_PATH);
}

export function normalizePath(path: string): string {
	const parts = splitPath(path);
	return parts.length === 0 ? ROOT_PATH : `/${parts.join('/')}`;
}

export function resolvePath(cwd: string, target?: string): string {
	if (!target || target === '.') {
		return normalizePath(cwd);
	}

	const base = isAbsolutePath(target) ? target : `${normalizePath(cwd)}/${target}`;
	return normalizePath(base);
}

function splitPath(path: string): string[] {
	return path
		.split('/')
		.filter(Boolean)
		.reduce<string[]>((parts, segment) => {
			if (segment === '.') {
				return parts;
			}

			if (segment === '..') {
				parts.pop();
				return parts;
			}

			parts.push(segment);
			return parts;
		}, []);
}
