import { SITE_ORIGIN } from '$lib/site';

const INDEXED_HOSTNAME = new URL(SITE_ORIGIN).hostname;

/**
 * Only the official host belongs in search results. Internal testing hosts, Vercel preview URLs
 * and self-hosted copies get `noindex`, whether or not the access gate is on.
 */
export function shouldNoindexHost(url: URL): boolean {
	return url.hostname !== INDEXED_HOSTNAME;
}
