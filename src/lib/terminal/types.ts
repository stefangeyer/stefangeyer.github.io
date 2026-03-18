export const SUPPORTED_LOCALES = ['en', 'de'] as const;
export type Locale = (typeof SUPPORTED_LOCALES)[number];

export const THEME_OPTIONS = ['system', 'light', 'dark'] as const;
export type ThemeName = (typeof THEME_OPTIONS)[number];
export type ResolvedTheme = Exclude<ThemeName, 'system'>;

export const CONTENT_TEMPLATES = ['text', 'timeline', 'project', 'links', 'profile'] as const;
export type ContentTemplate = (typeof CONTENT_TEMPLATES)[number];

export type OutputTone = 'normal' | 'muted' | 'success' | 'error' | 'accent';
export type ExecutableName = 'tour' | 'projects' | 'contact';

export interface ContentLink {
	label: string;
	href: string;
	kind?: 'external' | 'email' | 'download';
}

export interface ContentFrontmatter {
	title: string;
	description: string;
	summary: string;
	template: ContentTemplate;
	order: number;
	tags: string[];
	links: ContentLink[];
}

export interface ContentDoc extends ContentFrontmatter {
	locale: Locale;
	path: string;
	name: string;
	directory: string;
	slug: string;
	body: string;
	html: string;
}

interface VfsNodeBase {
	name: string;
	path: string;
	order: number;
	kind: 'directory' | 'file' | 'executable';
}

export interface VfsDirectoryNode extends VfsNodeBase {
	kind: 'directory';
	children: string[];
	description?: string;
}

export interface VfsFileNode extends VfsNodeBase {
	kind: 'file';
	doc: ContentDoc;
	executable: false;
}

export interface VfsExecutableNode extends VfsNodeBase {
	kind: 'executable';
	command: string;
	description: string;
	executable: true;
	executableName: ExecutableName;
}

export type VfsNode = VfsDirectoryNode | VfsFileNode | VfsExecutableNode;

export interface FileListingEntry {
	name: string;
	path: string;
	kind: VfsNode['kind'];
	description?: string;
	executable: boolean;
}

export interface TerminalRuntime {
	locale: Locale;
	rootPath: string;
	docs: Map<string, ContentDoc>;
	nodes: Map<string, VfsNode>;
}

export interface InteractiveSession {
	executable: Exclude<ExecutableName, 'tour'>;
	step: number;
	prompt: string;
	placeholder?: string;
	options?: string[];
	context: Record<string, string>;
}

export interface TerminalSessionState {
	locale: Locale;
	theme: ThemeName;
	cwd: string;
	interactiveSession: InteractiveSession | null;
}

export type TerminalOutput =
	| {
			kind: 'text';
			text: string;
			tone?: OutputTone;
	  }
	| {
			kind: 'listing';
			path: string;
			entries: FileListingEntry[];
	  }
	| {
			kind: 'document';
			doc: ContentDoc;
	  };

export type CommandEffect =
	| { type: 'clear-history' }
	| { type: 'set-theme'; theme: ThemeName }
	| { type: 'set-locale'; locale: Locale }
	| { type: 'start-demo'; commands: string[] };

export interface CommandExecution {
	state: TerminalSessionState;
	outputs: TerminalOutput[];
	effects: CommandEffect[];
}

export type TerminalLine =
	| {
			id: string;
			cwd: string;
			type: 'input';
			text: string;
			source: 'demo' | 'user';
	  }
	| {
			id: string;
			type: 'output';
			output: TerminalOutput;
	  };
