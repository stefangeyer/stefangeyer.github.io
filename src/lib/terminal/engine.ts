import { getCopy } from './copy';
import { continueExecutable, startExecutable } from './executables';
import { getTerminalRuntime } from './content';
import { parseCommand } from './parser';
import { dirname, resolvePath } from './path';
import type {
	CommandExecution,
	FileListingEntry,
	Locale,
	TerminalRuntime,
	TerminalSessionState,
	ThemeName,
	VfsNode
} from './types';

export function createSessionState(locale: Locale, theme: ThemeName): TerminalSessionState {
	const runtime = getTerminalRuntime(locale);
	return {
		cwd: runtime.rootPath,
		interactiveSession: null,
		locale,
		theme
	};
}

export function executeCommand(
	runtime: TerminalRuntime,
	state: TerminalSessionState,
	input: string
): CommandExecution {
	const trimmed = input.trim();
	const copy = getCopy(runtime.locale);

	if (!trimmed) {
		return { effects: [], outputs: [], state };
	}

	if (state.interactiveSession) {
		if (trimmed.toLowerCase() === 'cancel') {
			return {
				effects: [],
				outputs: [{ kind: 'text', text: copy.cancelled, tone: 'muted' }],
				state: { ...state, interactiveSession: null }
			};
		}

		const result = continueExecutable(state.interactiveSession, trimmed, runtime);
		return {
			effects: result.effects ?? [],
			outputs: result.outputs,
			state: { ...state, interactiveSession: result.session ?? null }
		};
	}

	const parsed = parseCommand(trimmed);
	if (!parsed) {
		return { effects: [], outputs: [], state };
	}

	if (parsed.command.startsWith('.') || parsed.command.startsWith('/')) {
		return executePathCommand(runtime, state, parsed.command);
	}

	switch (parsed.command) {
		case 'help':
			return {
				effects: [],
				outputs: [{ kind: 'text', text: buildHelpText(runtime), tone: 'normal' }],
				state
			};
		case 'ls':
			return listDirectory(runtime, state, parsed.args[0]);
		case 'cd':
			return changeDirectory(runtime, state, parsed.args[0]);
		case 'pwd':
			return {
				effects: [],
				outputs: [{ kind: 'text', text: state.cwd, tone: 'muted' }],
				state
			};
		case 'cat':
			return readFile(runtime, state, parsed.args[0]);
		case 'clear':
			return {
				effects: [{ type: 'clear-history' }],
				outputs: [],
				state
			};
		case 'lang':
			return switchLocale(runtime, state, parsed.args[0]);
		case 'theme':
			return switchTheme(runtime, state, parsed.args[0]);
		default:
			return {
				effects: [],
				outputs: [{ kind: 'text', text: copy.commandNotFound(parsed.command), tone: 'error' }],
				state
			};
	}
}

function executePathCommand(
	runtime: TerminalRuntime,
	state: TerminalSessionState,
	target: string
): CommandExecution {
	const copy = getCopy(runtime.locale);
	const resolved = resolvePath(state.cwd, target);
	const node = runtime.nodes.get(resolved);

	if (!node) {
		return {
			effects: [],
			outputs: [{ kind: 'text', text: copy.noSuchFile(target), tone: 'error' }],
			state
		};
	}

	if (node.kind !== 'executable') {
		return {
			effects: [],
			outputs: [{ kind: 'text', text: copy.notExecutable(target), tone: 'error' }],
			state
		};
	}

	const result = startExecutable(node.executableName, runtime);
	return {
		effects: result.effects ?? [],
		outputs: result.outputs,
		state: {
			...state,
			interactiveSession: result.session ?? null
		}
	};
}

function listDirectory(
	runtime: TerminalRuntime,
	state: TerminalSessionState,
	target?: string
): CommandExecution {
	const copy = getCopy(runtime.locale);
	const resolved = resolvePath(state.cwd, target);
	const node = runtime.nodes.get(resolved);

	if (!node) {
		return {
			effects: [],
			outputs: [{ kind: 'text', text: copy.noSuchDirectory(target ?? resolved), tone: 'error' }],
			state
		};
	}

	if (node.kind !== 'directory') {
		return {
			effects: [],
			outputs: [{ kind: 'text', text: copy.notADirectory(target ?? resolved), tone: 'error' }],
			state
		};
	}

	const entries = node.children
		.map((childPath) => runtime.nodes.get(childPath))
		.filter((child): child is VfsNode => Boolean(child))
		.sort(compareNodes)
		.map<FileListingEntry>((child) => ({
			description:
				child.kind === 'directory'
					? child.description
					: child.kind === 'file'
						? child.doc.summary
						: child.description,
			executable: child.kind === 'executable',
			kind: child.kind,
			name: child.name,
			path: child.path
		}));

	return {
		effects: [],
		outputs: [{ kind: 'listing', entries, path: resolved }],
		state
	};
}

function changeDirectory(
	runtime: TerminalRuntime,
	state: TerminalSessionState,
	target?: string
): CommandExecution {
	const copy = getCopy(runtime.locale);
	const resolved = resolvePath(state.cwd, target ?? runtime.rootPath);
	const node = runtime.nodes.get(resolved);

	if (!node) {
		return {
			effects: [],
			outputs: [{ kind: 'text', text: copy.noSuchDirectory(target ?? resolved), tone: 'error' }],
			state
		};
	}

	if (node.kind !== 'directory') {
		return {
			effects: [],
			outputs: [{ kind: 'text', text: copy.notADirectory(target ?? resolved), tone: 'error' }],
			state
		};
	}

	return {
		effects: [],
		outputs: [{ kind: 'text', text: resolved, tone: 'muted' }],
		state: { ...state, cwd: resolved }
	};
}

function readFile(
	runtime: TerminalRuntime,
	state: TerminalSessionState,
	target?: string
): CommandExecution {
	const copy = getCopy(runtime.locale);

	if (!target) {
		return {
			effects: [],
			outputs: [{ kind: 'text', text: copy.invalidArguments('cat <file>'), tone: 'error' }],
			state
		};
	}

	const resolved = resolvePath(state.cwd, target);
	const node = runtime.nodes.get(resolved);

	if (!node) {
		return {
			effects: [],
			outputs: [{ kind: 'text', text: copy.noSuchFile(target), tone: 'error' }],
			state
		};
	}

	if (node.kind === 'directory') {
		return {
			effects: [],
			outputs: [{ kind: 'text', text: copy.notAFile(target), tone: 'error' }],
			state
		};
	}

	if (node.kind === 'executable') {
		return {
			effects: [],
			outputs: [{ kind: 'text', text: copy.notAFile(target), tone: 'error' }],
			state
		};
	}

	return {
		effects: [],
		outputs: [{ kind: 'document', doc: node.doc }],
		state
	};
}

function switchLocale(
	runtime: TerminalRuntime,
	state: TerminalSessionState,
	target?: string
): CommandExecution {
	const copy = getCopy(runtime.locale);
	if (target !== 'en' && target !== 'de') {
		return {
			effects: [],
			outputs: [{ kind: 'text', text: copy.invalidLocale, tone: 'error' }],
			state
		};
	}

	const nextRuntime = getTerminalRuntime(target);
	const nextCwd = nextRuntime.nodes.has(state.cwd) ? state.cwd : nextRuntime.rootPath;
	const outputs = [
		{
			kind: 'text' as const,
			text:
				nextCwd === state.cwd
					? getCopy(target).langChanged(target)
					: `${getCopy(target).langChanged(target)} ${getCopy(target).currentDirectoryNotFound}`,
			tone: 'success' as const
		}
	];

	return {
		effects: [{ type: 'set-locale', locale: target }],
		outputs,
		state: { ...state, cwd: nextCwd, interactiveSession: null, locale: target }
	};
}

function switchTheme(
	runtime: TerminalRuntime,
	state: TerminalSessionState,
	target?: string
): CommandExecution {
	const copy = getCopy(runtime.locale);
	if (target !== 'system' && target !== 'light' && target !== 'dark') {
		return {
			effects: [],
			outputs: [{ kind: 'text', text: copy.invalidTheme, tone: 'error' }],
			state
		};
	}

	return {
		effects: [{ type: 'set-theme', theme: target }],
		outputs: [{ kind: 'text', text: copy.themeChanged(target), tone: 'success' }],
		state: { ...state, theme: target }
	};
}

function compareNodes(left: VfsNode, right: VfsNode) {
	const rank = (node: VfsNode) => {
		if (node.kind === 'directory') return 0;
		if (node.kind === 'executable') return 1;
		return 2;
	};

	const kindRank = rank(left) - rank(right);
	if (kindRank !== 0) {
		return kindRank;
	}

	if (left.order !== right.order) {
		return left.order - right.order;
	}

	return left.name.localeCompare(right.name);
}

export function getParentDirectory(path: string) {
	return dirname(path);
}

function buildHelpText(runtime: TerminalRuntime) {
	const builtins = [
		{
			command: 'help',
			description: runtime.locale === 'de' ? 'Diese Hilfe anzeigen' : 'Show this command reference'
		},
		{
			command: 'ls [path]',
			description:
				runtime.locale === 'de'
					? 'Dateien und Verzeichnisse auflisten'
					: 'List files and directories'
		},
		{
			command: 'cd [path]',
			description: runtime.locale === 'de' ? 'Verzeichnis wechseln' : 'Change directory'
		},
		{
			command: 'pwd',
			description:
				runtime.locale === 'de' ? 'Aktuelles Verzeichnis anzeigen' : 'Print current directory'
		},
		{
			command: 'cat <file>',
			description: runtime.locale === 'de' ? 'Inhaltsdatei oeffnen' : 'Open a content file'
		},
		{
			command: 'clear',
			description: runtime.locale === 'de' ? 'Verlauf leeren' : 'Clear terminal history'
		},
		{
			command: 'lang <en|de>',
			description: runtime.locale === 'de' ? 'Sprache wechseln' : 'Switch content language'
		},
		{
			command: 'theme <system|light|dark>',
			description: runtime.locale === 'de' ? 'Theme wechseln' : 'Switch theme'
		}
	];

	const executables = [...runtime.nodes.values()]
		.filter((node): node is Extract<VfsNode, { kind: 'executable' }> => node.kind === 'executable')
		.sort(compareNodes)
		.map((node) => ({
			command: node.path.replace(`${runtime.rootPath}/`, './'),
			description: node.description
		}));

	const commandRows = [...builtins, ...executables].map(
		({ command, description }) => `  ${command.padEnd(28)} ${description}`
	);

	const startingPoints = ['cat readme.md', 'cat about/bio.md', 'ls projects', './bin/contact'];

	return [
		runtime.locale === 'de' ? 'Verfuegbare Befehle' : 'Available commands',
		'',
		...commandRows,
		'',
		runtime.locale === 'de' ? 'Gute Einstiege' : 'Suggested starting points',
		'',
		...startingPoints.map((command) => `  ${command}`)
	].join('\n');
}
