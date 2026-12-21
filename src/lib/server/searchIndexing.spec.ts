import { describe, expect, it } from 'vitest';

import { SITE_ORIGIN } from '$lib/site';

import { shouldNoindexHost } from './searchIndexing';

describe('shouldNoindexHost', () => {
	it('lets the official host be indexed, on any path', () => {
		expect(shouldNoindexHost(new URL('/', SITE_ORIGIN))).toBe(false);
		expect(shouldNoindexHost(new URL('/support?x=1', SITE_ORIGIN))).toBe(false);
	});

	it('noindexes every other host', () => {
		for (const origin of [
			'https://fold.xinshilab.com',
			'https://foldnano-git-preview-team.vercel.app',
			'http://localhost:5173',
			'https://foldnano.example.org',
		]) {
			expect(shouldNoindexHost(new URL('/support', origin))).toBe(true);
		}
	});
});
