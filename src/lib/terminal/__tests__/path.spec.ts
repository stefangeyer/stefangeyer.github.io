import { describe, expect, it } from 'vitest';
import { resolvePath } from '../path';

describe('resolvePath', () => {
	it('keeps the current working directory when given "."', () => {
		expect(resolvePath('/home/stefan/projects', '.')).toBe('/home/stefan/projects');
	});

	it('resolves parent traversal', () => {
		expect(resolvePath('/home/stefan/projects', '../career')).toBe('/home/stefan/career');
	});

	it('supports absolute paths', () => {
		expect(resolvePath('/home/stefan/projects', '/home/stefan/contact')).toBe(
			'/home/stefan/contact'
		);
	});
});
