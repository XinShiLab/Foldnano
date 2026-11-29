/** A country or region where Foldnano had visitors, from the anonymous Vercel Web Analytics. */
export interface UsageCountry {
	/** ISO 3166-1 alpha-2, as Vercel reports it. */
	readonly code: string;
	/** ISO 3166-1 numeric, the id `world-atlas` uses; null when the atlas has no shape for it. */
	readonly numeric: string | null;
	/** Highest visitor band seen in any run (see `USAGE_BAND_THRESHOLDS`). */
	readonly band: number;
	/** First month (YYYY-MM) it reached the threshold. */
	readonly firstSeen: string;
}

export interface UsageCountriesFile {
	/** Last day covered by a run (YYYY-MM-DD), or null before the first run. */
	readonly updatedThrough: string | null;
	readonly countries: readonly UsageCountry[];
}

export interface CountryVisitors {
	readonly country: string;
	readonly visitors: number;
}

// Visitors in one run's window. Below the first threshold a country stays dark, so a single
// bot or a one-off visit never lights up a country.
export const USAGE_BAND_THRESHOLDS = [3, 30, 300] as const;

export function visitorBand(visitors: number): number {
	let band = 0;
	for (const threshold of USAGE_BAND_THRESHOLDS) if (visitors >= threshold) band++;
	return band;
}

/**
 * Folds one run's per-country visitors into the published file. Hobby analytics keep only about a
 * month, so the file accumulates: a country never goes dark again and keeps its highest band.
 */
export function mergeUsageCountries(
	file: UsageCountriesFile,
	rows: readonly CountryVisitors[],
	through: string,
	toNumeric: (code: string) => string | null
): UsageCountriesFile {
	const month = through.slice(0, 7);
	const byCode = new Map(file.countries.map((c) => [c.code, c]));
	for (const row of rows) {
		const code = row.country.toUpperCase();
		if (!/^[A-Z]{2}$/.test(code)) continue;
		const band = visitorBand(row.visitors);
		if (band === 0) continue;
		const existing = byCode.get(code);
		byCode.set(code, {
			code,
			numeric: existing?.numeric ?? toNumeric(code),
			band: Math.max(band, existing?.band ?? 0),
			firstSeen: existing?.firstSeen ?? month,
		});
	}
	const latest =
		file.updatedThrough && file.updatedThrough > through ? file.updatedThrough : through;
	return {
		updatedThrough: latest,
		countries: [...byCode.values()].sort((a, b) => a.code.localeCompare(b.code)),
	};
}
