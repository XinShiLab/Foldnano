export const REPO_URL = 'https://github.com/XinShiLab/foldnano';
// The bioRxiv preprint, by DOI so it follows new versions; keep in step with CITATION.cff and README.md.
export const CITATION_URL = 'https://doi.org/10.64898/2026.12.18.775071';
export const CITATION_REFERENCE =
	'Claes, T., Vekemans, J., Van Gyes, L. & Shi, X. Foldnano: an extensible open web platform ' +
	'for DNA nanostructure design. bioRxiv (2026).';
export const CITATION_BIBTEX = `@article{claes2026foldnano,
  title   = {{Foldnano}: an extensible open web platform for {DNA} nanostructure design},
  author  = {Claes, Tom and Vekemans, Jorn and Van Gyes, Luka and Shi, Xin},
  journal = {bioRxiv},
  year    = {2026},
  doi     = {10.64898/2026.12.18.775071},
  url     = {https://doi.org/10.64898/2026.12.18.775071}
}`;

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
