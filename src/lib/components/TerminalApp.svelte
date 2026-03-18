<script lang="ts">
	import { browser } from '$app/environment';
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
	const INTRO_COMMANDS = ['cat about/bio.md'];
	const STORAGE_KEYS = {
		locale: 'stefangeyer.terminal.locale',
		theme: 'stefangeyer.terminal.theme'
	} as const;

	function readStoredLocale(): Locale {
		if (!browser) {
			return DEFAULT_LOCALE;
		}

		const savedLocale = window.localStorage.getItem(STORAGE_KEYS.locale);
		if (savedLocale === 'en' || savedLocale === 'de') {
			return savedLocale;
		}

		const datasetLocale = document.documentElement.dataset.locale;
		return datasetLocale === 'en' || datasetLocale === 'de' ? datasetLocale : DEFAULT_LOCALE;
	}

	function readStoredTheme(): ThemeName {
		if (!browser) {
			return DEFAULT_THEME;
		}

		const savedTheme = window.localStorage.getItem(STORAGE_KEYS.theme);
		if (savedTheme === 'light' || savedTheme === 'dark' || savedTheme === 'system') {
			return savedTheme;
		}

		const datasetTheme = document.documentElement.dataset.themePreference;
		return datasetTheme === 'light' || datasetTheme === 'dark' || datasetTheme === 'system'
			? datasetTheme
			: DEFAULT_THEME;
	}

	function readResolvedTheme(theme: ThemeName): ResolvedTheme {
		if (theme === 'light' || theme === 'dark') {
			return theme;
		}

		if (!browser) {
			return 'dark';
		}

		const datasetResolvedTheme = document.documentElement.dataset.theme;
		if (datasetResolvedTheme === 'light' || datasetResolvedTheme === 'dark') {
			return datasetResolvedTheme;
		}

		return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
	}

	let {
		autoplay = true,
		introCommands = INTRO_COMMANDS,
		typeSpeed = 74,
		terminalHeight = '100%'
	} = $props<{
		autoplay?: boolean;
		introCommands?: string[];
		typeSpeed?: number;
		terminalHeight?: string;
	}>();

	const initialLocale = readStoredLocale();
	const initialTheme = readStoredTheme();

	let runtime = $state(getTerminalRuntime(initialLocale));
	let session = $state<TerminalSessionState>(createSessionState(initialLocale, initialTheme));
	let lines = $state<TerminalLine[]>([]);
	let command = $state('');
	let resolvedTheme = $state<ResolvedTheme>(readResolvedTheme(initialTheme));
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

		const nextLocale = session.locale === 'en' ? 'de' : 'en';

		return [
			'cat readme.md',
			'ls projects',
			'./bin/contact',
			`lang ${nextLocale}`
		];
	}

	function shellMeta() {
		return [
			{ label: session.locale.toUpperCase(), value: 'locale' },
			{ label: session.theme.toUpperCase(), value: 'theme' }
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
		document.documentElement.dataset.themePreference = theme;
		document.documentElement.dataset.theme = resolvedTheme;
	}

	function applyLocale(locale: Locale) {
		runtime = getTerminalRuntime(locale);
		session = { ...session, locale };
		window.localStorage.setItem(STORAGE_KEYS.locale, locale);
		document.documentElement.dataset.locale = locale;
		document.documentElement.lang = locale;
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

			await new Promise((resolve) => setTimeout(resolve, 520));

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
		applyTheme(session.theme);
		applyLocale(session.locale);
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
	class={`relative h-dvh overflow-hidden px-4 py-4 font-mono sm:px-6 sm:py-6 lg:px-8 ${
		resolvedTheme === 'dark' ? 'bg-stone-950 text-stone-100' : 'bg-amber-50 text-stone-900'
	}`}
>
	<div class="relative mx-auto h-full max-w-7xl">
		<div
			class={`grid h-full min-h-0 grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden rounded-2xl border ${
				resolvedTheme === 'dark' ? 'border-white/10 bg-stone-950' : 'border-stone-900/10 bg-white'
			}`}
			style:height={terminalHeight}
			style:min-height={terminalHeight}
			role="application"
			aria-label="Interactive terminal portfolio"
		>
			<header
				class={`flex items-center justify-between border-b px-4 py-4 sm:px-5 ${
					resolvedTheme === 'dark' ? 'border-white/10 bg-stone-950' : 'border-stone-900/10 bg-white'
				}`}
			>
				<div class="flex min-w-0 items-center gap-3">
					<div class="inline-flex gap-2" aria-hidden="true">
						<span class="h-3.5 w-3.5 rounded-full bg-[#ff5f56]"></span>
						<span class="h-3.5 w-3.5 rounded-full bg-[#ffbd2e]"></span>
						<span class="h-3.5 w-3.5 rounded-full bg-[#27c93f]"></span>
					</div>

					<div
						class={`h-5 w-px ${resolvedTheme === 'dark' ? 'bg-white/10' : 'bg-stone-900/10'}`}
					></div>

					<div class="min-w-0">
						<p class="truncate text-[0.82rem] font-medium tracking-[0.08em] uppercase">
							Stefan Geyer
						</p>
						<p
							class={`hidden text-[0.72rem] leading-5 sm:block ${
								resolvedTheme === 'dark' ? 'text-stone-400' : 'text-stone-500'
							}`}
						>
							portfolio
						</p>
					</div>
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
				class="terminal-scrollbar grid min-h-0 content-start gap-4 overflow-y-auto px-4 py-4 sm:px-5"
				data-testid="terminal-history"
				onscroll={handleHistoryScroll}
			>
				<div
					class={`border-l px-4 py-1 ${
						resolvedTheme === 'dark'
							? 'border-cyan-400/20 text-stone-300'
							: 'border-sky-700/20 text-stone-600'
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
						<div class="flex min-w-0 items-start gap-3">
							<Prompt cwd={line.cwd} theme={resolvedTheme} />
							<span class="min-w-0 flex-1 pt-[0.04rem] break-words">{line.text}</span>
						</div>
					{:else}
						<div class="grid gap-[0.65rem] pl-0 sm:pl-[min(2.2rem,4vw)]">
							<OutputRenderer output={line.output} theme={resolvedTheme} />
						</div>
					{/if}
				{/each}

				{#if activeDemoCommand}
					<div class="flex min-w-0 items-start gap-3">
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
				class={`grid gap-3 border-t px-4 py-3 sm:px-5 sm:pb-4 ${
					resolvedTheme === 'dark' ? 'border-white/10 bg-stone-950' : 'border-stone-900/10 bg-white'
				}`}
			>
				<div class="grid gap-2">
					<div>
						<p
							class={`mb-1 text-[0.7rem] tracking-[0.18em] uppercase ${
								resolvedTheme === 'dark' ? 'text-stone-400' : 'text-stone-500'
							}`}
						>
							{session.interactiveSession ? 'INTERACTIVE' : 'SUGGESTIONS'}
						</p>
						<p
							class={`text-sm leading-6 ${
								resolvedTheme === 'dark' ? 'text-stone-400' : 'text-stone-500'
							}`}
						>
							{#if session.interactiveSession}
								{session.interactiveSession.prompt}
							{:else}
								Choose a command or start typing.
							{/if}
						</p>
					</div>

					<div class="flex flex-wrap gap-2">
						{#each commandHints() as hint (hint)}
							<button
								type="button"
								class={`cursor-pointer rounded-full border px-2.5 py-1 text-[0.74rem] transition-colors focus-visible:ring-1 focus-visible:outline-none ${
									resolvedTheme === 'dark'
										? 'border-cyan-400/15 text-stone-300 hover:border-cyan-300/35 hover:text-stone-100 focus-visible:ring-cyan-300/35'
										: 'border-sky-700/10 text-stone-700 hover:border-sky-700/20 hover:text-stone-900 focus-visible:ring-sky-700/25'
								}`}
								onclick={() => void useHint(hint)}
							>
								{hint}
							</button>
						{/each}
					</div>
				</div>

				<div class="flex min-w-0 items-center gap-3">
					<Prompt cwd={session.cwd} theme={resolvedTheme} />
					<label class="block min-w-0 flex-1">
						<span class="sr-only">Command input</span>
						<input
							bind:this={inputElement}
							bind:value={command}
							autocomplete="off"
							class={`w-full appearance-none border-none bg-transparent p-0 ring-0 transition-[color] outline-none focus:border-none focus:ring-0 focus:ring-offset-0 focus:outline-none focus-visible:ring-0 focus-visible:outline-none ${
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
