import { describe, expect, it } from 'vitest';
import { parseCommand } from '../parser';

describe('parseCommand', () => {
	it('returns null for empty input', () => {
		expect(parseCommand('   ')).toBeNull();
	});

	it('splits plain arguments', () => {
		expect(parseCommand('cat readme.md')).toEqual({
			args: ['readme.md'],
			command: 'cat'
		});
	});

	it('supports quoted arguments', () => {
		expect(parseCommand('cat "projects/terminal portfolio.md"')).toEqual({
			args: ['projects/terminal portfolio.md'],
			command: 'cat'
		});
	});
});
