<script lang="ts">
	import { onMount } from 'svelte';
	import type { ResolvedTheme } from '$lib/terminal/types';

	let {
		text,
		speed = 26,
		onDone,
		theme = 'dark'
	} = $props<{
		text: string;
		speed?: number;
		onDone?: () => void;
		theme?: ResolvedTheme;
	}>();

	let rendered = $state('');

	onMount(() => {
		let cancelled = false;
		let index = 0;
		let timeout: ReturnType<typeof setTimeout> | null = null;

		const step = () => {
			if (cancelled) {
				return;
			}

			if (index >= text.length) {
				onDone?.();
				return;
			}

			rendered = text.slice(0, index + 1);
			index += 1;
			timeout = setTimeout(step, speed);
		};

		timeout = setTimeout(step, speed);

		return () => {
			cancelled = true;
			if (timeout) {
				clearTimeout(timeout);
			}
		};
	});
</script>

<span class="inline-flex min-h-6 min-w-0 flex-1 items-center wrap-break-word">
	{rendered}
	<span
		aria-hidden="true"
		class={`ml-px h-4 w-[0.6ch] animate-pulse ${theme === 'dark' ? 'bg-cyan-300' : 'bg-sky-700'}`}
	></span>
</span>
