import { marked } from 'marked';
import { basename, dirname } from './path';
import { getExecutableNodes } from './executables';
import type {
	ContentLink,
	ContentDoc,
	ContentFrontmatter,
	Locale,
	TerminalRuntime,
	VfsDirectoryNode,
	VfsNode
} from './types';

type RawContentModuleMap = Record<string, string>;

const ROOT_PATH = '/home/stefan';
const REQUIRED_PATHS = [
	'/home/stefan/readme.md',
	'/home/stefan/about/bio.md',
	'/home/stefan/career/experience.md',
	'/home/stefan/career/education.md',
	'/home/stefan/projects/terminal-portfolio.md',
	'/home/stefan/projects/huecontrol.md',
	'/home/stefan/lab/uses.md',
	'/home/stefan/contact/channels.md',
	'/home/stefan/bin/tour',
	'/home/stefan/bin/projects',
	'/home/stefan/bin/contact'
] as const;

const contentModulesByLocale: Record<Locale, RawContentModuleMap> = {
	en: import.meta.glob('/src/content/en/**/*.md', {
		eager: true,
		import: 'default',
		query: '?raw'
	}) as RawContentModuleMap,
	de: import.meta.glob('/src/content/de/**/*.md', {
		eager: true,
		import: 'default',
		query: '?raw'
	}) as RawContentModuleMap
};

const runtimeCache = new Map<Locale, TerminalRuntime>();

marked.setOptions({ breaks: true, gfm: true });

export function getTerminalRuntime(locale: Locale): TerminalRuntime {
	const cached = runtimeCache.get(locale);
	if (cached) {
		return cached;
	}

	const docs = readDocuments(locale);
	const nodes = new Map<string, VfsNode>();

	ensureDirectory(nodes, '/');
	ensureDirectory(nodes, '/home');
	ensureDirectory(nodes, ROOT_PATH);

	for (const doc of docs) {
		ensureDirectory(nodes, dirname(doc.path));
		nodes.set(doc.path, {
			doc,
			executable: false,
			kind: 'file',
			name: doc.name,
			order: doc.order,
			path: doc.path
		});
		addChild(nodes, dirname(doc.path), doc.path);
	}

	for (const executable of getExecutableNodes(locale)) {
		ensureDirectory(nodes, dirname(executable.path), 90);
		nodes.set(executable.path, executable);
		addChild(nodes, dirname(executable.path), executable.path);
	}

	const runtime: TerminalRuntime = {
		docs: new Map(docs.map((doc) => [doc.path, doc])),
		locale,
		nodes,
		rootPath: ROOT_PATH
	};

	runtimeCache.set(locale, runtime);
	return runtime;
}

export function listRequiredContentPaths() {
	return [...REQUIRED_PATHS];
}

export function validateContentTree(runtime: TerminalRuntime): string[] {
	return REQUIRED_PATHS.filter((path) => !runtime.nodes.has(path));
}

function readDocuments(locale: Locale): ContentDoc[] {
	return Object.entries(contentModulesByLocale[locale])
		.map(([modulePath, raw]) => parseDocument(locale, modulePath, raw))
		.sort((left, right) => left.path.localeCompare(right.path));
}

function parseDocument(locale: Locale, modulePath: string, raw: string): ContentDoc {
	const virtualPath = modulePath.replace(`/src/content/${locale}`, '').replace(/\\/g, '/');
	const { content, data } = parseFrontmatter(raw);
	const frontmatter = normalizeFrontmatter(data, virtualPath);

	return {
		...frontmatter,
		body: content.trim(),
		directory: dirname(virtualPath),
		html: marked.parse(content.trim()) as string,
		locale,
		name: basename(virtualPath),
		path: virtualPath,
		slug: virtualPath.slice(ROOT_PATH.length + 1).replace(/\.md$/u, '')
	};
}

function normalizeFrontmatter(data: Record<string, unknown>, path: string): ContentFrontmatter {
	const links: ContentLink[] = Array.isArray(data.links)
		? data.links
				.map((entry) => {
					if (!entry || typeof entry !== 'object') {
						return null;
					}

					const candidate = entry as Record<string, unknown>;
					const label = readString(candidate.label, `Missing link label in ${path}`);
					const href = readString(candidate.href, `Missing link href in ${path}`);
					const kind = readLinkKind(candidate.kind);
					return { href, kind, label };
				})
				.filter((entry): entry is NonNullable<typeof entry> => entry !== null)
		: [];

	return {
		description: readString(data.description, `Missing description in ${path}`),
		links,
		order: typeof data.order === 'number' ? data.order : 999,
		summary: readString(data.summary, `Missing summary in ${path}`),
		tags: Array.isArray(data.tags)
			? data.tags.filter((tag): tag is string => typeof tag === 'string')
			: [],
		template: readTemplate(data.template, path),
		title: readString(data.title, `Missing title in ${path}`)
	};
}

function readString(value: unknown, errorMessage: string): string {
	if (typeof value !== 'string' || value.trim().length === 0) {
		throw new Error(errorMessage);
	}

	return value.trim();
}

function readTemplate(value: unknown, path: string): ContentFrontmatter['template'] {
	if (
		value === 'text' ||
		value === 'timeline' ||
		value === 'project' ||
		value === 'links' ||
		value === 'profile'
	) {
		return value;
	}

	throw new Error(`Invalid template in ${path}`);
}

function readLinkKind(value: unknown): ContentLink['kind'] {
	if (value === 'external' || value === 'email' || value === 'download') {
		return value;
	}

	return undefined;
}

function parseFrontmatter(raw: string): { data: Record<string, unknown>; content: string } {
	const lines = raw.replace(/\r\n/g, '\n').split('\n');
	if (lines[0] !== '---') {
		return { content: raw.trim(), data: {} };
	}

	let closingIndex = -1;
	for (let index = 1; index < lines.length; index += 1) {
		if (lines[index] === '---') {
			closingIndex = index;
			break;
		}
	}

	if (closingIndex === -1) {
		throw new Error('Missing closing frontmatter delimiter.');
	}

	const frontmatterLines = lines.slice(1, closingIndex);
	const content = lines
		.slice(closingIndex + 1)
		.join('\n')
		.trim();
	const data: Record<string, unknown> = {};

	for (let index = 0; index < frontmatterLines.length; index += 1) {
		const line = frontmatterLines[index];
		if (!line.trim()) {
			continue;
		}

		const separatorIndex = line.indexOf(':');
		if (separatorIndex === -1) {
			continue;
		}

		const key = line.slice(0, separatorIndex).trim();
		const value = line.slice(separatorIndex + 1).trim();

		if (key === 'tags') {
			const tags: string[] = [];
			if (value === '[]') {
				data[key] = tags;
				continue;
			}

			while (frontmatterLines[index + 1]?.trim().startsWith('- ')) {
				index += 1;
				tags.push(frontmatterLines[index].trim().slice(2).trim());
			}

			data[key] = tags;
			continue;
		}

		if (key === 'links') {
			const links: ContentLink[] = [];
			if (value === '[]') {
				data[key] = links;
				continue;
			}

			while (frontmatterLines[index + 1]?.trim().startsWith('- ')) {
				index += 1;
				const itemLine = frontmatterLines[index].trim().slice(2).trim();
				const link = parseObjectLine(itemLine);

				while (frontmatterLines[index + 1]?.startsWith('    ')) {
					index += 1;
					Object.assign(link, parseObjectLine(frontmatterLines[index].trim()));
				}

				links.push({
					href: String(link.href ?? ''),
					kind: readLinkKind(link.kind),
					label: String(link.label ?? '')
				});
			}

			data[key] = links;
			continue;
		}

		data[key] = parseScalar(value);
	}

	return { content, data };
}

function parseObjectLine(line: string): Record<string, unknown> {
	const separatorIndex = line.indexOf(':');
	if (separatorIndex === -1) {
		return {};
	}

	const key = line.slice(0, separatorIndex).trim();
	const value = line.slice(separatorIndex + 1).trim();
	return { [key]: parseScalar(value) };
}

function parseScalar(value: string): number | string {
	if (/^-?\d+$/u.test(value)) {
		return Number(value);
	}

	return value;
}

function ensureDirectory(nodes: Map<string, VfsNode>, path: string, order = 100) {
	if (nodes.has(path)) {
		return;
	}

	nodes.set(path, {
		children: [],
		description: path === ROOT_PATH ? 'Personal shell root' : undefined,
		kind: 'directory',
		name: basename(path),
		order,
		path
	} satisfies VfsDirectoryNode);

	if (path !== '/' && path !== '/home') {
		const parentPath = dirname(path);
		ensureDirectory(nodes, parentPath);
		addChild(nodes, parentPath, path);
	}
}

function addChild(nodes: Map<string, VfsNode>, parentPath: string, childPath: string) {
	const parent = nodes.get(parentPath);
	if (!parent || parent.kind !== 'directory') {
		return;
	}

	if (!parent.children.includes(childPath)) {
		parent.children.push(childPath);
	}
}
