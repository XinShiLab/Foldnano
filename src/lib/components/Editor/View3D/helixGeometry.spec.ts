import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { makeHoneycombPart, addLatticeVh } from '$lib/model/test/testHelpers';
import { Plane } from '$lib/model/Part/Plane.svelte';
import { HoneycombRegion } from '$lib/model/Part/DesignRegion';
import {
	buildPhysicalOffsetMaps,
	getSegmentEndPhysicalIndex,
	getSegmentPhysicalRange,
} from '$lib/model/geometry3d/dnaGeometry';
import { buildScene, stressToColor } from './helixGeometry';

function withMockCanvas<T>(fn: () => T): T {
	const originalGetContext = HTMLCanvasElement.prototype.getContext;
	const mockContext = {
		clearRect() {},
		fillText() {},
		fillStyle: '',
		font: '',
		textAlign: 'center',
		textBaseline: 'middle',
	} as unknown as CanvasRenderingContext2D;
	HTMLCanvasElement.prototype.getContext = (() =>
		mockContext) as unknown as typeof HTMLCanvasElement.prototype.getContext;
	try {
		return fn();
	} finally {
		HTMLCanvasElement.prototype.getContext = originalGetContext;
	}
}

describe('3D insert/skip physical geometry helpers', () => {
	it('preserves ideal bp indices when insert/skip effects are disabled', () => {
		const part = makeHoneycombPart('ideal');
		const vh = addLatticeVh(part, 0, 0);
		const oligo = part.createOligo(vh, 0, 10);
		const seg = [...oligo.segments][0];
		seg.skipsAndInserts = [
			[2, 3],
			[7, -1],
		];

		const offsets = buildPhysicalOffsetMaps(part);
		const range = getSegmentPhysicalRange(seg, false, offsets);

		expect(range).toEqual({ lo: 0, hi: 10, totalNts: 11 });
		expect(getSegmentEndPhysicalIndex(seg, 'fivePrime', false, offsets)).toBe(0);
		expect(getSegmentEndPhysicalIndex(seg, 'threePrime', false, offsets)).toBe(10);
	});

	it('adds inserted nucleotides to rendered length and endpoint phase', () => {
		const part = makeHoneycombPart('insert');
		const vh = addLatticeVh(part, 0, 0);
		const oligo = part.createOligo(vh, 0, 10);
		const seg = [...oligo.segments][0];
		seg.skipsAndInserts = [[5, 4]];

		const offsets = buildPhysicalOffsetMaps(part);
		const range = getSegmentPhysicalRange(seg, true, offsets);

		expect(seg.totalNucleotides).toBe(15);
		expect(range).toEqual({ lo: 0, hi: 14, totalNts: 15 });
		expect(getSegmentEndPhysicalIndex(seg, 'threePrime', true, offsets)).toBe(14);
	});

	it('removes skipped nucleotides from rendered length and endpoint phase', () => {
		const part = makeHoneycombPart('skip');
		const vh = addLatticeVh(part, 0, 0);
		const oligo = part.createOligo(vh, 0, 10);
		const seg = [...oligo.segments][0];
		seg.skipsAndInserts = [[5, -1]];

		const offsets = buildPhysicalOffsetMaps(part);
		const range = getSegmentPhysicalRange(seg, true, offsets);

		expect(seg.totalNucleotides).toBe(10);
		expect(range).toEqual({ lo: 0, hi: 9, totalNts: 10 });
		expect(getSegmentEndPhysicalIndex(seg, 'threePrime', true, offsets)).toBe(9);
	});

	it('handles reverse-orientation strand endpoints with physical indices', () => {
		const part = makeHoneycombPart('reverse');
		const vh = addLatticeVh(part, 0, 0);
		const oligo = part.createOligo(vh, 10, 0);
		const seg = [...oligo.segments][0];
		seg.skipsAndInserts = [[5, 2]];

		const offsets = buildPhysicalOffsetMaps(part);
		const range = getSegmentPhysicalRange(seg, true, offsets);

		expect(range).toEqual({ lo: 0, hi: 12, totalNts: 13 });
		expect(getSegmentEndPhysicalIndex(seg, 'fivePrime', true, offsets)).toBe(12);
		expect(getSegmentEndPhysicalIndex(seg, 'threePrime', true, offsets)).toBe(0);
	});
});

describe('3D crossover stress colors', () => {
	it('keeps length ratios at or below rest length green', () => {
		expect(stressToColor(0).getHexString()).toBe('00cc44');
		expect(stressToColor(0.5).getHexString()).toBe('00cc44');
		expect(stressToColor(1).getHexString()).toBe('00cc44');
	});

	it('maps 5x rest length to yellow and 10x rest length to red', () => {
		expect(stressToColor(5).getHexString()).toBe('ffcc00');
		expect(stressToColor(10).getHexString()).toBe('ff2222');
		expect(stressToColor(20).getHexString()).toBe('ff2222');
	});
});

describe('3D strand selection emphasis', () => {
	it('leaves hidden regions out of the scene and their crossovers with them', () => {
		const part = makeHoneycombPart('hidden-region');
		const vhA = addLatticeVh(part, 0, 0);
		const planeB = new Plane('Plane B', undefined, { x: 0, y: 0, z: 10 });
		const regionB = new HoneycombRegion('Honeycomb 2', planeB.id);
		part.addPlane(planeB);
		part.addRegion(regionB);
		const vhB = regionB.addVhAtCoords(part, 0, 0);
		const oligoA = part.createOligo(vhA, 0, 10, '#ff0000');
		const oligoB = part.createOligo(vhB, 0, 10, '#00ff00');
		[...oligoA.segments][0].threePrime.connectTo([...oligoB.segments][0].fivePrime);
		part.createOligo(vhA, 15, 25, '#ffff00');
		part.createOligo(vhB, 15, 25, '#0000ff');

		const lineColors = (group: THREE.Group) =>
			group.children
				.filter((child): child is LineSegments2 => child instanceof LineSegments2)
				.map((line) => (line.material as LineMaterial).color.getHexString());

		withMockCanvas(() => {
			const shown = buildScene(part);
			expect(shown.labels.children).toHaveLength(2);
			expect(shown.crossovers.children).toHaveLength(1);
			expect(lineColors(shown.group)).toEqual(expect.arrayContaining(['ffff00', '0000ff']));

			const hidden = buildScene(
				part,
				false,
				undefined,
				null,
				null,
				undefined,
				undefined,
				new Set([regionB.id])
			);
			expect(hidden.labels.children).toHaveLength(1);
			expect(hidden.crossovers.children).toHaveLength(0);
			expect(lineColors(hidden.group)).toContain('ffff00');
			expect(lineColors(hidden.group)).not.toContain('0000ff');
		});
	});

	it('dims non-focused strand segments while keeping focused ones solid', () => {
		const part = makeHoneycombPart('focus');
		const vh = addLatticeVh(part, 0, 0);
		const oligoA = part.createOligo(vh, 0, 10, '#ff0000');
		const _oligoB = part.createOligo(vh, 15, 25, '#00ff00');
		const segA = [...oligoA.segments][0];

		withMockCanvas(() => {
			// Regular strand rendering: focus dimming emits raw-color fat lines (the NT model
			// uses watercolor tubes instead). Focus/dim logic is shared across both modes.
			const { group } = buildScene(part, false, undefined, null, new Set([segA]));
			const strandLines = group.children.filter(
				(child) => child instanceof LineSegments2
			) as LineSegments2[];
			const redLine = strandLines.find(
				(line) => (line.material as LineMaterial).color.getHexString() === 'ff0000'
			);
			const greenLine = strandLines.find(
				(line) => (line.material as LineMaterial).color.getHexString() === '00ff00'
			);

			expect(redLine).toBeDefined();
			expect((redLine!.material as LineMaterial).opacity).toBe(1);
			expect(greenLine).toBeDefined();
			expect((greenLine!.material as LineMaterial).transparent).toBe(true);
			expect((greenLine!.material as LineMaterial).opacity).toBe(0.25);
		});
	});

	it('renders the NT model as watercolor backbone tubes and base-pair rungs', () => {
		const part = makeHoneycombPart('nt-model');
		const vh = addLatticeVh(part, 0, 0);
		const oligo = part.createOligo(vh, 0, 5, '#ff0000');
		const complement = part.createOligo(vh, 5, 0, '#00ff00');
		const seg = [...oligo.segments][0];
		const compSeg = [...complement.segments][0];
		seg.skipsAndInserts = [[2, 1]];
		compSeg.skipsAndInserts = [[2, 1]];

		withMockCanvas(() => {
			const { group } = buildScene(part, true);

			// One watercolor backbone tube per contiguous (segment, strand) run — both
			// strands of the duplex.
			const tubes = group.children.filter(
				(child) => child.userData.kind === 'nt-model-backbone-tube'
			);
			expect(tubes).toHaveLength(2);

			// Base-pair rungs: 6 bp + 1 insert = 7 paired layers. Sequence is unassigned, so
			// every rung shares one tone bucket → a single LineSegments2 of 7 segments.
			const rungLines = group.children.filter(
				(child): child is LineSegments2 =>
					child instanceof LineSegments2 && child.userData.kind === 'nt-model-base-rungs'
			);
			expect(rungLines).toHaveLength(1);
			const rungSegments = (
				rungLines[0].geometry.attributes.instanceStart as THREE.InterleavedBufferAttribute
			).count;
			expect(rungSegments).toBe(7);
		});
	});

	it('renders the cartoon NT style as merged outlined tubes and one slab per base', () => {
		const part = makeHoneycombPart('nt-cartoon');
		const vh = addLatticeVh(part, 0, 0);
		const oligo = part.createOligo(vh, 0, 5, '#ff0000');
		part.createOligo(vh, 5, 0, '#00ff00');
		// A focus dims the complement into the see-through context style.
		const focused = new Set(oligo.segments);

		withMockCanvas(() => {
			const { group } = buildScene(
				part,
				true,
				undefined,
				null,
				focused,
				undefined,
				undefined,
				undefined,
				'cartoon'
			);
			const kinds = group.children.map((child) => child.userData.kind);
			expect(kinds).not.toContain('nt-model-backbone-tube');
			// Each role merges into one mesh, and every piece, see-through or not, is outlined.
			expect(kinds.filter((k) => k === 'nt-cartoon-backbone')).toHaveLength(1);
			expect(kinds).toContain('nt-cartoon-backbone-outline');
			expect(kinds).toContain('nt-cartoon-backbone-context');
			expect(kinds).toContain('nt-cartoon-backbone-context-outline');
			expect(kinds).toContain('nt-cartoon-bases-context-outline');

			const slabs = group.children.filter(
				(child): child is THREE.InstancedMesh =>
					child instanceof THREE.InstancedMesh && child.userData.kind === 'nt-cartoon-bases'
			);
			const contextSlabs = group.children.filter(
				(child): child is THREE.InstancedMesh =>
					child instanceof THREE.InstancedMesh && child.userData.kind === 'nt-cartoon-bases-context'
			);
			// 6 bp: one slab per base, split between the focused and the dimmed strand.
			expect(slabs[0].count).toBe(6);
			expect(contextSlabs[0].count).toBe(6);
		});
	});
});
