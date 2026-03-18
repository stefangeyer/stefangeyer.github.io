<script lang="ts">
	/* eslint-disable svelte/no-at-html-tags, svelte/no-navigation-without-resolve */
	import type { ContentLink, OutputTone, ResolvedTheme, TerminalOutput } from '$lib/terminal/types';

	let { output, theme = 'dark' } = $props<{
		output: TerminalOutput;
		theme?: ResolvedTheme;
	}>();

	function toneClass(tone?: OutputTone) {
		switch (tone) {
			case 'error':
				return theme === 'dark' ? 'text-rose-300' : 'text-rose-700';
			case 'success':
				return theme === 'dark' ? 'text-emerald-300' : 'text-emerald-700';
			case 'accent':
				return theme === 'dark' ? 'text-cyan-300' : 'text-sky-700';
			case 'muted':
				return theme === 'dark' ? 'text-stone-400' : 'text-stone-500';
			default:
				return theme === 'dark' ? 'text-stone-100' : 'text-stone-900';
		}
	}

	function linkTarget(link: ContentLink) {
		if (link.kind === 'email' || link.href.startsWith('/')) {
			return undefined;
		}

		return '_blank';
	}

	function sectionClass() {
		return `grid gap-3 border-l pl-4 ${
			theme === 'dark' ? 'border-white/10 text-stone-100' : 'border-stone-900/10 text-stone-900'
		}`;
	}

	function badgeClass(kind?: string) {
		const base =
			'inline-flex items-center justify-center rounded-full border px-2 py-0.5 text-[0.65rem] uppercase tracking-[0.1em]';

		if (kind === 'directory') {
			return theme === 'dark'
				? `${base} border-cyan-400/20 text-cyan-200`
				: `${base} border-cyan-700/20 text-cyan-800`;
		}

		if (kind === 'executable') {
			return theme === 'dark'
				? `${base} border-emerald-400/20 text-emerald-200`
				: `${base} border-emerald-700/20 text-emerald-800`;
		}

		return theme === 'dark'
			? `${base} border-white/10 text-stone-300`
			: `${base} border-stone-900/10 text-stone-700`;
	}

	function proseClass() {
		const base =
			'max-w-none text-[0.95rem] leading-7 [&_code]:rounded-sm [&_code]:border [&_code]:px-1 [&_code]:py-0.5 [&_h1]:mt-6 [&_h1]:mb-2 [&_h1]:text-[1.35rem] [&_h1]:font-semibold [&_h2]:mt-5 [&_h2]:mb-2 [&_h2]:text-[1.12rem] [&_h2]:font-semibold [&_h3]:mt-4 [&_h3]:mb-1 [&_h3]:text-base [&_h3]:font-semibold [&_li]:my-1 [&_ol]:my-2 [&_ol]:pl-5 [&_p]:my-3 [&_ul]:my-2 [&_ul]:pl-5';

		return theme === 'dark'
			? `${base} text-stone-200 [&_code]:border-white/10 [&_code]:bg-white/5`
			: `${base} text-stone-800 [&_code]:border-stone-900/10 [&_code]:bg-stone-100`;
	}
</script>

{#if output.kind === 'text'}
	<pre
		class={`m-0 text-[0.97rem] leading-[1.65] whitespace-pre-wrap ${toneClass(output.tone)}`}>{output.text}</pre>
{:else if output.kind === 'listing'}
	<section class={sectionClass()}>
		<header>
			<p
				class={`mb-1 text-[0.78rem] tracking-[0.12em] uppercase ${
					theme === 'dark' ? 'text-stone-400' : 'text-stone-500'
				}`}
			>
				{output.path}
			</p>
			<h3 class="text-[1.05rem] font-semibold">Directory listing</h3>
		</header>

		<ul class="mt-2 grid list-none gap-3 p-0">
			{#each output.entries as entry (entry.path)}
				<li
					class={`grid gap-1 border-b pb-3 last:border-b-0 last:pb-0 ${
						theme === 'dark' ? 'border-white/10' : 'border-stone-900/10'
					}`}
				>
					<div class="flex flex-wrap items-center gap-2.5">
						<span class={badgeClass(entry.kind)}>{entry.kind}</span>
						<span class="text-[0.95rem] font-medium">{entry.name}</span>
					</div>
					{#if entry.description}
						<p class={`text-sm ${theme === 'dark' ? 'text-stone-400' : 'text-stone-500'}`}>
							{entry.description}
						</p>
					{/if}
				</li>
			{/each}
		</ul>
	</section>
{:else}
	<article class={sectionClass()}>
		<header class="grid gap-2">
			<p
				class={`text-[0.78rem] tracking-[0.12em] uppercase ${
					theme === 'dark' ? 'text-stone-400' : 'text-stone-500'
				}`}
			>
				{output.doc.path}
			</p>
			<h3 class="text-[1.18rem] leading-6 font-semibold">{output.doc.title}</h3>
			<p
				class={`text-[0.95rem] leading-6 ${theme === 'dark' ? 'text-stone-200' : 'text-stone-800'}`}
			>
				{output.doc.description}
			</p>
			<p class={`text-sm leading-6 ${theme === 'dark' ? 'text-stone-400' : 'text-stone-500'}`}>
				{output.doc.summary}
			</p>
		</header>

		{#if output.doc.tags.length > 0}
			<ul class="flex flex-wrap gap-1.5" aria-label="Tags">
				{#each output.doc.tags as tag (tag)}
					<li class={badgeClass()}>{tag}</li>
				{/each}
			</ul>
		{/if}

		<div class={proseClass()}>
			{@html output.doc.html}
		</div>

		{#if output.doc.links.length > 0}
			<footer class="flex flex-wrap gap-2 pt-1">
				{#each output.doc.links as link (`${link.label}-${link.href}`)}
					<a
						class={`rounded-full border px-2.5 py-1 text-[0.78rem] no-underline transition-colors ${
							theme === 'dark'
								? 'border-cyan-400/25 text-cyan-200 hover:border-cyan-300/40 hover:text-cyan-100'
								: 'border-sky-700/15 text-sky-800 hover:border-sky-700/30 hover:text-sky-900'
						}`}
						href={link.href}
						target={linkTarget(link)}
						rel="noreferrer"
					>
						{link.label}
					</a>
				{/each}
			</footer>
		{/if}
	</article>
{/if}
