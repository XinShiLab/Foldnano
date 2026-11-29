export const REPO_URL = 'https://github.com/XinShiLab/foldnano';
export const CITATION_URL = `${REPO_URL}/blob/main/CITATION.cff`;

// TODO: replace with the Microsoft Forms link for the "Add your lab" registration form.
export const REGISTER_LAB_URL = 'https://forms.office.com/PLACEHOLDER';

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
