/** A rectangle of the projected map, in the same units as an SVG viewBox. */
export interface MapView {
	readonly x: number;
	readonly y: number;
	readonly w: number;
	readonly h: number;
}

export interface FitOptions {
	/** Added on each side, as a fraction of the points' spread. */
	readonly padding: number;
	/** Narrowest view, so a few close points still show their surroundings. */
	readonly minWidth: number;
	/** A fit wider than this fraction of the world returns the world itself. */
	readonly worldFraction: number;
}

/**
 * The view that frames every point with padding, at the world's aspect ratio and inside it.
 * Returns `world` itself (same object) when there is nothing to frame or the fit would be most of
 * the world anyway, so callers can compare by identity.
 */
export function fitMapView(
	points: readonly (readonly [number, number])[],
	world: MapView,
	options: FitOptions
): MapView {
	const finite = points.filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y));
	if (finite.length === 0) return world;
	const aspect = world.w / world.h;
	const xs = finite.map((p) => p[0]);
	const ys = finite.map((p) => p[1]);
	const minX = Math.min(...xs);
	const maxX = Math.max(...xs);
	const minY = Math.min(...ys);
	const maxY = Math.max(...ys);
	const spreadW = (maxX - minX) * (1 + 2 * options.padding);
	const spreadH = (maxY - minY) * (1 + 2 * options.padding);
	const w = Math.max(spreadW, spreadH * aspect, options.minWidth);
	if (w >= world.w * options.worldFraction) return world;
	const h = w / aspect;
	const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);
	return {
		x: clamp((minX + maxX) / 2 - w / 2, world.x, world.x + world.w - w),
		y: clamp((minY + maxY) / 2 - h / 2, world.y, world.y + world.h - h),
		w,
		h,
	};
}
