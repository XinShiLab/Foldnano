<script lang="ts">
	// Title, description and their link-preview twins for one page. Site-wide tags (image,
	// canonical, site name) come from the root layout.
	interface Props {
		title: string;
		description: string;
		type?: 'website' | 'article';
	}
	let { title, description, type = 'website' }: Props = $props();
</script>

<svelte:head>
	<title>{title}</title>
	<meta name="description" content={description} />
	<meta property="og:title" content={title} />
	<meta property="og:description" content={description} />
	<meta property="og:type" content={type} />
</svelte:head>
