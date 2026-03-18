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

	function cardClass(template?: string) {
		const base = 'rounded-2xl border p-4 shadow-[0_1.3rem_3rem_rgba(0,0,0,0.22)] backdrop-blur-sm';

		if (theme === 'dark') {
			if (template === 'profile') {
				return `${base} border-white/10 bg-[radial-gradient(circle_at_top_right,rgba(34,211,238,0.18),transparent_42%),linear-gradient(180deg,rgba(28,25,23,0.98),rgba(17,24,39,0.96))]`;
			}

			if (template === 'project') {
				return `${base} border-white/10 bg-[radial-gradient(circle_at_top_left,rgba(245,158,11,0.18),transparent_38%),linear-gradient(180deg,rgba(28,25,23,0.98),rgba(17,24,39,0.96))]`;
			}

			return `${base} border-white/10 bg-gradient-to-b from-stone-900/95 to-slate-950/95`;
		}

		if (template === 'profile') {
			return `${base} border-stone-900/10 bg-[radial-gradient(circle_at_top_right,rgba(14,165,233,0.14),transparent_42%),linear-gradient(180deg,rgba(255,251,235,0.98),rgba(255,255,255,0.96))]`;
		}

		if (template === 'project') {
			return `${base} border-stone-900/10 bg-[radial-gradient(circle_at_top_left,rgba(245,158,11,0.14),transparent_40%),linear-gradient(180deg,rgba(255,251,235,0.98),rgba(255,255,255,0.96))]`;
		}

		return `${base} border-stone-900/10 bg-gradient-to-b from-amber-50/95 to-white/95`;
	}

	function badgeClass(kind?: string) {
		const base =
			'inline-flex items-center justify-center rounded-full border px-2.5 py-1 text-[0.72rem] uppercase tracking-[0.1em]';

		if (kind === 'directory') {
			return theme === 'dark'
				? `${base} border-cyan-400/20 bg-cyan-400/10 text-cyan-200`
				: `${base} border-cyan-700/20 bg-cyan-100 text-cyan-800`;
		}

		if (kind === 'executable') {
			return theme === 'dark'
				? `${base} border-emerald-400/20 bg-emerald-400/10 text-emerald-200`
				: `${base} border-emerald-700/20 bg-emerald-100 text-emerald-800`;
		}

		return theme === 'dark'
			? `${base} border-white/10 bg-white/5 text-stone-300`
			: `${base} border-stone-900/10 bg-stone-100 text-stone-700`;
	}

	function proseClass() {
		const base =
			'max-w-none text-sm leading-7 [&_code]:rounded-md [&_code]:border [&_code]:px-1.5 [&_code]:py-0.5 [&_h1]:mt-1 [&_h1]:text-2xl [&_h1]:font-semibold [&_h2]:mt-1 [&_h2]:text-xl [&_h2]:font-semibold [&_h3]:mt-1 [&_h3]:text-lg [&_h3]:font-semibold [&_ol]:my-0 [&_ol]:pl-5 [&_p]:my-0 [&_ul]:my-0 [&_ul]:pl-5';

		return theme === 'dark'
			? `${base} text-stone-100 [&_code]:border-white/10 [&_code]:bg-white/5`
			: `${base} text-stone-900 [&_code]:border-stone-900/10 [&_code]:bg-stone-100`;
	}
</script>

{#if output.kind === 'text'}
	<pre
		class={`m-0 text-[0.97rem] leading-[1.65] whitespace-pre-wrap ${toneClass(output.tone)}`}>{output.text}</pre>
{:else if output.kind === 'listing'}
	<section class={cardClass()}>
		<header>
			<p
				class={`mb-1 text-[0.78rem] tracking-[0.12em] uppercase ${
					theme === 'dark' ? 'text-stone-400' : 'text-stone-500'
				}`}
			>
				{output.path}
			</p>
			<h3 class="font-sans text-[clamp(1.2rem,2vw,1.5rem)] font-semibold">Directory Listing</h3>
		</header>

		<ul class="mt-4 grid list-none gap-3 p-0">
			{#each output.entries as entry (entry.path)}
				<li
					class={`grid gap-1 border-b pb-3 last:border-b-0 last:pb-0 ${
						theme === 'dark' ? 'border-white/10' : 'border-stone-900/10'
					}`}
				>
					<div class="flex flex-wrap items-center gap-2.5">
						<span class={badgeClass(entry.kind)}>{entry.kind}</span>
						<span class="font-semibold">{entry.name}</span>
					</div>
					{#if entry.description}
						<p class={theme === 'dark' ? 'text-stone-400' : 'text-stone-500'}>
							{entry.description}
						</p>
					{/if}
				</li>
			{/each}
		</ul>
	</section>
{:else}
	<article class={`${cardClass(output.doc.template)} grid gap-4`}>
		<header class="grid gap-1">
			<p
				class={`text-[0.78rem] tracking-[0.12em] uppercase ${
					theme === 'dark' ? 'text-stone-400' : 'text-stone-500'
				}`}
			>
				{output.doc.path}
			</p>
			<h3 class="font-sans text-[clamp(1.2rem,2vw,1.5rem)] font-semibold">
				{output.doc.title}
			</h3>
			<p>{output.doc.description}</p>
			<p class={theme === 'dark' ? 'text-stone-400' : 'text-stone-500'}>{output.doc.summary}</p>
		</header>

		{#if output.doc.tags.length > 0}
			<ul class="flex flex-wrap gap-2" aria-label="Tags">
				{#each output.doc.tags as tag (tag)}
					<li class={badgeClass()}>{tag}</li>
				{/each}
			</ul>
		{/if}

		<div class={proseClass()}>
			{@html output.doc.html}
		</div>

		{#if output.doc.links.length > 0}
			<footer class="flex flex-wrap gap-3">
				{#each output.doc.links as link (`${link.label}-${link.href}`)}
					<a
						class={`rounded-full border px-3.5 py-2 no-underline transition hover:-translate-y-0.5 ${
							theme === 'dark'
								? 'border-cyan-400/25 bg-cyan-400/10 text-cyan-200 hover:bg-cyan-400/15'
								: 'border-sky-700/15 bg-sky-100 text-sky-800 hover:bg-sky-200'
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
