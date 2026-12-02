import type FoldnanoDocument from '../document.svelte';
import type { Part } from '../Part';
import type { DesignIssue } from './designIssue';
import {
	documentOverlapScene,
	findHelixOverlaps,
	type OverlapPlace,
	type OverlapScene,
} from '../overlaps/helixOverlaps';

/** The design, as placed in 3D, puts two duplexes in the same space. */
export const OVERLAP_RULES = ['helix-overlap'] as const;
export type OverlapRule = (typeof OVERLAP_RULES)[number];

/**
 * What a simulation export places: every visible instance of `parts` for an assembly export,
 * or each Part once, in its own frame, for a single-Part export.
 */
export function simulationOverlapScene(
	doc: FoldnanoDocument,
	parts: readonly Part[],
	wholeAssembly: boolean
): OverlapScene {
	if (wholeAssembly) return documentOverlapScene(doc, parts);
	return { parts, placementsOf: () => [{ occurrenceId: null, transform: null }] };
}

/**
 * One warning per pair of regions (or instances) whose duplexes overlap. Overlaps involving
 * ssDNA are left out: where a single strand sits is not known before simulating.
 */
export function checkHelixOverlaps(
	doc: FoldnanoDocument,
	scene: OverlapScene
): DesignIssue<OverlapRule>[] {
	const name = (place: OverlapPlace) => {
		const part = doc.parts.find((p) => p.id === place.partId);
		const region = part?.getRegionById(place.regionId)?.name ?? 'a region';
		const occurrence = place.occurrenceId
			? doc.assembly.occurrences.find((o) => o.id === place.occurrenceId)
			: null;
		const several = doc.assembly.occurrencesOf(place.partId).length > 1;
		return occurrence && several ? `${region} of ${occurrence.name}` : region;
	};
	return findHelixOverlaps(scene)
		.groups.filter((group) => group.clash.contacts > 0)
		.map((group) => {
			const deepest = group.contacts
				.filter((c) => c.kind === 'clash')
				.reduce((a, b) => (b.depth > a.depth ? b : a));
			const { a, b } = deepest;
			const tally = group.clash;
			return {
				rule: 'helix-overlap',
				severity: 'warning',
				message:
					`${name(group.a)} and ${name(group.b)} overlap: helix ${a.vhIndex} (bp ${a.lo}–${a.hi}) ` +
					`runs into helix ${b.vhIndex} (bp ${b.lo}–${b.hi}), up to ${tally.maxDepth.toFixed(2)} nm ` +
					`deep over ${tally.bases} bp on ${tally.helices} helices. A simulation pushes overlapping ` +
					'duplexes apart in its first steps, which can tear the structure: move them apart in the ' +
					'3D view first (Overlaps shows where).',
				anchor: { regionId: a.place.regionId, vhId: a.vhId, vhIndex: a.vhIndex, bp: a.lo },
			};
		});
}
