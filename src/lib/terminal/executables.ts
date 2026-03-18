import { getCopy, getExecutableIntro } from './copy';
import type {
	CommandEffect,
	ExecutableName,
	InteractiveSession,
	Locale,
	TerminalOutput,
	TerminalRuntime
} from './types';

type ExecutableNodeDefinition = {
	name: ExecutableName;
	path: string;
	order: number;
	summary: Record<Locale, string>;
	description: Record<Locale, string>;
};

interface ExecutableResponse {
	outputs: TerminalOutput[];
	effects?: CommandEffect[];
	session?: InteractiveSession | null;
}

const executableDefinitions: ExecutableNodeDefinition[] = [
	{
		name: 'tour',
		path: '/home/stefan/bin/tour',
		order: 10,
		summary: {
			en: 'Replay the guided shell tour.',
			de: 'Fuehrt erneut durch die Shell.'
		},
		description: {
			en: 'Autoplays a short guided walkthrough of the site.',
			de: 'Startet eine kurze gefuehrte Tour durch die Seite.'
		}
	},
	{
		name: 'contact',
		path: '/home/stefan/bin/contact',
		order: 20,
		summary: {
			en: 'Recommend the best contact path based on intent.',
			de: 'Empfiehlt den besten Kontaktweg je nach Anliegen.'
		},
		description: {
			en: 'Interactive contact helper with channel suggestions.',
			de: 'Interaktive Kontakt-Hilfe mit Kanalvorschlaegen.'
		}
	}
];

const contactIntents = new Set(['hire', 'collaborate', 'chat']);
const contactChannels = new Set(['email', 'linkedin', 'github']);

export function getExecutableNodes(locale: Locale) {
	return executableDefinitions.map((definition) => ({
		command: definition.path,
		description: definition.description[locale],
		executable: true as const,
		executableName: definition.name,
		kind: 'executable' as const,
		name: definition.path.split('/').at(-1) ?? definition.name,
		order: definition.order,
		path: definition.path,
		summary: definition.summary[locale]
	}));
}

export function startExecutable(
	executable: ExecutableName,
	runtime: TerminalRuntime
): ExecutableResponse {
	const copy = getCopy(runtime.locale);
	const intro = getExecutableIntro(runtime.locale, executable);

	if (executable === 'tour') {
		return {
			outputs: [{ kind: 'text', text: intro, tone: 'accent' }],
			effects: [
				{
					type: 'start-demo',
					commands: [
						'help',
						'ls',
						'cat about/bio.md',
						'ls projects',
					]
				}
			]
		};
	}

	return {
		outputs: [
			{ kind: 'text', text: intro, tone: 'accent' },
			{ kind: 'text', text: copy.contactIntentPrompt, tone: 'normal' }
		],
		session: {
			context: {},
			executable: 'contact',
			options: [...contactIntents],
			placeholder: 'hire',
			prompt: copy.contactIntentPrompt,
			step: 0
		}
	};
}

export function continueExecutable(
	session: InteractiveSession,
	input: string,
	runtime: TerminalRuntime
): ExecutableResponse {
	const reply = input.trim().toLowerCase();
	const copy = getCopy(runtime.locale);

	if (session.step === 0) {
		if (!contactIntents.has(reply)) {
			return {
				outputs: [{ kind: 'text', text: copy.contactIntentPrompt, tone: 'error' }],
				session: { ...session, prompt: copy.contactIntentPrompt }
			};
		}

		return {
			outputs: [{ kind: 'text', text: copy.contactChannelPrompt, tone: 'normal' }],
			session: {
				...session,
				context: { ...session.context, intent: reply },
				options: [...contactChannels],
				placeholder: 'email',
				prompt: copy.contactChannelPrompt,
				step: 1
			}
		};
	}

	if (!contactChannels.has(reply)) {
		return {
			outputs: [{ kind: 'text', text: copy.contactChannelPrompt, tone: 'error' }],
			session: { ...session, prompt: copy.contactChannelPrompt }
		};
	}

	const channels = runtime.docs.get('/home/stefan/contact/channels.md');
	const intent = session.context.intent ?? 'chat';
	const outputs: TerminalOutput[] = [
		{ kind: 'text', text: copy.contactResult(intent, reply), tone: 'success' }
	];

	if (channels) {
		outputs.push({ kind: 'document', doc: channels });
	}

	return {
		outputs,
		session: null
	};
}
