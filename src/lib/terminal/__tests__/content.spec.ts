import { describe, expect, it } from 'vitest';
import { getTerminalRuntime, validateContentTree } from '../content';

describe('content tree', () => {
	it('contains the required English files and executables', () => {
		expect(validateContentTree(getTerminalRuntime('en'))).toEqual([]);
	});

	it('contains the required German files and executables', () => {
		expect(validateContentTree(getTerminalRuntime('de'))).toEqual([]);
	});
});
