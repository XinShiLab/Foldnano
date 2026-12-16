import * as THREE from 'three';
import type { Vec3 } from '$lib/model/geometry3d/dnaGeometry';
import type { CapsuleVolume, OverlapReport } from '$lib/model/overlaps/helixOverlaps';

// Interference shading for duplex clashes (docs/helix-overlaps.md § Display). Around each
// clashing stretch the helix is drawn as the solid it stands for, a cylinder of the duplex
// radius, and a fragment shader paints only the part of its surface that lies inside the other
// side's volume (the capsules detection tested). The red patch is the overlap itself: hard-edged,
// as big as the overlap is deep, gone the moment it resolves. The rest of the cylinder is a faint
// shell so the volume reads. Lab space, like the rest of the overlay.

/** At most this many foreign volumes per cylinder: the shader loops over a fixed array. */
export const MAX_VOLUMES = 8;

export interface InterferenceCylinder {
	groupKey: string;
	from: Vec3;
	to: Vec3;
	radius: number;
	/** The volumes this cylinder runs into; the shaded patch is its surface inside them. */
	volumes: CapsuleVolume[];
}

/** One cylinder per clashing capsule (per overlap group), covering its stretches with a margin. */
export function interferenceCylinders(report: OverlapReport): InterferenceCylinder[] {
	interface Entry {
		groupKey: string;
		side: (typeof report.groups)[number]['contacts'][number]['a'];
		lo: number;
		hi: number;
		volumes: Map<string, CapsuleVolume>;
	}
	const entries = new Map<string, Entry>();
	for (const group of report.groups) {
		for (const contact of group.contacts) {
			if (contact.kind !== 'clash') continue;
			for (const [self, other] of [
				[contact.a, contact.b],
				[contact.b, contact.a],
			]) {
				const key = `${group.key}|${self.capsuleKey}`;
				let entry = entries.get(key);
				if (!entry) {
					entry = { groupKey: group.key, side: self, lo: self.lo, hi: self.hi, volumes: new Map() };
					entries.set(key, entry);
				}
				entry.lo = Math.min(entry.lo, self.lo);
				entry.hi = Math.max(entry.hi, self.hi);
				if (entry.volumes.size < MAX_VOLUMES) entry.volumes.set(other.capsuleKey, other.volume);
			}
		}
	}

	return [...entries.values()].map(({ groupKey, side, lo, hi, volumes }) => {
		const { origin, step } = side.axis;
		const stepLen = Math.hypot(step.x, step.y, step.z);
		// The surface inside the other volume reaches past the stretch (which counts axis points)
		// by up to a radius: pad so the patch's edge shows, but stay on the capsule.
		const pad = side.volume.radius / stepLen;
		const start = Math.max(side.axis.lo - 0.5, lo - 0.5 - pad);
		const end = Math.min(side.axis.hi + 0.5, hi + 0.5 + pad);
		const at = (bp: number) => ({
			x: origin.x + step.x * bp,
			y: origin.y + step.y * bp,
			z: origin.z + step.z * bp,
		});
		return {
			groupKey,
			from: at(start),
			to: at(end),
			radius: side.volume.radius,
			volumes: [...volumes.values()],
		};
	});
}

const VERTEX = /* glsl */ `
varying vec3 vWorld;
varying vec3 vNormal;
void main() {
	vec4 world = modelMatrix * vec4(position, 1.0);
	vWorld = world.xyz;
	vNormal = normalize(mat3(modelMatrix) * normal);
	gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const FRAGMENT = /* glsl */ `
#define MAX_VOLUMES ${MAX_VOLUMES}
uniform int uCount;
uniform vec3 uP[MAX_VOLUMES];
uniform vec3 uQ[MAX_VOLUMES];
uniform float uR[MAX_VOLUMES];
uniform vec3 uInside;
uniform vec3 uShell;
uniform float uOpacity;
uniform float uShellOpacity;
varying vec3 vWorld;
varying vec3 vNormal;

float segmentDistance(vec3 x, vec3 a, vec3 b) {
	vec3 ab = b - a;
	float len2 = dot(ab, ab);
	float t = len2 > 0.0 ? clamp(dot(x - a, ab) / len2, 0.0, 1.0) : 0.0;
	return length(x - (a + ab * t));
}

void main() {
	bool inside = false;
	for (int i = 0; i < MAX_VOLUMES; i++) {
		if (i >= uCount) break;
		if (segmentDistance(vWorld, uP[i], uQ[i]) < uR[i]) {
			inside = true;
			break;
		}
	}
	float facing = abs(dot(normalize(vNormal), normalize(cameraPosition - vWorld)));
	if (inside) {
		// Flat colour with a little facing-based shade, so the patch reads as a curved surface.
		gl_FragColor = vec4(uInside * (0.6 + 0.4 * facing), uOpacity);
	} else {
		// A rim-weighted shell: the cylinder's outline shows, its face stays out of the way.
		gl_FragColor = vec4(uShell, uShellOpacity * (1.0 - 0.7 * facing));
	}
}
`;

const RADIAL_SEGMENTS = 32;
const INSIDE_OPACITY = 0.9;
const SHELL_OPACITY = 0.35;

/** A cylinder mesh for `cylinder`, its patch in `insideColor`; `opacity` fades it (hover). */
export function createInterferenceMesh(
	cylinder: InterferenceCylinder,
	insideColor: string,
	shellColor: string,
	opacity: number
): THREE.Mesh {
	const from = new THREE.Vector3(cylinder.from.x, cylinder.from.y, cylinder.from.z);
	const to = new THREE.Vector3(cylinder.to.x, cylinder.to.y, cylinder.to.z);
	const length = Math.max(from.distanceTo(to), 1e-3);
	const geometry = new THREE.CylinderGeometry(
		cylinder.radius,
		cylinder.radius,
		length,
		RADIAL_SEGMENTS,
		1,
		true
	);
	const vec3s = (pick: (v: CapsuleVolume) => Vec3) =>
		Array.from({ length: MAX_VOLUMES }, (_, i) => {
			const v = cylinder.volumes[i];
			return v ? new THREE.Vector3(pick(v).x, pick(v).y, pick(v).z) : new THREE.Vector3();
		});
	const material = new THREE.ShaderMaterial({
		vertexShader: VERTEX,
		fragmentShader: FRAGMENT,
		uniforms: {
			uCount: { value: cylinder.volumes.length },
			uP: { value: vec3s((v) => v.p) },
			uQ: { value: vec3s((v) => v.q) },
			uR: {
				value: Array.from({ length: MAX_VOLUMES }, (_, i) => cylinder.volumes[i]?.radius ?? 0),
			},
			uInside: { value: new THREE.Color(insideColor) },
			uShell: { value: new THREE.Color(shellColor) },
			uOpacity: { value: INSIDE_OPACITY * opacity },
			uShellOpacity: { value: SHELL_OPACITY * opacity },
		},
		transparent: true,
		depthWrite: false,
		side: THREE.DoubleSide,
	});
	const mesh = new THREE.Mesh(geometry, material);
	// CylinderGeometry runs along +Y about its centre.
	mesh.position.copy(from).add(to).multiplyScalar(0.5);
	mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
	mesh.frustumCulled = false;
	return mesh;
}
