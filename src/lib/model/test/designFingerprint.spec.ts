import { describe, expect, it } from 'vitest';
import FoldnanoDocument from '$lib/model/document.svelte';
import { FreeformRegion, LatticedDesignRegion } from '$lib/model/Part/DesignRegion';
import { computeDesignFingerprint } from '$lib/model/designFingerprint';
import { getHelixXY } from '$lib/model/geometry3d/dnaGeometry';

function honeycombDoc(cells: Array<[number, number]>): FoldnanoDocument {
	const doc = new FoldnanoDocument('doc', 'honeycomb');
	const part = doc.addNewPart('HONEYCOMB');
	const region = part.getDefaultRegion() as LatticedDesignRegion;
	for (const [col, row] of cells) region.addVhAtCoords(part, col, row);
	return doc;
}

describe('computeDesignFingerprint', () => {
	it('draws a lattice design as one dot per helix at its plane-view position', () => {
		const fp = computeDesignFingerprint(
			honeycombDoc([
				[0, 0],
				[1, 0],
				[0, 1],
			]).snapshot()
		);

		expect(fp.helixCount).toBe(3);
		expect(fp.views).toHaveLength(1);
		expect(fp.views[0].lines).toEqual([]);
		const { x, y } = getHelixXY(1, 0, 'HONEYCOMB');
		expect(fp.views[0].dots).toHaveLength(6);
		expect(fp.views[0].dots.slice(2, 4)).toEqual([
			Math.round(x * 10) / 10,
			Math.round(y * 10) / 10,
		]);
	});

	it('draws freeform helices end-on as dots and helices lying in the plane as lines', () => {
		const doc = new FoldnanoDocument('doc', 'freeform');
		const part = doc.addNewPart('FREEFORM');
		const region = part.getDefaultRegion() as FreeformRegion;
		region.addVhAt(part, [5, 6, 0], [0, 0, 1]);
		region.addVhAt(part, [0, 0, 0], [1, 0, 0]);

		const [view] = computeDesignFingerprint(doc.snapshot()).views;

		expect(view.dots).toEqual([5, 6]);
		expect(view.lines).toHaveLength(4);
		expect(view.lines.slice(0, 3)).toEqual([0, 0, expect.any(Number)]);
		expect(view.lines[2]).toBeGreaterThan(1);
	});

	it('gives an empty design no views', () => {
		const fp = computeDesignFingerprint(honeycombDoc([]).snapshot());

		expect(fp).toEqual({ views: [], helixCount: 0 });
	});

	it('skips what it cannot read instead of throwing', () => {
		expect(computeDesignFingerprint(null)).toEqual({ views: [], helixCount: 0 });
		expect(
			computeDesignFingerprint({ parts: [{ virtualHelices: [{ regionId: 'missing' }, 7] }] })
		).toEqual({ views: [], helixCount: 1 });
	});
});
