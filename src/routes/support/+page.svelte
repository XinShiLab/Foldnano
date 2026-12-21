<script lang="ts">
	import { resolve } from '$app/paths';

	import SeoMeta from '$lib/components/SeoMeta.svelte';
	import CitationBlock from '$lib/components/support/CitationBlock.svelte';
	import UsersMap from '$lib/components/support/UsersMap.svelte';
	import { Button } from '$lib/components/ui/button/index.js';
	import { REGISTER_LAB_URL, REPO_URL, USING_INSTITUTIONS } from '$lib/support/support';
	import usageCountries from '$lib/support/usage-countries.json';

	const regionCount = new Set(USING_INSTITUTIONS.map((i) => i.countryCode)).size;
	const visitorRegionCount = usageCountries.countries.length;
	const sortedInstitutions = [...USING_INSTITUTIONS].sort(
		(a, b) => a.countryOrRegion.localeCompare(b.countryOrRegion) || a.name.localeCompare(b.name)
	);

	const ASKS = [
		{
			title: 'Add your lab',
			text: 'Tell us your institution and country or region. It takes two minutes and needs no account. We list your institution here only if you agree.',
			label: 'Add your lab',
			href: REGISTER_LAB_URL,
			primary: true,
		},
		{
			title: 'Star the repository',
			text: 'A GitHub star is a quick public vote that funders can see.',
			label: 'Star on GitHub',
			href: REPO_URL,
			primary: false,
		},
	] as const;
</script>

<SeoMeta
	title="Support Foldnano"
	description="Foldnano is free and open source. See which institutions use it and add your lab."
/>

<main class="min-h-dvh bg-background px-4 py-10 text-foreground">
	<div class="mx-auto max-w-4xl space-y-10">
		<header class="space-y-3">
			<p class="text-sm"><a href={resolve('/')} class="underline">Foldnano</a></p>
			<h1 class="text-3xl font-extrabold">Support Foldnano</h1>
			<p class="max-w-2xl text-muted-foreground">
				Foldnano is free, open source and funded by research grants. Funders want to know who uses
				it, so these small steps help keep it going. None of them is needed to use the app, and
				Foldnano never asks you to sign up.
			</p>
		</header>

		<section class="grid gap-4 sm:grid-cols-2">
			{#each ASKS as ask (ask.title)}
				<div class="flex flex-col gap-3 rounded-lg border border-border bg-card p-4">
					<h2 class="font-semibold">{ask.title}</h2>
					<p class="flex-1 text-sm text-muted-foreground">{ask.text}</p>
					<Button
						size="sm"
						variant={ask.primary ? 'default' : 'outline'}
						href={ask.href}
						target="_blank"
						rel="noopener">{ask.label}</Button
					>
				</div>
			{/each}
			<div class="flex flex-col gap-3 rounded-lg border border-border bg-card p-4 sm:col-span-2">
				<h2 class="font-semibold">Cite Foldnano</h2>
				<p class="text-sm text-muted-foreground">
					If Foldnano helped with a paper, poster or thesis, please cite our bioRxiv preprint.
				</p>
				<CitationBlock />
			</div>
		</section>

		<section class="space-y-4">
			<div>
				<h2 class="text-xl font-bold">Used at</h2>
				<p class="text-sm text-muted-foreground">
					{USING_INSTITUTIONS.length}
					{USING_INSTITUTIONS.length === 1 ? 'institution' : 'institutions'} in {regionCount}
					{regionCount === 1 ? 'country or region' : 'countries and regions'}, from labs that chose
					to be listed. Many more use Foldnano without telling us{#if visitorRegionCount > 0}: our
						anonymous statistics show visitors from {visitorRegionCount}
						{visitorRegionCount === 1 ? 'country or region' : 'countries and regions'}{/if}.
				</p>
			</div>
			<div class="rounded-lg border border-border bg-card p-2 sm:p-4">
				<UsersMap institutions={USING_INSTITUTIONS} usageCountries={usageCountries.countries} />
			</div>
			<ul class="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
				{#each sortedInstitutions as institution (institution.rorId)}
					<li>
						<span class="font-medium">{institution.name}</span>
						<span class="text-muted-foreground">· {institution.countryOrRegion}</span>
					</li>
				{/each}
			</ul>
			<!-- eslint-disable svelte/no-navigation-without-resolve -- external form link -->
			<p class="text-sm text-muted-foreground">
				Missing your institution? <a
					href={REGISTER_LAB_URL}
					target="_blank"
					rel="noopener"
					class="text-foreground underline">Add your lab</a
				>. To change or remove an entry, contact Prof. Xin Shi at KU Leuven. See also
				<a href={resolve('/privacy')} class="text-foreground underline">Privacy</a>.
			</p>
			<!-- eslint-enable svelte/no-navigation-without-resolve -->
		</section>
	</div>
</main>
