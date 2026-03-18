<script lang="ts">
	import type { ResolvedTheme } from '$lib/terminal/types';

	let { cwd, theme = 'dark' } = $props<{
		cwd: string;
		theme?: ResolvedTheme;
	}>();

	function formatPath(path: string) {
		return path.replace('/home/stefan', '~') || '~';
	}
</script>

<span class="inline-flex shrink-0 items-center gap-[0.55rem] font-medium whitespace-nowrap">
	<span class={theme === 'dark' ? 'text-emerald-300' : 'text-emerald-700'}>stefan@web</span>
	<span class={theme === 'dark' ? 'text-cyan-300' : 'text-sky-700'}>{formatPath(cwd)}</span>
	<span class={theme === 'dark' ? 'text-stone-100' : 'text-stone-900'}>$</span>
</span>
