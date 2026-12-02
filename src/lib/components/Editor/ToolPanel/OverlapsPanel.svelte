<script lang="ts">
	import { Switch } from '$lib/components/ui/switch/index.js';
	import { Label } from '$lib/components/ui/label/index.js';
	import type { Part } from '$lib/model/Part';
	import type { OverlapGroup, OverlapPlace, OverlapTally } from '$lib/model/overlaps/helixOverlaps';
	import { OVERLAP_COLORS } from '../View3D/overlapOverlay';
	import { getEditorViewContext } from '../context/EditorViewContext.svelte';

	type Props = { part: Part };
	let { part: _part }: Props = $props();

	const ctx = getEditorViewContext();
	const checker = ctx.overlaps;
	const report = $derived(checker.report);
	const severalParts = $derived(ctx.currentDoc.parts.length > 1);
	// Long lists are capped: the counts above say how many there are.
	const SHOWN = 200;

	function placeLabel(place: OverlapPlace): string {
		const doc = ctx.currentDoc;
		const part = doc.parts.find((p) => p.id === place.partId);
		const region = part?.getRegionById(place.regionId);
		const labels: string[] = [];
		if (part && severalParts) labels.push(part.name);
		if (place.occurrenceId && doc.assembly.occurrencesOf(place.partId).length > 1) {
			const occurrence = doc.assembly.occurrences.find((o) => o.id === place.occurrenceId);
			if (occurrence) labels.push(occurrence.name);
		}
		labels.push(region?.name ?? 'Region');
		return labels.join(' · ');
	}

	function tallyLine(tally: OverlapTally, unit: string): string {
		const helices = `${tally.helices} ${tally.helices === 1 ? 'helix' : 'helices'}`;
		return `${helices} · ${tally.bases} ${unit} · up to ${tally.maxDepth.toFixed(2)} nm`;
	}

	function frame(group: OverlapGroup) {
		ctx.view3DToolbarController?.onFrameBounds?.(group.min, group.max);
	}

	function unhover(key: string) {
		if (checker.hoveredKey === key) checker.hoveredKey = null;
	}
</script>

<div class="flex flex-col gap-3">
	<p class="text-muted-foreground">
		Where helices of different regions, or of different instances, take up the same space as placed
		in 3D. Duplex against duplex is a clash; anything involving single-stranded DNA is only a
		warning, since a single strand's drawn path isn't where it really sits.
	</p>

	<div class="flex items-center justify-between gap-2">
		<Label for="overlaps-show">Show in 3D</Label>
		<Switch id="overlaps-show" bind:checked={ctx.showOverlaps} />
	</div>
	<div class="flex items-center justify-between gap-2">
		<Label for="overlaps-lens">Dim strands not in an overlap</Label>
		<Switch id="overlaps-lens" bind:checked={ctx.overlapLens} disabled={!ctx.showOverlaps} />
	</div>
	<div class="flex items-center justify-between gap-2">
		<Label for="overlaps-shading">Shade clashing volumes</Label>
		<Switch id="overlaps-shading" bind:checked={ctx.overlapShading} disabled={!ctx.showOverlaps} />
	</div>
	<div class="flex items-center justify-between gap-2">
		<Label for="overlaps-soft">Mark ssDNA overlaps in 3D</Label>
		<Switch id="overlaps-soft" bind:checked={ctx.overlapShowSoft} disabled={!ctx.showOverlaps} />
	</div>

	{#if !ctx.showOverlaps}
		<p class="text-muted-foreground">Turn on Show in 3D to check the design.</p>
	{:else if report.groups.length === 0}
		<p class="text-muted-foreground">No overlaps. Move a region or an instance to check again.</p>
	{:else}
		<div class="flex items-center justify-between border-t border-border pt-2">
			<span class="font-semibold">
				Overlaps <span class="tabular-nums">{report.groups.length}</span>
			</span>
			{#if report.groups.length > SHOWN}
				<span class="text-muted-foreground">first {SHOWN} listed</span>
			{/if}
		</div>
		<ul class="-mx-1 flex flex-col">
			{#each report.groups.slice(0, SHOWN) as group (group.key)}
				{@const kind = group.clash.contacts > 0 ? 'clash' : 'soft'}
				<li
					class="rounded px-1 py-1 hover:bg-accent"
					onpointerenter={() => (checker.hoveredKey = group.key)}
					onpointerleave={() => unhover(group.key)}
				>
					<button
						class="flex w-full min-w-0 items-start gap-2 text-left"
						onclick={() => frame(group)}
						title="Frame in the 3D view"
					>
						<span
							class="mt-0.5 size-3 shrink-0 rounded-full"
							style:background-color={OVERLAP_COLORS[kind]}
							aria-hidden="true"
						></span>
						<span class="flex min-w-0 flex-1 flex-col">
							<span class="block truncate">{placeLabel(group.a)}</span>
							<span class="block truncate">↔ {placeLabel(group.b)}</span>
							{#if group.clash.contacts > 0}
								<span class="block text-destructive tabular-nums">
									dsDNA: {tallyLine(group.clash, 'bp')}
								</span>
							{/if}
							{#if group.soft.contacts > 0}
								<span class="block text-amber-600 tabular-nums dark:text-amber-400">
									with ssDNA: {tallyLine(group.soft, 'nt')}
								</span>
							{/if}
						</span>
					</button>
				</li>
			{/each}
		</ul>
	{/if}
</div>
