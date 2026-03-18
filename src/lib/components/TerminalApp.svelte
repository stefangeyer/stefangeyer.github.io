<script lang="ts">
	import { onMount, tick } from 'svelte';
	import OutputRenderer from './OutputRenderer.svelte';
	import Prompt from './Prompt.svelte';
	import TypewriterLine from './TypewriterLine.svelte';
	import { getCopy } from '$lib/terminal/copy';
	import { getTerminalRuntime } from '$lib/terminal/content';
	import { createSessionState, executeCommand } from '$lib/terminal/engine';
	import type {
		CommandEffect,
		Locale,
		ResolvedTheme,
		TerminalLine,
		TerminalSessionState,
		ThemeName
	} from '$lib/terminal/types';

	const DEFAULT_LOCALE: Locale = 'en';
	const DEFAULT_THEME: ThemeName = 'system';
	const INTRO_COMMANDS = ['help', 'ls', 'cat about/bio.md', './bin/projects'];
	const STORAGE_KEYS = {
		locale: 'stefangeyer.terminal.locale',
		theme: 'stefangeyer.terminal.theme'
	} as const;

	let {
		autoplay = true,
		introCommands = INTRO_COMMANDS,
		typeSpeed = 26,
		terminalHeight = '72vh'
	} = $props<{
		autoplay?: boolean;
		introCommands?: string[];
		typeSpeed?: number;
		terminalHeight?: string;
	}>();

	let runtime = $state(getTerminalRuntime(DEFAULT_LOCALE));
	let session = $state<TerminalSessionState>(createSessionState(DEFAULT_LOCALE, DEFAULT_THEME));
	let lines = $state<TerminalLine[]>([]);
	let command = $state('');
	let resolvedTheme = $state<ResolvedTheme>('dark');
	let activeDemoCommand = $state('');
	let demoRunning = $state(false);

	let inputElement: HTMLInputElement | null = null;
	let historyElement: HTMLDivElement | null = null;
	let mediaQuery: MediaQueryList | null = null;
	let demoResolver: (() => void) | null = null;
	let isPinnedToBottom = $state(true);
	let lineId = 0;
	let demoSequenceId = 0;

	function currentCopy() {
		return getCopy(session.locale);
	}

	function nextLineId(prefix: string) {
		lineId += 1;
		return `${prefix}-${lineId}`;
	}

	function commandHints() {
		if (session.interactiveSession?.options?.length) {
			return session.interactiveSession.options;
		}

		return ['cat readme.md', 'ls projects', './bin/projects', './bin/contact', 'lang de'];
	}

	function shellMeta() {
		return [
			{ label: session.locale.toUpperCase(), value: 'locale' },
			{ label: session.theme.toUpperCase(), value: 'theme' },
			{ label: runtime.rootPath.replace('/home/', ''), value: 'root' }
		];
	}

	function resolveTheme(theme: ThemeName): ResolvedTheme {
		if (theme === 'light' || theme === 'dark') {
			return theme;
		}

		return mediaQuery?.matches ? 'dark' : 'light';
	}

	function applyTheme(theme: ThemeName) {
		resolvedTheme = resolveTheme(theme);
		session = { ...session, theme };
		window.localStorage.setItem(STORAGE_KEYS.theme, theme);
		document.documentElement.dataset.theme = resolvedTheme;
	}

	function applyLocale(locale: Locale) {
		runtime = getTerminalRuntime(locale);
		session = { ...session, locale };
		window.localStorage.setItem(STORAGE_KEYS.locale, locale);
	}

	function interruptDemo() {
		if (!demoRunning && !activeDemoCommand) {
			return;
		}

		demoSequenceId += 1;
		demoRunning = false;
		activeDemoCommand = '';
		demoResolver?.();
		demoResolver = null;
	}

	function isNearBottom(element: HTMLDivElement) {
		return element.scrollHeight - element.clientHeight - element.scrollTop <= 24;
	}

	function handleHistoryScroll() {
		if (!historyElement) {
			return;
		}

		isPinnedToBottom = isNearBottom(historyElement);
	}

	async function scrollToBottom(force = false) {
		await tick();
		if (!historyElement || (!force && !isPinnedToBottom)) {
			return;
		}

		historyElement.scrollTop = historyElement.scrollHeight;
		isPinnedToBottom = true;
	}

	async function appendOutputs() {
		await scrollToBottom();
	}

	async function handleEffects(effects: CommandEffect[]) {
		for (const effect of effects) {
			if (effect.type === 'clear-history') {
				lines = [];
				continue;
			}

			if (effect.type === 'set-theme') {
				applyTheme(effect.theme);
				continue;
			}

			if (effect.type === 'set-locale') {
				applyLocale(effect.locale);
				continue;
			}

			if (effect.type === 'start-demo') {
				void startDemo(effect.commands);
			}
		}
	}

	async function runCommand(text: string, source: 'demo' | 'user') {
		lines = [...lines, { cwd: session.cwd, id: nextLineId('input'), source, text, type: 'input' }];
		const result = executeCommand(runtime, session, text);
		session = result.state;

		for (const output of result.outputs) {
			lines = [...lines, { id: nextLineId('output'), output, type: 'output' }];
		}

		await handleEffects(result.effects);
		await appendOutputs();
	}

	async function startDemo(commands: string[]) {
		interruptDemo();
		const token = demoSequenceId + 1;
		demoSequenceId = token;
		demoRunning = true;
		command = '';

		for (const nextCommand of commands) {
			if (token !== demoSequenceId) {
				demoRunning = false;
				return;
			}

			activeDemoCommand = nextCommand;
			await scrollToBottom();

			await new Promise<void>((resolve) => {
				demoResolver = resolve;
			});

			if (token !== demoSequenceId) {
				demoRunning = false;
				return;
			}

			await new Promise((resolve) => setTimeout(resolve, 240));
		}

		demoRunning = false;
		activeDemoCommand = '';
		inputElement?.focus();
	}

	async function finishDemoLine() {
		if (!activeDemoCommand) {
			demoResolver?.();
			demoResolver = null;
			return;
		}

		const commandText = activeDemoCommand;
		activeDemoCommand = '';
		await runCommand(commandText, 'demo');
		demoResolver?.();
		demoResolver = null;
	}

	async function submitCommand() {
		const nextCommand = command.trim();
		if (!nextCommand) {
			return;
		}

		interruptDemo();
		command = '';
		await runCommand(nextCommand, 'user');
		inputElement?.focus();
	}

	async function useHint(value: string) {
		interruptDemo();
		command = value;
		await submitCommand();
	}

	function handleInputFocus() {
		interruptDemo();
	}

	function handleInputKeydown(event: KeyboardEvent) {
		if (event.key === 'Enter') {
			event.preventDefault();
			void submitCommand();
			return;
		}

		if (event.key === 'Escape' && session.interactiveSession) {
			command = 'cancel';
			return;
		}

		if (event.key.length === 1 || event.key === 'Backspace' || event.key === 'Delete') {
			interruptDemo();
		}
	}

	onMount(() => {
		mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
		const savedLocale = window.localStorage.getItem(STORAGE_KEYS.locale);
		const savedTheme = window.localStorage.getItem(STORAGE_KEYS.theme);
		const locale = savedLocale === 'de' || savedLocale === 'en' ? savedLocale : DEFAULT_LOCALE;
		const theme =
			savedTheme === 'light' || savedTheme === 'dark' || savedTheme === 'system'
				? savedTheme
				: DEFAULT_THEME;

		runtime = getTerminalRuntime(locale);
		session = createSessionState(locale, theme);
		applyTheme(theme);
		applyLocale(locale);
		if (autoplay) {
			void startDemo(introCommands);
		} else {
			inputElement?.focus();
		}
		void scrollToBottom(true);

		const handleSchemeChange = () => {
			if (session.theme === 'system') {
				resolvedTheme = resolveTheme('system');
				document.documentElement.dataset.theme = resolvedTheme;
			}
		};

		mediaQuery.addEventListener('change', handleSchemeChange);

		return () => {
			mediaQuery?.removeEventListener('change', handleSchemeChange);
			interruptDemo();
		};
	});
</script>

<section
	class={`relative min-h-screen overflow-hidden px-4 py-5 font-mono sm:px-6 sm:py-8 lg:px-10 ${
		resolvedTheme === 'dark' ? 'bg-stone-950 text-stone-100' : 'bg-amber-50 text-stone-900'
	}`}
>
	<div
		aria-hidden="true"
		class={`pointer-events-none absolute inset-0 ${
			resolvedTheme === 'dark'
				? 'bg-[radial-gradient(circle_at_15%_18%,rgba(34,211,238,0.18),transparent_28%),radial-gradient(circle_at_84%_6%,rgba(245,158,11,0.16),transparent_24%),linear-gradient(180deg,#0c0a09_0%,#09090b_100%)]'
				: 'bg-[radial-gradient(circle_at_15%_18%,rgba(14,165,233,0.14),transparent_28%),radial-gradient(circle_at_84%_6%,rgba(245,158,11,0.14),transparent_24%),linear-gradient(180deg,#fffbeb_0%,#fff7ed_100%)]'
		}`}
	></div>
	<div
		aria-hidden="true"
		class={`pointer-events-none absolute top-16 left-[10%] h-48 w-48 rounded-full blur-3xl ${
			resolvedTheme === 'dark' ? 'bg-cyan-400/10' : 'bg-sky-300/20'
		}`}
	></div>
	<div
		aria-hidden="true"
		class={`pointer-events-none absolute right-[8%] bottom-10 h-56 w-56 rounded-full blur-3xl ${
			resolvedTheme === 'dark' ? 'bg-amber-400/10' : 'bg-amber-300/25'
		}`}
	></div>

	<div class="relative mx-auto grid max-w-7xl gap-6">
		<header class="grid items-end gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
			<div>
				<p
					class={`mb-2 text-xs tracking-[0.18em] uppercase ${
						resolvedTheme === 'dark' ? 'text-stone-400' : 'text-stone-500'
					}`}
				>
					STEFAN GEYER
				</p>
				<h1
					class="max-w-[13ch] font-sans text-[clamp(2.3rem,5vw,4.8rem)] leading-[0.95] font-bold tracking-tight"
				>
					Terminal portfolio, rebuilt for SvelteKit.
				</h1>
			</div>

			<p
				class={`max-w-[42ch] text-base leading-7 lg:justify-self-end ${
					resolvedTheme === 'dark' ? 'text-stone-400' : 'text-stone-500'
				}`}
			>
				A small command line for profile, projects, and contact. The guided demo is interruptible,
				the content is filesystem-backed, and the shell is fully yours once you start typing.
			</p>
		</header>

		<div
			class={`grid grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden rounded-[1.7rem] border shadow-[0_2rem_5rem_rgba(0,0,0,0.24)] backdrop-blur-2xl ${
				resolvedTheme === 'dark'
					? 'border-white/10 bg-gradient-to-b from-stone-900/95 to-slate-950/95'
					: 'border-stone-900/10 bg-gradient-to-b from-amber-50/95 to-white/95'
			}`}
			style:height={terminalHeight}
			style:min-height={terminalHeight}
			role="application"
			aria-label="Interactive terminal portfolio"
		>
			<header
				class={`flex items-center justify-between border-b px-4 py-4 sm:px-5 ${
					resolvedTheme === 'dark'
						? 'border-white/10 bg-stone-950/20'
						: 'border-stone-900/10 bg-white/40'
				}`}
			>
				<div class="inline-flex gap-2" aria-hidden="true">
					<span class="h-3.5 w-3.5 rounded-full bg-[#ff5f56]"></span>
					<span class="h-3.5 w-3.5 rounded-full bg-[#ffbd2e]"></span>
					<span class="h-3.5 w-3.5 rounded-full bg-[#27c93f]"></span>
				</div>

				<div class="flex flex-wrap gap-2">
					{#each shellMeta() as item (item.value)}
						<span
							class={`rounded-full border px-2.5 py-1 text-[0.72rem] tracking-[0.08em] uppercase ${
								resolvedTheme === 'dark'
									? 'border-white/10 text-stone-400'
									: 'border-stone-900/10 text-stone-500'
							}`}
						>
							{item.label}
						</span>
					{/each}
				</div>
			</header>

			<div
				bind:this={historyElement}
				class="scrollbar-thin grid content-start gap-4 overflow-y-auto px-4 py-4 sm:px-5"
				data-testid="terminal-history"
				onscroll={handleHistoryScroll}
			>
				<div
					class={`rounded-2xl border border-dashed px-4 py-3 ${
						resolvedTheme === 'dark'
							? 'border-cyan-400/20 bg-cyan-400/10 text-stone-300'
							: 'border-sky-700/20 bg-sky-100 text-stone-600'
					}`}
				>
					<p
						class={`mb-1 text-xs tracking-[0.18em] uppercase ${
							resolvedTheme === 'dark' ? 'text-stone-400' : 'text-stone-500'
						}`}
					>
						SESSION
					</p>
					<p>
						{currentCopy().demoReplay}
						Use <code>help</code> if you want the full command map.
					</p>
				</div>

				{#each lines as line (line.id)}
					{#if line.type === 'input'}
						<div
							class="grid gap-[0.65rem] sm:grid-cols-[auto_minmax(0,1fr)] sm:items-start sm:gap-x-3"
						>
							<Prompt cwd={line.cwd} theme={resolvedTheme} />
							<span
								class={`pt-[0.04rem] break-words ${
									line.source === 'demo'
										? resolvedTheme === 'dark'
											? 'text-amber-200'
											: 'text-amber-700'
										: ''
								}`}>{line.text}</span
							>
						</div>
					{:else}
						<div class="grid gap-[0.65rem] pl-0 sm:pl-[min(2.2rem,4vw)]">
							<OutputRenderer output={line.output} theme={resolvedTheme} />
						</div>
					{/if}
				{/each}

				{#if activeDemoCommand}
					<div
						class="grid gap-[0.65rem] sm:grid-cols-[auto_minmax(0,1fr)] sm:items-start sm:gap-x-3"
					>
						<Prompt cwd={session.cwd} theme={resolvedTheme} />
						<TypewriterLine
							text={activeDemoCommand}
							speed={typeSpeed}
							theme={resolvedTheme}
							onDone={finishDemoLine}
						/>
					</div>
				{/if}
			</div>

			<div
				class={`grid gap-4 border-t px-4 py-4 sm:px-5 sm:pb-5 ${
					resolvedTheme === 'dark'
						? 'border-white/10 bg-stone-950/15'
						: 'border-stone-900/10 bg-white/50'
				}`}
			>
				<div class="grid gap-3">
					<div>
						<p
							class={`mb-1 text-xs tracking-[0.18em] uppercase ${
								resolvedTheme === 'dark' ? 'text-stone-400' : 'text-stone-500'
							}`}
						>
							{session.interactiveSession ? 'INTERACTIVE' : 'SUGGESTIONS'}
						</p>
						<p class={resolvedTheme === 'dark' ? 'text-stone-400' : 'text-stone-500'}>
							{#if session.interactiveSession}
								{session.interactiveSession.prompt}
							{:else}
								Choose a command or start typing. The shell is intentionally small and curated.
							{/if}
						</p>
					</div>

					<div class="flex flex-wrap gap-2.5">
						{#each commandHints() as hint (hint)}
							<button
								type="button"
								class={`rounded-full border px-3 py-2 transition hover:-translate-y-0.5 ${
									resolvedTheme === 'dark'
										? 'border-cyan-400/20 bg-cyan-400/10 text-stone-100 hover:bg-cyan-400/15'
										: 'border-sky-700/15 bg-sky-100 text-stone-900 hover:bg-sky-200'
								}`}
								onclick={() => void useHint(hint)}
							>
								{hint}
							</button>
						{/each}
					</div>
				</div>

				<div class="grid gap-3 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center">
					<Prompt cwd={session.cwd} theme={resolvedTheme} />
					<label class="block">
						<span class="sr-only">Command input</span>
						<input
							bind:this={inputElement}
							bind:value={command}
							autocomplete="off"
							class={`w-full border-none bg-transparent p-0 outline-none ${
								resolvedTheme === 'dark'
									? 'text-stone-100 placeholder:text-stone-500'
									: 'text-stone-900 placeholder:text-stone-400'
							}`}
							placeholder={session.interactiveSession?.placeholder ?? 'cat readme.md'}
							spellcheck="false"
							type="text"
							onfocus={handleInputFocus}
							onkeydown={handleInputKeydown}
						/>
					</label>
				</div>
			</div>
		</div>
	</div>
</section>
