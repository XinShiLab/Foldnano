import { describe, expect, it } from 'vitest';

import { fitMapView } from './mapView';

const WORLD = { x: 0, y: 40, w: 960, h: 420 };
const OPTIONS = { padding: 0.35, minWidth: 150, worldFraction: 0.6 };

function contains(view: { x: number; y: number; w: number; h: number }, [x, y]: [number, number]) {
	return x >= view.x && x <= view.x + view.w && y >= view.y && y <= view.y + view.h;
}

describe('fitMapView', () => {
	it('shows the world when there is nothing to frame', () => {
		expect(fitMapView([], WORLD, OPTIONS)).toBe(WORLD);
	});

	it('frames two close points at the minimum width, world aspect, both inside', () => {
		const points: [number, number][] = [
			[490, 110],
			[491, 106],
		];
		const view = fitMapView(points, WORLD, OPTIONS);
		expect(view.w).toBe(150);
		expect(view.w / view.h).toBeCloseTo(WORLD.w / WORLD.h);
		for (const p of points) expect(contains(view, p)).toBe(true);
	});

	it('stays inside the world near its edge', () => {
		const view = fitMapView([[2, 45]], WORLD, OPTIONS);
		expect(view.x).toBe(WORLD.x);
		expect(view.y).toBe(WORLD.y);
	});

	it('falls back to the world once points spread over most of it', () => {
		expect(
			fitMapView(
				[
					[150, 150],
					[800, 200],
				],
				WORLD,
				OPTIONS
			)
		).toBe(WORLD);
	});
});
