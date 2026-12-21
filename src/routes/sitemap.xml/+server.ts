import type { RequestHandler } from './$types';
import { docHref } from '$lib/docs/doc-markdown';
import { listDocPages } from '$lib/server/docsContent';
import { SITE_ORIGIN, SITEMAP_PATHS } from '$lib/site';

// Not behind the beta gate: it lists URLs only, and those pages enforce the gate themselves.
export const GET: RequestHandler = () => {
	const paths = [...SITEMAP_PATHS, ...listDocPages().map(docHref)];
	const body = [
		'<?xml version="1.0" encoding="UTF-8"?>',
		'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
		...paths.map((p) => `\t<url><loc>${SITE_ORIGIN}${p}</loc></url>`),
		'</urlset>',
		'',
	].join('\n');
	return new Response(body, {
		headers: {
			'Content-Type': 'application/xml; charset=utf-8',
			'Cache-Control': 'public, max-age=3600',
		},
	});
};
