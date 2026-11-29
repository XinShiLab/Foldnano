import type Oligo from '$lib/model/Oligo';
import type { CanHighlight } from './types';

/** Lengths (nt) for the "longer than" / "shorter than" highlights; both comparisons are strict. */
export interface OligoLengthLimits {
	longerThan: number;
	shorterThan: number;
}

/** Everything the oligo highlights need: which are on, and the length limits. */
export interface OligoHighlight {
	flags: Readonly<Record<CanHighlight, boolean>>;
	lengthLimits: Readonly<OligoLengthLimits>;
}

export const DEFAULT_OLIGO_LENGTH_LIMITS: Readonly<OligoLengthLimits> = {
	longerThan: 90,
	shorterThan: 15,
};
export const MIN_OLIGO_LENGTH_LIMIT = 1;
export const MAX_OLIGO_LENGTH_LIMIT = 100_000;

export const NO_OLIGO_HIGHLIGHT: OligoHighlight = {
	flags: {
		scaffold: false,
		circular_strand: false,
		modification_site: false,
		longer_than: false,
		shorter_than: false,
		sticky_end_matches: false,
	},
	lengthLimits: DEFAULT_OLIGO_LENGTH_LIMITS,
};

/** A whole number within the allowed range, or `null` when `value` isn't a number. */
export function parseOligoLengthLimit(value: unknown): number | null {
	const n = typeof value === 'number' ? value : Number.parseFloat(String(value));
	if (!Number.isFinite(n)) return null;
	return Math.min(MAX_OLIGO_LENGTH_LIMIT, Math.max(MIN_OLIGO_LENGTH_LIMIT, Math.round(n)));
}

/** Saved limits made valid; missing or broken values fall back to the defaults. */
export function normalizeOligoLengthLimits(saved: unknown): OligoLengthLimits {
	const s = (saved ?? {}) as Partial<Record<keyof OligoLengthLimits, unknown>>;
	return {
		longerThan: parseOligoLengthLimit(s.longerThan) ?? DEFAULT_OLIGO_LENGTH_LIMITS.longerThan,
		shorterThan: parseOligoLengthLimit(s.shorterThan) ?? DEFAULT_OLIGO_LENGTH_LIMITS.shorterThan,
	};
}

// Sticky-end matches mark bases, not oligos (their own overlay), so they never dim the rest.
export function anyOligoHighlight(flags: Readonly<Record<CanHighlight, boolean>>): boolean {
	return Object.entries(flags).some(([key, on]) => on && key !== 'sticky_end_matches');
}

export function isOligoHighlighted(oligo: Oligo, highlight: OligoHighlight): boolean {
	const { flags, lengthLimits } = highlight;
	if (flags.scaffold && oligo.isScaffold) return true;
	if (flags.circular_strand && oligo.isCircular) return true;
	if (flags.longer_than && oligo.length > lengthLimits.longerThan) return true;
	if (flags.shorter_than && oligo.length < lengthLimits.shorterThan) return true;
	if (flags.modification_site) {
		for (const end of oligo.allEnds) if (end.modification !== null) return true;
	}
	return false;
}
