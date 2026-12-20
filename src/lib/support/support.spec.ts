import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { CITATION_BIBTEX, CITATION_REFERENCE, CITATION_URL } from './support';

const DOI = CITATION_URL.replace('https://doi.org/', '');

describe('citation', () => {
	it('gives the same reference and BibTeX in README.md', () => {
		const readme = readFileSync('README.md', 'utf8');
		expect(readme).toContain(CITATION_BIBTEX);
		const unwrapped = readme.replace(/\n> /g, ' ').replace(/_bioRxiv_/g, 'bioRxiv');
		expect(unwrapped).toContain(`${CITATION_REFERENCE} <${CITATION_URL}>`);
	});

	it('is the preferred citation in CITATION.cff', () => {
		const preferred = readFileSync('CITATION.cff', 'utf8').split('preferred-citation:')[1];
		expect(preferred).toContain(`doi: ${DOI}\n`);
	});
});
