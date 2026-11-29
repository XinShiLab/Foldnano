// Folds the last month of anonymous Vercel Web Analytics visitors per country into
// src/lib/support/usage-countries.json, which lights up countries on the /support map.
// Usage: pnpm usage:countries [--days 30] [--dry-run] [--history <file.csv>]
// Needs VERCEL_TOKEN and VERCEL_PROJECT_ID (VERCEL_TEAM_ID for a team project), e.g. in
// .env.local. Hobby plans keep about a month of analytics, so run it monthly; the file
// accumulates. Exact counts are printed (and appended to --history), never committed.
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import countries from 'i18n-iso-countries';

import {
	mergeUsageCountries,
	visitorBand,
	type CountryVisitors,
	type UsageCountriesFile,
} from '../src/lib/support/usageCountries.ts';

const DATA_PATH = 'src/lib/support/usage-countries.json';
const ENDPOINT = 'https://api.vercel.com/v1/query/web-analytics/visits/aggregate';
const DAY_MS = 24 * 60 * 60 * 1000;

function argValue(name: string): string | undefined {
	const index = process.argv.indexOf(name);
	return index === -1 ? undefined : process.argv[index + 1];
}

const dryRun = process.argv.includes('--dry-run');
const days = Number(argValue('--days') ?? 30);
const historyPath = argValue('--history');

const token = process.env.VERCEL_TOKEN;
const projectId = process.env.VERCEL_PROJECT_ID;
const teamId = process.env.VERCEL_TEAM_ID;
if (!token || !projectId) {
	console.error(
		'Set VERCEL_TOKEN and VERCEL_PROJECT_ID (and VERCEL_TEAM_ID for a team project), for example in .env.local.'
	);
	process.exit(1);
}

const until = new Date();
const since = new Date(until.getTime() - days * DAY_MS);
const isoDay = (d: Date) => d.toISOString().slice(0, 10);

const params = new URLSearchParams({
	projectId,
	since: isoDay(since),
	until: isoDay(until),
	by: 'country',
	limit: '100',
});
if (teamId) params.set('teamId', teamId);

const response = await fetch(`${ENDPOINT}?${params}`, {
	headers: { Authorization: `Bearer ${token}` },
});
if (!response.ok) {
	const body = await response.text();
	const hint: Record<number, string> = {
		401: 'The token is invalid or expired.',
		402: 'This Vercel plan may not include the Web Analytics query API.',
		403: 'The token cannot read this project (wrong team, or VERCEL_TEAM_ID missing).',
		404: 'Project not found, or Web Analytics is not enabled for it.',
	};
	console.error(`Vercel API ${response.status}. ${hint[response.status] ?? ''}\n${body}`);
	process.exit(1);
}

interface AggregateRow {
	country?: string;
	visitors?: number;
	pageviews?: number;
}
const { data = [] } = (await response.json()) as { data?: AggregateRow[] };
const rows: CountryVisitors[] = data
	.filter((r): r is AggregateRow & { country: string } => typeof r.country === 'string')
	.map((r) => ({ country: r.country, visitors: r.visitors ?? 0 }));

console.log(`Visitors by country, ${isoDay(since)} to ${isoDay(until)} (not committed):`);
console.table(
	data.map((r) => ({
		country: r.country,
		visitors: r.visitors,
		pageviews: r.pageviews,
		band: visitorBand(r.visitors ?? 0),
	}))
);
if (data.length >= 100) console.warn('100 rows returned: smaller countries are grouped as Others.');

if (historyPath) {
	if (!existsSync(historyPath)) appendFileSync(historyPath, 'until,country,visitors,pageviews\n');
	for (const r of data) {
		appendFileSync(
			historyPath,
			`${isoDay(until)},${r.country},${r.visitors ?? 0},${r.pageviews ?? 0}\n`
		);
	}
	console.log(`Appended ${data.length} rows to ${historyPath}`);
}

const current = JSON.parse(readFileSync(DATA_PATH, 'utf8')) as UsageCountriesFile;
const merged = mergeUsageCountries(
	current,
	rows,
	isoDay(until),
	(code) => countries.alpha2ToNumeric(code) ?? null
);
const added = merged.countries.length - current.countries.length;
console.log(
	`${merged.countries.length} countries and regions lit (${added >= 0 ? '+' : ''}${added}).`
);
if (dryRun) console.log('Dry run: nothing written.');
else writeFileSync(DATA_PATH, `${JSON.stringify(merged, null, '\t')}\n`);
