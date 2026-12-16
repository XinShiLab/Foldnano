import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import FoldnanoDocument from '$lib/model/document.svelte';
import { Plane } from '$lib/model/Part/Plane.svelte';
import { FreeformRegion } from '$lib/model/Part/DesignRegion';
import type { Part } from '$lib/model/Part';
import type VirtualHelix from '$lib/model/VirtualHelix';
import { BACKBONE_RISE_NM } from '$lib/model/geometry3d/dnaGeometry';
import {
	DS_RADIUS_NM,
	documentOverlapScene,
	findHelixOverlaps,
} from '$lib/model/overlaps/helixOverlaps';
import { createInterferenceMesh, interferenceCylinders } from './overlapShading';

function duplex(part: Part, vh: VirtualHelix, lo: number, hi: number) {
	part.createOligo(vh, lo, hi);
	part.createOligo(vh, hi, lo);
}

/** Region A along z, region B along x crossing it at bp 20 of A, 1.2 nm off its axis. */
function crossing() {
	const doc = new FoldnanoDocument('doc', 'shading');
	const part = doc.addNewPart('FREEFORM');
	const a = part.getDefaultRegion() as FreeformRegion;
	const plane = new Plane('Plane B');
	part.addPlane(plane);
	const b = new FreeformRegion('B', plane.id);
	part.addRegion(b);
	duplex(part, a.addVhAt(part, [0, 0, 0]), 0, 40);
	duplex(
		part,
		b.addVhAt(part, [-20 * BACKBONE_RISE_NM, 1.2, 20 * BACKBONE_RISE_NM], [1, 0, 0]),
		0,
		40
	);
	return findHelixOverlaps(documentOverlapScene(doc));
}

describe('interferenceCylinders', () => {
	it('gives each clashing helix one cylinder, shaded by the other side', () => {
		const report = crossing();
		expect(report.clashCount).toBe(1);

		const cylinders = interferenceCylinders(report);
		expect(cylinders).toHaveLength(2);
		const [contact] = report.groups[0].contacts;
		for (const cylinder of cylinders) {
			expect(cylinder.radius).toBe(DS_RADIUS_NM);
			expect(cylinder.volumes).toHaveLength(1);
			expect([contact.a.volume, contact.b.volume]).toContainEqual(cylinder.volumes[0]);
			// Padded past the stretch, so the patch's edge shows, and centred on the crossing.
			const length = Math.hypot(
				cylinder.to.x - cylinder.from.x,
				cylinder.to.y - cylinder.from.y,
				cylinder.to.z - cylinder.from.z
			);
			expect(length).toBeGreaterThan(2 * DS_RADIUS_NM);
		}
	});

	it('leaves soft overlaps unshaded', () => {
		const doc = new FoldnanoDocument('doc', 'soft');
		const part = doc.addNewPart('FREEFORM');
		const a = part.getDefaultRegion() as FreeformRegion;
		const plane = new Plane('Plane B');
		part.addPlane(plane);
		const b = new FreeformRegion('B', plane.id);
		part.addRegion(b);
		duplex(part, a.addVhAt(part, [0, 0, 0]), 0, 40);
		part.createOligo(b.addVhAt(part, [1.2, 0, 0]), 0, 40);

		const report = findHelixOverlaps(documentOverlapScene(doc));
		expect(report.softCount).toBeGreaterThan(0);
		expect(interferenceCylinders(report)).toEqual([]);
	});

	it('builds a cylinder mesh along the planned axis', () => {
		const [cylinder] = interferenceCylinders(crossing());
		const mesh = createInterferenceMesh(cylinder, '#ef4444', '#94a3b8', 1);
		const from = new THREE.Vector3(cylinder.from.x, cylinder.from.y, cylinder.from.z);
		const to = new THREE.Vector3(cylinder.to.x, cylinder.to.y, cylinder.to.z);

		expect(mesh.position.distanceTo(from.clone().add(to).multiplyScalar(0.5))).toBeCloseTo(0);
		const axis = new THREE.Vector3(0, 1, 0).applyQuaternion(mesh.quaternion);
		expect(axis.dot(to.clone().sub(from).normalize())).toBeCloseTo(1);
	});
});
