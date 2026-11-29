<script lang="ts">
	import Globe from '@lucide/svelte/icons/globe';
	import ZoomIn from '@lucide/svelte/icons/zoom-in';
	import { geoEqualEarth, geoPath } from 'd3-geo';
	import type { Feature, Geometry } from 'geojson';
	import { untrack } from 'svelte';
	import { cubicInOut } from 'svelte/easing';
	import { prefersReducedMotion, Tween } from 'svelte/motion';
	import { feature } from 'topojson-client';
	import type { GeometryCollection, Topology } from 'topojson-specification';
	import countries110m from 'world-atlas/countries-110m.json';

	import { Button } from '$lib/components/ui/button/index.js';
	import type { UsingInstitution } from '$lib/support/support';
	import { fitMapView, type FitOptions, type MapView } from '$lib/support/mapView';
	import type { UsageCountry } from '$lib/support/usageCountries';

	let {
		institutions,
		usageCountries = [],
	}: { institutions: readonly UsingInstitution[]; usageCountries?: readonly UsageCountry[] } =
		$props();

	const uid = $props.id();

	const WIDTH = 960;
	// Crop Antarctica and the far north, where no lab will ever sit.
	const NORTH_LAT = 84;
	const SOUTH_LAT = -58;
	// Sizes below are in screen units at the world view; zoomed in they are divided by the zoom, so
	// dots and the land texture stay the same size on screen.
	const LAND_DOT_SPACING = 6;
	const LAND_DOT_RADIUS = 1.35;
	// Dots closer than this share a tooltip, so close neighbours are all named.
	const NEARBY_RADIUS = 18;
	// Fitted view: padding on each side as a fraction of the dots' spread, and a minimum width
	// (about 60° of longitude in Europe) so two close dots still show their surroundings.
	const FIT_PADDING = 0.35;
	const MIN_FIT_WIDTH = 150;
	// A fit wider than this fraction of the world just shows the world.
	const WORLD_FRACTION = 0.6;
	const ZOOM_MS = 900;
	// Must match the keyframe durations in the style block; used to offset each dot's phase.
	const BREATH_SECONDS = 2.8;
	const RIPPLE_SECONDS = 3.6;
	const GOLDEN = 0.618034;
	const BAND_OPACITY = [0, 0.4, 0.65, 0.95];

	const topology = countries110m as unknown as Topology<{ countries: GeometryCollection }>;
	const allCountries = feature(topology, topology.objects.countries).features;
	const projection = geoEqualEarth().fitWidth(WIDTH, { type: 'Sphere' });
	const path = geoPath(projection);
	const landPath = path({ type: 'FeatureCollection', features: allCountries }) ?? '';
	const top = projection([0, NORTH_LAT])?.[1] ?? 0;
	const bottom = projection([0, SOUTH_LAT])?.[1] ?? WIDTH / 2;
	const WORLD: MapView = { x: 0, y: top, w: WIDTH, h: bottom - top };
	const FIT_OPTIONS: FitOptions = {
		padding: FIT_PADDING,
		minWidth: MIN_FIT_WIDTH,
		worldFraction: WORLD_FRACTION,
	};

	const dots = $derived(
		institutions.flatMap((institution, index) => {
			const point = projection([institution.lng, institution.lat]);
			if (!point) return [];
			// Golden-ratio phases keep neighbouring dots out of step, so overlaps take turns glowing.
			const phase = (index * GOLDEN) % 1;
			return [{ institution, index, x: point[0], y: point[1], phase }];
		})
	);

	const litBands = $derived.by(() => {
		const bandById = new Map(usageCountries.map((c) => [c.numeric, c.band]));
		const bands: { band: number; features: Feature<Geometry>[] }[] = [1, 2, 3].map((band) => ({
			band,
			features: [],
		}));
		for (const country of allCountries) {
			const band = bandById.get(String(country.id));
			if (band) bands[Math.min(band, 3) - 1].features.push(country);
		}
		return bands
			.filter((b) => b.features.length > 0)
			.map((b) => ({
				band: b.band,
				d: path({ type: 'FeatureCollection', features: b.features }) ?? '',
				centroids: b.features.map((f) => path.centroid(f)),
			}));
	});

	const fitted = $derived(
		fitMapView(
			[...dots.map((d): [number, number] => [d.x, d.y]), ...litBands.flatMap((b) => b.centroids)],
			WORLD,
			FIT_OPTIONS
		)
	);
	// The toggle offers the other view: the world from a zoomed default, or the labs alone when
	// lit countries already spread the default over the world.
	const labsView = $derived(
		fitMapView(
			dots.map((d): [number, number] => [d.x, d.y]),
			WORLD,
			FIT_OPTIONS
		)
	);
	const otherView = $derived(fitted === WORLD ? labsView : WORLD);

	let showOther = $state(false);
	const target = $derived(showOther ? otherView : fitted);
	// Starts on the fitted view (also in the server render); only later changes animate.
	const view = new Tween<MapView>(
		untrack(() => fitted),
		{ duration: ZOOM_MS, easing: cubicInOut }
	);
	$effect.pre(() => {
		void view.set(target, { duration: prefersReducedMotion.current ? 0 : ZOOM_MS });
	});

	const zoom = $derived(WORLD.w / view.current.w);

	let hovered = $state<number | null>(null);
	const tooltip = $derived.by(() => {
		const anchor = dots.find((d) => d.index === hovered);
		if (!anchor) return null;
		const v = view.current;
		const nearby = dots
			.filter((d) => Math.hypot(d.x - anchor.x, d.y - anchor.y) <= NEARBY_RADIUS / zoom)
			.map((d) => d.institution);
		return {
			left: ((anchor.x - v.x) / v.w) * 100,
			top: ((anchor.y - v.y) / v.h) * 100,
			nearby,
		};
	});
</script>

<div class="relative overflow-hidden rounded-md">
	<svg
		viewBox="{view.current.x} {view.current.y} {view.current.w} {view.current.h}"
		class="block h-auto w-full"
		role="img"
		aria-label="Map of institutions and countries using Foldnano"
	>
		<defs>
			<pattern
				id="{uid}-land"
				width={LAND_DOT_SPACING / zoom}
				height={LAND_DOT_SPACING / zoom}
				patternUnits="userSpaceOnUse"
			>
				<circle
					cx={LAND_DOT_SPACING / zoom / 2}
					cy={LAND_DOT_SPACING / zoom / 2}
					r={LAND_DOT_RADIUS / zoom}
					class="fill-muted-foreground/35"
				/>
			</pattern>
			{#each litBands as lit (lit.band)}
				<!-- Same grid as the land, so a lit country's dots sit exactly on the grey ones. -->
				<pattern
					id="{uid}-lit-{lit.band}"
					width={LAND_DOT_SPACING / zoom}
					height={LAND_DOT_SPACING / zoom}
					patternUnits="userSpaceOnUse"
				>
					<circle
						cx={LAND_DOT_SPACING / zoom / 2}
						cy={LAND_DOT_SPACING / zoom / 2}
						r={(LAND_DOT_RADIUS * 1.15) / zoom}
						class="fill-primary"
						fill-opacity={BAND_OPACITY[lit.band]}
					/>
				</pattern>
			{/each}
			<radialGradient id="{uid}-glow">
				<stop offset="0%" class="[stop-color:var(--primary)] [stop-opacity:0.55]" />
				<stop offset="100%" class="[stop-color:var(--primary)] [stop-opacity:0]" />
			</radialGradient>
		</defs>

		<path d={landPath} fill="url(#{uid}-land)" />
		{#each litBands as lit (lit.band)}
			<path d={lit.d} fill="url(#{uid}-lit-{lit.band})" />
		{/each}

		{#each dots as dot (dot.institution.rorId)}
			<!-- Hover only adds a tooltip; the list below the map carries the same names. -->
			<g
				role="presentation"
				class="pop"
				style:animation-delay="{0.25 + dot.index * 0.12}s"
				onpointerenter={() => (hovered = dot.index)}
				onpointerleave={() => (hovered = null)}
			>
				<circle
					cx={dot.x}
					cy={dot.y}
					r={5 / zoom}
					class="ripple fill-primary"
					style:animation-delay="{-dot.phase * RIPPLE_SECONDS}s"
				/>
				<circle
					cx={dot.x}
					cy={dot.y}
					r={14 / zoom}
					fill="url(#{uid}-glow)"
					class="breathe"
					style:animation-delay="{-dot.phase * BREATH_SECONDS}s"
				/>
				<circle
					cx={dot.x}
					cy={dot.y}
					r={3.5 / zoom}
					class="core fill-primary stroke-background"
					stroke-width={1.25 / zoom}
					style:animation-delay="{-dot.phase * BREATH_SECONDS}s"
				/>
				<!-- Generous invisible hit area: the visible dot is tiny. -->
				<circle cx={dot.x} cy={dot.y} r={12 / zoom} fill="transparent" />
			</g>
		{/each}
	</svg>

	{#if otherView !== fitted}
		<Button
			size="sm"
			variant="outline"
			class="absolute top-2 right-2 bg-background/80 backdrop-blur"
			onclick={() => (showOther = !showOther)}
		>
			{#if target === WORLD}
				<ZoomIn />Zoom to labs
			{:else}
				<Globe />Show the world
			{/if}
		</Button>
	{/if}

	{#if tooltip}
		<div
			class="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-[calc(100%+14px)] rounded-md border border-border bg-popover px-3 py-2 text-xs whitespace-nowrap text-popover-foreground shadow-md"
			style:left="{tooltip.left}%"
			style:top="{tooltip.top}%"
		>
			{#each tooltip.nearby as institution (institution.rorId)}
				<p>
					<span class="font-medium">{institution.name}</span>
					<span class="text-muted-foreground">· {institution.countryOrRegion}</span>
				</p>
			{/each}
		</div>
	{/if}
</div>

{#if litBands.length > 0}
	<div class="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-muted-foreground">
		<span class="flex items-center gap-1.5">
			<span class="size-2.5 rounded-full border-2 border-background bg-primary ring-1 ring-primary"
			></span>
			Registered lab
		</span>
		<span class="flex items-center gap-1.5">
			<span class="flex gap-0.5">
				{#each [1, 2, 3] as band (band)}
					<span class="size-1.5 rounded-full bg-primary" style:opacity={BAND_OPACITY[band]}></span>
				{/each}
			</span>
			Countries and regions with visitors (anonymous statistics; brighter means more)
		</span>
	</div>
{/if}

<style>
	circle,
	.pop {
		transform-box: fill-box;
		transform-origin: center;
	}

	.ripple {
		opacity: 0;
	}

	@media (prefers-reduced-motion: no-preference) {
		.pop {
			animation: pop 0.6s cubic-bezier(0.34, 1.56, 0.64, 1) both;
		}
		.ripple {
			animation: ripple 3.6s ease-out infinite;
		}
		.breathe {
			animation: breathe 2.8s ease-in-out infinite;
		}
		.core {
			animation: core 2.8s ease-in-out infinite;
		}
	}

	@keyframes pop {
		from {
			transform: scale(0);
			opacity: 0;
		}
		to {
			transform: scale(1);
			opacity: 1;
		}
	}

	@keyframes ripple {
		0% {
			transform: scale(1);
			opacity: 0.45;
		}
		70%,
		100% {
			transform: scale(5);
			opacity: 0;
		}
	}

	@keyframes breathe {
		0%,
		100% {
			opacity: 0.35;
			transform: scale(0.8);
		}
		50% {
			opacity: 1;
			transform: scale(1.15);
		}
	}

	@keyframes core {
		0%,
		100% {
			opacity: 0.6;
		}
		50% {
			opacity: 1;
		}
	}
</style>
