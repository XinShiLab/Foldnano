<script lang="ts">
	import '../app.css';
	import fn from '$lib/assets/fn.svg';
	import { ModeWatcher } from 'mode-watcher';
	import { Toaster } from '$lib/components/ui/sonner';
	import ErrorLogDialog from '$lib/components/Editor/ErrorLogDialog.svelte';
	import NoticeStack from '$lib/components/NoticeStack.svelte';
	import PrivacyNotice from '$lib/components/PrivacyNotice.svelte';
	import { page } from '$app/state';
	import { OG_IMAGE, SITE_NAME, SITE_ORIGIN } from '$lib/site';
	let { children, data } = $props();

	// Path only: query strings (`?url=`, docs search) would split one page into many for crawlers.
	const canonicalUrl = $derived(`${SITE_ORIGIN}${page.url.pathname}`);
</script>

<svelte:head>
	<link rel="icon" href={fn} />
	<link rel="apple-touch-icon" href="/apple-touch-icon.png" />
	<link rel="canonical" href={canonicalUrl} />
	<meta property="og:url" content={canonicalUrl} />
	<meta property="og:site_name" content={SITE_NAME} />
	<meta property="og:locale" content="en_US" />
	<meta property="og:image" content={OG_IMAGE.url} />
	<meta property="og:image:width" content={String(OG_IMAGE.width)} />
	<meta property="og:image:height" content={String(OG_IMAGE.height)} />
	<meta property="og:image:alt" content={OG_IMAGE.alt} />
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:image" content={OG_IMAGE.url} />
	<meta name="twitter:image:alt" content={OG_IMAGE.alt} />
</svelte:head>

<ModeWatcher />
{@render children?.()}
<Toaster richColors position="bottom-right" />
<ErrorLogDialog />
<NoticeStack>
	<PrivacyNotice dismissed={data.privacyNoticeDismissed} />
</NoticeStack>
