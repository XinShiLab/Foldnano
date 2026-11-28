import { describe, expect, it } from 'vitest';
import type Oligo from '$lib/model/Oligo';
import {
	anyOligoHighlight,
	isOligoHighlighted,
	MAX_OLIGO_LENGTH_LIMIT,
	NO_OLIGO_HIGHLIGHT,
	normalizeOligoLengthLimits,
	parseOligoLengthLimit,
	type OligoHighlight,
} from './oligoHighlight';
import type { CanHighlight } from './types';

const oligo = (length: number, modified = false) =>
	({
		length,
		isScaffold: false,
		isCircular: false,
		allEnds: new Set([{ modification: modified ? 'Cy3' : null }]),
	}) as unknown as Oligo;

const highlight = (
	on: Partial<Record<CanHighlight, boolean>>,
	longerThan = 90,
	shorterThan = 15
): OligoHighlight => ({
	flags: { ...NO_OLIGO_HIGHLIGHT.flags, ...on },
	lengthLimits: { longerThan, shorterThan },
});

describe('isOligoHighlighted', () => {
	it('compares length strictly against the set limits', () => {
		const longer = highlight({ longer_than: true }, 42);
		expect(isOligoHighlighted(oligo(42), longer)).toBe(false);
		expect(isOligoHighlighted(oligo(43), longer)).toBe(true);

		const shorter = highlight({ shorter_than: true }, 90, 21);
		expect(isOligoHighlighted(oligo(21), shorter)).toBe(false);
		expect(isOligoHighlighted(oligo(20), shorter)).toBe(true);
	});

	it('ignores the limits while their highlight is off', () => {
		expect(isOligoHighlighted(oligo(500), highlight({}, 10, 1000))).toBe(false);
	});

	it('matches oligos with a modified end', () => {
		const h = highlight({ modification_site: true });
		expect(isOligoHighlighted(oligo(30, true), h)).toBe(true);
		expect(isOligoHighlighted(oligo(30, false), h)).toBe(false);
	});

	it('does not count sticky-end matches as an oligo highlight', () => {
		expect(anyOligoHighlight(highlight({ sticky_end_matches: true }).flags)).toBe(false);
		expect(anyOligoHighlight(highlight({ shorter_than: true }).flags)).toBe(true);
	});
});

describe('length limit parsing', () => {
	it('rounds and clamps typed values, rejecting non-numbers', () => {
		expect(parseOligoLengthLimit('60')).toBe(60);
		expect(parseOligoLengthLimit('20.6')).toBe(21);
		expect(parseOligoLengthLimit('0')).toBe(1);
		expect(parseOligoLengthLimit('1e9')).toBe(MAX_OLIGO_LENGTH_LIMIT);
		expect(parseOligoLengthLimit('')).toBeNull();
		expect(parseOligoLengthLimit('abc')).toBeNull();
	});

	it('falls back to the defaults for missing or broken saved limits', () => {
		expect(normalizeOligoLengthLimits(undefined)).toEqual({ longerThan: 90, shorterThan: 15 });
		expect(normalizeOligoLengthLimits({ longerThan: 'x', shorterThan: 30 })).toEqual({
			longerThan: 90,
			shorterThan: 30,
		});
	});
});
