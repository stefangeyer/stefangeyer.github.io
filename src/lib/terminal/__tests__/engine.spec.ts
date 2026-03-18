import { describe, expect, it } from 'vitest';
import { getTerminalRuntime } from '../content';
import { createSessionState, executeCommand } from '../engine';

describe('executeCommand', () => {
	it('switches locale and emits the locale effect', () => {
		const runtime = getTerminalRuntime('en');
		const session = createSessionState('en', 'system');
		const result = executeCommand(runtime, session, 'lang de');

		expect(result.state.locale).toBe('de');
		expect(result.effects).toEqual([{ type: 'set-locale', locale: 'de' }]);
	});

	it('starts the contact executable and completes its prompt flow', () => {
		const runtime = getTerminalRuntime('en');
		let session = createSessionState('en', 'system');

		const start = executeCommand(runtime, session, './bin/contact');
		session = start.state;

		expect(session.interactiveSession?.executable).toBe('contact');
		expect(start.outputs[1]).toMatchObject({
			kind: 'text',
			text: 'Why are you reaching out? (hire, collaborate, chat)'
		});

		const intent = executeCommand(runtime, session, 'hire');
		session = intent.state;
		expect(session.interactiveSession?.step).toBe(1);

		const channel = executeCommand(runtime, session, 'email');
		expect(channel.state.interactiveSession).toBeNull();
		expect(channel.outputs[0]).toMatchObject({
			kind: 'text',
			tone: 'success'
		});
		expect(channel.outputs[1]).toMatchObject({
			kind: 'document'
		});
	});

	it('lists project files and opens a selected project document', () => {
		const runtime = getTerminalRuntime('en');
		const session = createSessionState('en', 'system');
		const result = executeCommand(runtime, session, 'ls projects');

		expect(result.state.interactiveSession).toBeNull();
		expect(result.outputs[0]).toMatchObject({
			kind: 'listing',
			path: '/home/stefan/projects'
		});
		if (result.outputs[0]?.kind === 'listing') {
			expect(
				result.outputs[0].entries.some((entry) => entry.name === 'terminal-portfolio.md')
			).toBe(true);
		}

		const documentResult = executeCommand(runtime, session, 'cat projects/terminal-portfolio.md');
		expect(documentResult.outputs[0]).toMatchObject({
			kind: 'document'
		});
	});
});
