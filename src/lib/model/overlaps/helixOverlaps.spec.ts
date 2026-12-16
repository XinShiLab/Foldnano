import { describe, expect, it } from 'vitest';
import FoldnanoDocument from '$lib/model/document.svelte';
import { Plane } from '$lib/model/Part/Plane.svelte';
import { FreeformRegion } from '$lib/model/Part/DesignRegion';
import type { Part } from '$lib/model/Part';
import type VirtualHelix from '$lib/model/VirtualHelix';
import { BACKBONE_RISE_NM } from '$lib/model/geometry3d/dnaGeometry';
import { addLatticeVh } from '$lib/model/test/testHelpers';
import {
	closestPoints,
	documentOverlapScene,
	findHelixOverlaps,
	partCapsules,
} from './helixOverlaps';
import { checkHelixOverlaps, simulationOverlapScene } from '$lib/model/checks/overlaps';

const RISE = BACKBONE_RISE_NM;

function duplex(part: Part, vh: VirtualHelix, lo: number, hi: number) {
	part.createOligo(vh, lo, hi);
	part.createOligo(vh, hi, lo);
}

/** A freeform Part with regions A and B, each on its own plane at the origin. */
function twoRegions() {
	const doc = new FoldnanoDocument('doc', 'overlaps');
	const part = doc.addNewPart('FREEFORM');
	const a = part.getDefaultRegion() as FreeformRegion;
	const plane = new Plane('Plane B');
	part.addPlane(plane);
	const b = new FreeformRegion('B', plane.id);
	part.addRegion(b);
	return { doc, part, a, b };
}

const report = (doc: FoldnanoDocument) => findHelixOverlaps(documentOverlapScene(doc));

describe('partCapsules', () => {
	it('splits a helix into duplex and single-stranded stretches', () => {
		const { part, a } = twoRegions();
		const vh = a.addVhAt(part, [0, 0, 0]);
		part.createOligo(vh, 0, 30);
		part.createOligo(vh, 20, 10);

		const capsules = partCapsules(part).map(({ paired, strandIdx, lo, hi }) => ({
			paired,
			strandIdx,
			lo,
			hi,
		}));
		expect(capsules).toEqual([
			{ paired: true, strandIdx: null, lo: 10, hi: 20 },
			{ paired: false, strandIdx: 0, lo: 0, hi: 9 },
			{ paired: false, strandIdx: 0, lo: 21, hi: 30 },
		]);
	});
});

describe('findHelixOverlaps', () => {
	it('reports two duplexes of different regions closer than 2 nm as a clash', () => {
		const { doc, part, a, b } = twoRegions();
		duplex(part, a.addVhAt(part, [0, 0, 0]), 0, 40);
		duplex(part, b.addVhAt(part, [1.5, 0, 0]), 0, 40);

		const result = report(doc);
		expect(result.clashCount).toBeGreaterThan(0);
		expect(result.softCount).toBe(0);
		expect(result.maxClashDepth).toBeCloseTo(0.5, 5);
		const [group] = result.groups;
		expect(group.clash.helices).toBe(2);
		expect(group.clash.bases).toBe(82);
		expect(new Set([group.a.regionId, group.b.regionId])).toEqual(new Set([a.id, b.id]));
	});

	it('calls an overlap involving ssDNA soft, never a clash', () => {
		const { doc, part, a, b } = twoRegions();
		duplex(part, a.addVhAt(part, [0, 0, 0]), 0, 40);
		part.createOligo(b.addVhAt(part, [1.2, 0, 0]), 0, 40);

		const result = report(doc);
		expect(result.clashCount).toBe(0);
		expect(result.softCount).toBeGreaterThan(0);
		const [group] = result.groups;
		expect(group.soft.maxDepth).toBeCloseTo(1.0 + 0.8518 - 1.2, 3);
	});

	it('leaves helices of one region alone, and regions far apart', () => {
		const { doc, part, a, b } = twoRegions();
		duplex(part, a.addVhAt(part, [0, 0, 0]), 0, 40);
		duplex(part, a.addVhAt(part, [1.5, 0, 0]), 0, 40);
		duplex(part, b.addVhAt(part, [6, 0, 0]), 0, 40);

		expect(report(doc).groups).toEqual([]);
	});

	it('lets helices stack end to end without overlapping', () => {
		const { doc, part, a, b } = twoRegions();
		duplex(part, a.addVhAt(part, [0, 0, 0]), 0, 20);
		duplex(part, b.addVhAt(part, [0, 0, 21 * RISE]), 0, 20);

		expect(report(doc).groups).toEqual([]);
	});

	it('ignores the touch where a crossover joins two regions', () => {
		const build = (joined: boolean) => {
			const { doc, part, a, b } = twoRegions();
			const vhA = a.addVhAt(part, [0, 0, 0]);
			const vhB = b.addVhAt(part, [0.3, 0, 20 * RISE], [1, 0, 0]);
			const up = part.createOligo(vhA, 0, 20);
			part.createOligo(vhA, 20, 0);
			const across = part.createOligo(vhB, 0, 20);
			part.createOligo(vhB, 20, 0);
			if (joined) part.connectSegmentEnds([...up.segments][0], [...across.segments][0]);
			return report(doc);
		};

		expect(build(false).clashCount).toBeGreaterThan(0);
		expect(build(true).groups).toEqual([]);
	});

	it('finds two instances of one Part placed into each other', () => {
		const doc = new FoldnanoDocument('doc', 'instances');
		const part = doc.addNewPart('HONEYCOMB');
		duplex(part, addLatticeVh(part, 0, 0), 0, 41);
		const placed = (x: number) =>
			doc.assembly.add(part.id, 'copy', {
				transform: { position: { x, y: 0, z: 0 }, quaternion: [0, 0, 0, 1] },
			});

		const copy = placed(1);
		const result = report(doc);
		expect(result.clashCount).toBe(1);
		expect(result.maxClashDepth).toBeCloseTo(1, 5);
		const [group] = result.groups;
		expect(new Set([group.a.occurrenceId, group.b.occurrenceId])).toEqual(
			new Set(doc.assembly.occurrencesOf(part.id).map((o) => o.id))
		);

		copy.visible = false;
		expect(report(doc).groups).toEqual([]);
		copy.visible = true;
		copy.transform = { position: { x: 10, y: 0, z: 0 }, quaternion: [0, 0, 0, 1] };
		expect(report(doc).groups).toEqual([]);
	});
});

describe('closestPoints', () => {
	it('finds the closest points of two crossing segments', () => {
		const { pa, pb, distance } = closestPoints(
			{ x: -1, y: 0, z: 0 },
			{ x: 1, y: 0, z: 0 },
			{ x: 0, y: -1, z: 0.5 },
			{ x: 0, y: 1, z: 0.5 }
		);
		expect(distance).toBeCloseTo(0.5);
		expect(pa).toEqual({ x: 0, y: 0, z: 0 });
		expect(pb.z).toBeCloseTo(0.5);
	});
});

describe('checkHelixOverlaps', () => {
	it('warns once per clashing pair of regions, and never for ssDNA', () => {
		const { doc, part, a, b } = twoRegions();
		const vhA = a.addVhAt(part, [0, 0, 0]);
		duplex(part, vhA, 0, 40);
		duplex(part, b.addVhAt(part, [1.5, 0, 0]), 0, 40);
		part.createOligo(b.addVhAt(part, [-1.2, 0, 0]), 0, 40);

		const issues = checkHelixOverlaps(doc, simulationOverlapScene(doc, [part], false));
		expect(issues).toHaveLength(1);
		expect(issues[0]).toMatchObject({ rule: 'helix-overlap', severity: 'warning' });
		expect(issues[0].message).toContain('0.50 nm');
	});

	it('places each Part once for a single-Part export, at every instance for an assembly', () => {
		const doc = new FoldnanoDocument('doc', 'instances');
		const part = doc.addNewPart('HONEYCOMB');
		duplex(part, addLatticeVh(part, 0, 0), 0, 41);
		doc.assembly.add(part.id, 'copy', {
			transform: { position: { x: 1, y: 0, z: 0 }, quaternion: [0, 0, 0, 1] },
		});

		expect(checkHelixOverlaps(doc, simulationOverlapScene(doc, [part], false))).toEqual([]);
		expect(checkHelixOverlaps(doc, simulationOverlapScene(doc, [part], true))).toHaveLength(1);
	});
});
