import { BACKBONE_RISE_NM, getHelixXY } from './geometry3d/dnaGeometry';
import type { Vec3 } from './geometry3d/types';

/**
 * A design's look from the plane view, small enough to keep on every saved-document row so the
 * saved-documents list can draw it without loading the design. Coordinates are plane-local nm,
 * x right and y down, as the helix and freeform plane views draw them.
 */
export interface DesignFingerprint {
	/** One view per plane, largest first. */
	views: FingerprintView[];
	/** Helices in the whole design, including any left out of `views` by the caps. */
	helixCount: number;
}

export interface FingerprintView {
	/** Helices seen end-on, flattened as `[x, y, x, y, ...]`. */
	dots: number[];
	/** Helices lying across the plane, flattened as `[x0, y0, x1, y1, ...]`. */
	lines: number[];
}

const MAX_VIEWS = 4;
const MAX_HELICES_PER_VIEW = 2000;
/** A helix whose axis projects shorter than this onto the plane is drawn as a dot. */
const END_ON_MAX_NM = 1;

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isVec3(value: unknown): value is Vec3 {
	return (
		isRecord(value) &&
		typeof value.x === 'number' &&
		typeof value.y === 'number' &&
		typeof value.z === 'number'
	);
}

const round = (v: number) => Math.round(v * 10) / 10;

interface ViewBuilder {
	view: FingerprintView;
	seen: Set<string>;
	helices: number;
}

/**
 * Reads the fingerprint from a stored or saved snapshot (`FoldnanoDocument.toJSON()` shape).
 * Tolerates anything it can't read by skipping it, so a damaged design still gets what is legible.
 */
export function computeDesignFingerprint(snapshot: unknown): DesignFingerprint {
	const builders = new Map<string, ViewBuilder>();
	let helixCount = 0;
	const parts = isRecord(snapshot) && Array.isArray(snapshot.parts) ? snapshot.parts : [];

	parts.forEach((part, partIdx) => {
		if (!isRecord(part) || !Array.isArray(part.virtualHelices)) return;
		const regions = new Map<string, Record<string, unknown>>();
		for (const region of Array.isArray(part.regions) ? part.regions : []) {
			if (isRecord(region) && typeof region.id === 'string') regions.set(region.id, region);
		}

		for (const vh of part.virtualHelices) {
			if (!isRecord(vh)) continue;
			helixCount++;
			const region = typeof vh.regionId === 'string' ? regions.get(vh.regionId) : undefined;
			const key = `${partIdx}:${String(region?.planeId ?? '')}`;
			let builder = builders.get(key);
			if (!builder) {
				builder = { view: { dots: [], lines: [] }, seen: new Set(), helices: 0 };
				builders.set(key, builder);
			}
			if (builder.helices >= MAX_HELICES_PER_VIEW) continue;

			const shape = helixShape(vh, region?.kind);
			if (!shape) continue;
			// Regions split along the helix axis repeat the same cross-section; draw it once.
			const shapeKey = shape.join(',');
			if (builder.seen.has(shapeKey)) continue;
			builder.seen.add(shapeKey);
			builder.helices++;
			(shape.length === 2 ? builder.view.dots : builder.view.lines).push(...shape);
		}
	});

	const views = [...builders.values()]
		.filter((b) => b.helices > 0)
		.sort((a, b) => b.helices - a.helices)
		.slice(0, MAX_VIEWS)
		.map((b) => b.view);
	return { views, helixCount };
}

function helixShape(vh: Record<string, unknown>, kind: unknown): number[] | null {
	const coords = vh.latticeCoords;
	if ((kind === 'HONEYCOMB' || kind === 'SQUARE') && isRecord(coords)) {
		if (typeof coords.col !== 'number' || typeof coords.row !== 'number') return null;
		const { x, y } = getHelixXY(coords.col, coords.row, kind);
		return [round(x), round(y)];
	}
	const frame = vh.localFrame;
	if (!isRecord(frame) || !isVec3(frame.origin) || !isVec3(frame.axis)) return null;
	const { origin, axis } = frame;
	const span = (typeof vh.length === 'number' ? vh.length : 0) * BACKBONE_RISE_NM;
	const dx = axis.x * span;
	const dy = axis.y * span;
	if (Math.hypot(dx, dy) < END_ON_MAX_NM) return [round(origin.x), round(origin.y)];
	return [round(origin.x), round(origin.y), round(origin.x + dx), round(origin.y + dy)];
}
