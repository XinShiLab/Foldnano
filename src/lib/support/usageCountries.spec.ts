import { describe, expect, it } from 'vitest';

import { mergeUsageCountries, visitorBand, type UsageCountriesFile } from './usageCountries';

const EMPTY: UsageCountriesFile = { updatedThrough: null, countries: [] };
const NUMERIC: Record<string, string> = { BE: '056', NL: '528', US: '840' };
const toNumeric = (code: string) => NUMERIC[code] ?? null;

describe('visitorBand', () => {
	it('stays dark below the first threshold', () => {
		expect(visitorBand(0)).toBe(0);
		expect(visitorBand(2)).toBe(0);
		expect(visitorBand(3)).toBe(1);
		expect(visitorBand(30)).toBe(2);
		expect(visitorBand(5000)).toBe(3);
	});
});

describe('mergeUsageCountries', () => {
	it('adds countries over the threshold and skips the rest', () => {
		const merged = mergeUsageCountries(
			EMPTY,
			[
				{ country: 'BE', visitors: 40 },
				{ country: 'US', visitors: 1 },
				{ country: 'Others', visitors: 99 },
			],
			'2026-11-29',
			toNumeric
		);
		expect(merged).toEqual({
			updatedThrough: '2026-11-29',
			countries: [{ code: 'BE', numeric: '056', band: 2, firstSeen: '2026-11' }],
		});
	});

	it('keeps earlier countries, their first month and their highest band', () => {
		const first = mergeUsageCountries(
			EMPTY,
			[{ country: 'BE', visitors: 400 }],
			'2026-10-31',
			toNumeric
		);
		const second = mergeUsageCountries(
			first,
			[
				{ country: 'BE', visitors: 5 },
				{ country: 'nl', visitors: 3 },
			],
			'2026-11-30',
			toNumeric
		);
		expect(second.countries).toEqual([
			{ code: 'BE', numeric: '056', band: 3, firstSeen: '2026-10' },
			{ code: 'NL', numeric: '528', band: 1, firstSeen: '2026-11' },
		]);
		expect(second.updatedThrough).toBe('2026-11-30');
	});

	it('never moves updatedThrough backwards', () => {
		const later = { updatedThrough: '2026-12-31', countries: [] };
		expect(mergeUsageCountries(later, [], '2026-11-30', toNumeric).updatedThrough).toBe(
			'2026-12-31'
		);
	});
});
