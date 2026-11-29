<script lang="ts">
	import { Group } from 'svelte-konva';
	import type { Part } from '../../../model/Part';
	import OligoSegment from './OligoSegment.svelte';
	import Crossover from './crossover';

	import { getDimensionContext } from './drawingContext';
	import { getEditorViewContext } from '../context/EditorViewContext.svelte';
	import { isOligoHighlighted, type OligoHighlight } from '../context/oligoHighlight';

	interface Props {
		part: Part;
	}

	let { part }: Props = $props();
	const d = getDimensionContext();
	const { dimensions } = d;

	const editorViewContext = getEditorViewContext();
	const highlight: OligoHighlight = $derived({
		flags: editorViewContext.strandViewContext.highlightContext,
		lengthLimits: editorViewContext.strandViewContext.oligoLengthLimits,
	});
</script>

<!-- @component
  Highlights
  Renders the routes (strands) on the StrandViewer according to the highLightContext
  This is a view-only component and does not handle any user interaction.
-->

<Group listening={false}>
	{#each part.oligos as oligo (oligo.id)}
		{#if isOligoHighlighted(oligo, highlight)}
			{#each oligo.segments as segment (segment.id)}
				{@const segmentRow = d.getDisplayRowForVh(segment.inVirtualHelix.id)}
				{#if segmentRow !== null}
					<OligoSegment
						id={segment.id}
						rowIdx={segmentRow}
						start={segment.fivePrime.index}
						end={segment.threePrime.index}
						marks={[segment.fivePrime.isFree, segment.threePrime.isFree]}
						color={oligo.color}
						opacity={0.4}
						strokeWidth={dimensions.strokeWidth * 6}
					/>
					{#if segment.threePrime.connectedEnd}
						{@const connectedEnd = segment.threePrime.connectedEnd}
						{@const connectedRow = d.getDisplayRowForVh(connectedEnd.segment.inVirtualHelix.id)}
						{#if connectedRow !== null}
							<Crossover
								id={`XOVER#${segment.id}#to#${connectedEnd.segment.id}`}
								isConstrained={segment.threePrime.isConstrained && connectedEnd.isConstrained}
								start={[segmentRow, segment.threePrime.index, segment.inStrandIndex]}
								end={[connectedRow, connectedEnd.index, connectedEnd.segment.inStrandIndex]}
								color={oligo.color}
								strokeWidth={dimensions.strokeWidth * 6}
								opacity={0.4}
							/>
						{/if}
					{/if}
				{/if}
			{/each}
		{/if}
	{/each}
</Group>
