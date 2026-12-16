export const REPO_URL = 'https://github.com/XinShiLab/foldnano';
export const CITATION_URL = `${REPO_URL}/blob/main/CITATION.cff`;

// The "Add your lab" Microsoft Forms registration form (KU Leuven account).
export const REGISTER_LAB_URL = 'https://forms.cloud.microsoft/e/n7f7SmJrF6';

// Wording agreed with the grants; keep it verbatim, and in step with README.md § Funding.
export const FUNDING_STATEMENT =
	'This work is supported by the European Research Council (ERC) under the European Union’s ' +
	'Horizon Europe research and innovation programme (Grant Agreement No. 101164972, project ' +
	'acronym MembraneMachines), and the KU Leuven C1 project (3E240488).';

export interface UsingInstitution {
	readonly name: string;
	readonly countryOrRegion: string;
	/** ISO 3166-1 alpha-2, for counting and the map; the display name is `countryOrRegion`. */
	readonly countryCode: string;
	readonly rorId: string;
	readonly lat: number;
	readonly lng: number;
}

/**
 * Institutions that agreed to be listed publicly. Curated by hand from the opt-in registration
 * form; names and coordinates follow their ROR record. Never add people's names or emails here.
 */
export const USING_INSTITUTIONS: readonly UsingInstitution[] = [
	{
		name: 'KU Leuven',
		countryOrRegion: 'Belgium',
		countryCode: 'BE',
		rorId: 'https://ror.org/05f950310',
		lat: 50.87959,
		lng: 4.70093,
	},
	{
		name: 'Utrecht University',
		countryOrRegion: 'Netherlands',
		countryCode: 'NL',
		rorId: 'https://ror.org/04pp8hn57',
		lat: 52.09083,
		lng: 5.12222,
	},
];
