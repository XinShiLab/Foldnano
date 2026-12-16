<script lang="ts">
	import type { DesignFingerprint } from '$lib/model/designFingerprint';
	import { HEX_INTERHELIX_NM } from '$lib/model/geometry3d/dnaGeometry';
	import { canvasTheme } from '$lib/canvasEditor/theme.svelte';
	import { cn } from '$lib/utils/utils.js';

	interface Props {
		/** Absent while not computed yet; null when the design couldn't be read. */
		fingerprint: DesignFingerprint | null | undefined;
		/** Rendered edge length in px; strokes keep a minimum on-screen size from it. */
		size: number;
		class?: string;
	}

	let { fingerprint, size, class: className }: Props = $props();

	const HELIX_RADIUS_NM = HEX_INTERHELIX_NM / 2;
	const MIN_DOT_PX = 1.2;
	// Below this on-screen radius an outline would swallow the fill, so helices draw solid.
	const OUTLINE_MIN_RADIUS_PX = 3;
	// Applied to the whole drawing, not per helix, so overlaps don't build up darker patches.
	const DRAWING_OPACITY = 0.55;
	// Views sit side by side at one scale, so their relative sizes stay true.
	const VIEW_GAP_NM = 4;

	const svgSize = $derived(size - 4);

	const layout = $derived.by(() => {
		const views = fingerprint?.views ?? [];
		if (views.length === 0) return null;
		const boxes = views.map((view) => {
			const coords = [...view.dots, ...view.lines];
			const xs = coords.filter((_, i) => i % 2 === 0);
			const ys = coords.filter((_, i) => i % 2 === 1);
			return {
				view,
				x0: Math.min(...xs),
				x1: Math.max(...xs),
				y0: Math.min(...ys),
				y1: Math.max(...ys),
			};
		});
		const height = Math.max(...boxes.map((b) => b.y1 - b.y0));
		let width = -VIEW_GAP_NM;
		const placed = boxes.map(({ view, x0, x1, y0, y1 }) => {
			width += VIEW_GAP_NM;
			const dx = width - x0;
			width += x1 - x0;
			return { view, dx, dy: (height - (y1 - y0)) / 2 - y0 };
		});
		const pxPerNm = svgSize / (Math.max(width, height) + 2 * HELIX_RADIUS_NM);
		const radius = Math.max(HELIX_RADIUS_NM, MIN_DOT_PX / pxPerNm);
		const side = Math.max(width, height) + 2 * radius;
		const outline =
			radius * pxPerNm >= OUTLINE_MIN_RADIUS_PX ? Math.max(radius * 0.16, 1 / pxPerNm) : 0;
		return {
			placed,
			radius,
			outline,
			viewBox: `${(width - side) / 2} ${(height - side) / 2} ${side} ${side}`,
		};
	});
</script>

<!-- Same palette as the plane view's helix circles, so a design looks the way it does there. -->
<div
	class={cn('flex shrink-0 items-center justify-center border border-border', className)}
	class:animate-pulse={fingerprint === undefined}
	class:bg-muted={fingerprint === undefined}
	style:width="{size}px"
	style:height="{size}px"
	aria-hidden="true"
>
	{#if layout}
		{@const fill = canvasTheme.colors.hxVhFill}
		{@const stroke = canvasTheme.colors.hxVhStroke}
		{@const { radius, outline } = layout}
		<svg
			width={svgSize}
			height={svgSize}
			viewBox={layout.viewBox}
			preserveAspectRatio="xMidYMid meet"
			opacity={DRAWING_OPACITY}
		>
			{#each layout.placed as { view, dx, dy }, v (v)}
				<g transform="translate({dx} {dy})" stroke-linecap="round">
					<!-- Outlines first, fills on top, so touching helices merge like in the plane view. -->
					{#each [0, 1] as pass (pass)}
						{#if pass === 0 || outline > 0}
							{#each { length: view.lines.length / 4 }, i (i)}
								<line
									x1={view.lines[i * 4]}
									y1={view.lines[i * 4 + 1]}
									x2={view.lines[i * 4 + 2]}
									y2={view.lines[i * 4 + 3]}
									stroke={pass === 0 ? stroke : fill}
									stroke-width={pass === 0 ? radius * 2 : (radius - outline) * 2}
								/>
							{/each}
						{/if}
					{/each}
					{#each { length: view.dots.length / 2 }, i (i)}
						<circle
							cx={view.dots[i * 2]}
							cy={view.dots[i * 2 + 1]}
							r={outline > 0 ? radius - outline / 2 : radius}
							fill={outline > 0 ? fill : stroke}
							stroke={outline > 0 ? stroke : 'none'}
							stroke-width={outline}
						/>
					{/each}
				</g>
			{/each}
		</svg>
	{/if}
</div>
