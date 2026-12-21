// Absolute URLs for search engines and link previews. Fixed to the official host so preview and
// self-hosted deployments still point canonical links and share cards at it.
export const SITE_ORIGIN = 'https://foldnano.xinshilab.com';
export const SITE_NAME = 'Foldnano';

/** Social preview card in `static/`, rendered by `pnpm og-image`. */
export const OG_IMAGE = {
	url: `${SITE_ORIGIN}/og-image.png`,
	width: 1200,
	height: 630,
	alt: 'Foldnano: DNA nanostructure design in your browser, shown with a mixed honeycomb and wireframe design in 3D',
} as const;

/** Public pages, outside the docs, that belong in `sitemap.xml`. */
export const SITEMAP_PATHS: readonly string[] = ['/', '/editor', '/support', '/privacy'];
