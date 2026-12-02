import * as THREE from 'three';
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import type { OverlapKind, OverlapReport } from '$lib/model/overlaps/helixOverlaps';
import { createInterferenceMesh, interferenceCylinders } from './overlapShading';

// Helix overlaps in 3D (docs/helix-overlaps.md). One mark per thing, nothing extra: a duplex clash
// is the shaded interfering volume (overlapShading.ts), or with shading off a solid core line
// along each clashing stretch; an overlap involving ssDNA is a dashed line on the single-stranded
// side only, and only when asked for (or its panel row is hovered). Depth and counts live in the
// panel and the badge, not in the scene. Lines draw over everything (no depth test) so they stay
// readable inside a tangle; the lens (dimming the rest of the Part) is the scene's focus set.
// Lab space, from the design positions (the line view's).

export const OVERLAP_COLORS: Record<OverlapKind, string> = {
	clash: '#ef4444',
	soft: '#f59e0b',
};

const CORE_WIDTH_NM = 0.45;
const SS_WIDTH_NM = 0.25;
const FADED_OPACITY = 0.15;
const SHELL_COLOR = '#94a3b8';
const RENDER_ORDER = 20;

export interface OverlapDrawOptions {
	/** Shade the interfering volume of duplex clashes instead of drawing their core lines. */
	shading: boolean;
	/** Mark overlaps involving ssDNA; a hovered group's are marked either way. */
	showSoft: boolean;
}

const DEFAULT_OPTIONS: OverlapDrawOptions = { shading: false, showSoft: false };

export interface OverlapOverlay {
	group: THREE.Group;
	update(report: OverlapReport, hoveredKey: string | null, options?: OverlapDrawOptions): void;
	dispose(): void;
}

export function createOverlapOverlay(): OverlapOverlay {
	const group = new THREE.Group();
	group.name = 'helix-overlaps';

	function clear() {
		for (const child of [...group.children]) {
			const object = child as THREE.Mesh | LineSegments2;
			object.geometry.dispose();
			(object.material as THREE.Material).dispose();
			group.remove(object);
		}
	}

	function addLines(
		positions: number[],
		color: string,
		opacity: number,
		width: number,
		dashed: boolean
	) {
		if (positions.length === 0) return;
		const geometry = new LineSegmentsGeometry();
		geometry.setPositions(new Float32Array(positions));
		const material = new LineMaterial({
			color,
			linewidth: width,
			worldUnits: true,
			dashed,
			dashSize: 0.3,
			gapSize: 0.2,
			transparent: opacity < 1,
			opacity,
			depthTest: false,
			depthWrite: false,
		});
		const line = new LineSegments2(geometry, material);
		if (dashed) line.computeLineDistances();
		line.frustumCulled = false;
		line.renderOrder = RENDER_ORDER;
		group.add(line);
	}

	function update(
		report: OverlapReport,
		hoveredKey: string | null,
		{ shading, showSoft }: OverlapDrawOptions = DEFAULT_OPTIONS
	): void {
		clear();
		const fade = (key: string) => (hoveredKey && hoveredKey !== key ? FADED_OPACITY : 1);
		if (shading) {
			for (const cylinder of interferenceCylinders(report)) {
				const mesh = createInterferenceMesh(
					cylinder,
					OVERLAP_COLORS.clash,
					SHELL_COLOR,
					fade(cylinder.groupKey)
				);
				mesh.renderOrder = RENDER_ORDER - 1;
				group.add(mesh);
			}
		}
		for (const overlap of report.groups) {
			const opacity = fade(overlap.key);
			const clashCores: number[] = [];
			const ssCores: number[] = [];
			const soft = showSoft || hoveredKey === overlap.key;
			for (const contact of overlap.contacts) {
				for (const side of [contact.a, contact.b]) {
					const { from: f, to: t } = side;
					if (contact.kind === 'clash') {
						if (!shading) clashCores.push(f.x, f.y, f.z, t.x, t.y, t.z);
					} else if (soft && !side.paired) {
						// Only the single strand is uncertain; its duplex partner keeps its own colour.
						ssCores.push(f.x, f.y, f.z, t.x, t.y, t.z);
					}
				}
			}
			addLines(clashCores, OVERLAP_COLORS.clash, opacity, CORE_WIDTH_NM, false);
			// Dashed: where a single strand really sits is uncertain.
			addLines(ssCores, OVERLAP_COLORS.soft, opacity, SS_WIDTH_NM, true);
		}
	}

	return { group, update, dispose: clear };
}
