import { page, userEvent } from 'vitest/browser';
import { beforeEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import '../../routes/layout.css';
import TerminalApp from './TerminalApp.svelte';

describe('TerminalApp', () => {
	async function submit(input: ReturnType<typeof page.getByRole>, value: string) {
		await userEvent.fill(input, value);
		await userEvent.keyboard('{Enter}');
	}

	beforeEach(() => {
		window.localStorage.clear();
		document.documentElement.dataset.locale = 'en';
		document.documentElement.dataset.theme = 'dark';
		document.documentElement.dataset.themePreference = 'system';
		document.documentElement.lang = 'en';
		document.body.innerHTML = '';
	});

	it('replays a short autoplay demo and then allows manual input', async () => {
		render(TerminalApp, { autoplay: true, introCommands: ['help'], typeSpeed: 1 });

		await expect.element(page.getByText('Available commands')).toBeInTheDocument();
		const input = page.getByRole('textbox', { name: 'Command input' });
		await submit(input, 'theme light');

		await expect.element(page.getByText('Theme changed to light.')).toBeInTheDocument();
	});

	it('switches to German content', async () => {
		render(TerminalApp, { autoplay: false, typeSpeed: 1 });

		const input = page.getByRole('textbox', { name: 'Command input' });
		await submit(input, 'lang de');
		await submit(input, 'cat readme.md');

		await expect.element(page.getByText('Terminal Start')).toBeInTheDocument();
	});

	it('walks through the contact executable', async () => {
		render(TerminalApp, { autoplay: false, typeSpeed: 1 });

		const input = page.getByRole('textbox', { name: 'Command input' });
		await submit(input, './bin/contact');
		await submit(input, 'hire');
		await submit(input, 'email');

		await expect.element(page.getByText('Contact Channels')).toBeInTheDocument();
	});

	it('filters projects and opens a selected project file', async () => {
		render(TerminalApp, { autoplay: false, typeSpeed: 1 });

		const input = page.getByRole('textbox', { name: 'Command input' });
		await submit(input, 'ls projects');
		await submit(input, 'cat projects/terminal-portfolio.md');

		await expect
			.element(page.getByRole('heading', { exact: true, name: 'Terminal Portfolio' }))
			.toBeInTheDocument();
	});

	it('keeps the history pinned only when the user is already at the bottom', async () => {
		render(TerminalApp, {
			autoplay: false,
			terminalHeight: '18rem',
			typeSpeed: 1
		});

		const input = page.getByRole('textbox', { name: 'Command input' });
		for (let index = 0; index < 7; index += 1) {
			await submit(input, 'help');
		}

		const history = document.querySelector('[data-testid="terminal-history"]') as HTMLDivElement;
		await new Promise((resolve) => setTimeout(resolve, 30));
		expect(history.scrollHeight).toBeGreaterThan(history.clientHeight);

		await submit(input, 'pwd');
		await new Promise((resolve) => setTimeout(resolve, 30));
		expect(history.scrollHeight - history.clientHeight - history.scrollTop).toBeLessThanOrEqual(24);

		history.scrollTop = 0;
		history.dispatchEvent(new Event('scroll'));
		await new Promise((resolve) => setTimeout(resolve, 30));
		expect(history.scrollTop).toBe(0);

		await submit(input, 'pwd');
		await new Promise((resolve) => setTimeout(resolve, 30));
		expect(history.scrollTop).toBe(0);
	});
});
