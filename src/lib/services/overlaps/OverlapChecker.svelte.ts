import type FoldnanoDocument from '$lib/model/document.svelte';
import type { Part } from '$lib/model/Part';
import type OligoSegment from '$lib/model/Oligo/OligoSegment.svelte';
import {
	documentOverlapScene,
	EMPTY_OVERLAP_REPORT,
	findHelixOverlaps,
	type OverlapReport,
} from '$lib/model/overlaps/helixOverlaps';

export interface OverlapCheckerSettings {
	/** Only computes while the overlaps are shown (docs/helix-overlaps.md). */
	enabled: boolean;
}

/**
 * The open design's helix overlaps as placed in 3D, recomputed whenever the design, a plane or
 * an instance moves while they are shown.
 */
export class OverlapChecker {
	readonly #getDoc: () => FoldnanoDocument;
	readonly #settings: () => OverlapCheckerSettings;
	// The last lens set handed out, reused while its members don't change so the 3D scene, which
	// rebuilds on a new focus set, doesn't rebuild for nothing during a drag.
	#lens: { partId: string; segments: Set<OligoSegment> } | null = null;

	/** The group (panel row) under the pointer; the 3D view fades the others. */
	hoveredKey: string | null = $state(null);

	constructor(getDoc: () => FoldnanoDocument, settings: () => OverlapCheckerSettings) {
		this.#getDoc = getDoc;
		this.#settings = settings;
	}

	readonly report: OverlapReport = $derived.by(() => {
		if (!this.#settings().enabled) return EMPTY_OVERLAP_REPORT;
		return findHelixOverlaps(documentOverlapScene(this.#getDoc()));
	});

	/**
	 * The segments of `part` the 3D view marks, for dimming everything else: both sides of a clash,
	 * and with `includeSoft` the single strand of an overlap involving ssDNA. Null when there are
	 * none. The same Set comes back while its members are unchanged.
	 */
	lensSegments(part: Part, includeSoft: boolean): Set<OligoSegment> | null {
		// A throwaway lookup set; the 3D view only reads membership.
		// eslint-disable-next-line svelte/prefer-svelte-reactivity
		const segments = new Set<OligoSegment>();
		for (const group of this.report.groups) {
			for (const contact of group.contacts) {
				if (contact.kind === 'soft' && !includeSoft) continue;
				for (const side of [contact.a, contact.b]) {
					if (side.place.partId !== part.id) continue;
					if (contact.kind === 'soft' && side.paired) continue;
					const vh = part.getVhById(side.vhId);
					if (!vh) continue;
					const strands = side.strandIdx === null ? vh.strandSets : [vh.strandSets[side.strandIdx]];
					for (const strandSet of strands) {
						for (const segment of strandSet.isRangeOccupiedBy(side.lo, side.hi)) {
							segments.add(segment);
						}
					}
				}
			}
		}
		if (segments.size === 0) {
			this.#lens = null;
			return null;
		}
		const previous = this.#lens;
		if (
			previous?.partId === part.id &&
			previous.segments.size === segments.size &&
			[...segments].every((s) => previous.segments.has(s))
		) {
			return previous.segments;
		}
		this.#lens = { partId: part.id, segments };
		return segments;
	}
}
