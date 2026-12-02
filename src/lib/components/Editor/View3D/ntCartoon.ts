/**
 * ntCartoon.ts
 *
 * Illustration-style ("cartoon") rendering of the NT model: opaque cel-shaded
 * backbone tubes and base slabs with dark outlines; dimmed (context) strands are
 * the same flat shading in see-through grey with a softer grey outline. The
 * alternative to the watercolor style.
 *
 * Outlines use the inverted-hull trick (a back-face copy pushed outward), so it
 * needs no post-processing and works in the on-demand render loop and exports.
 * Geometry is merged per material so a full origami stays at a handful of draw
 * calls.
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type NtModelStyle = 'watercolor' | 'cartoon';

/**
 * Base-slab tone per base, brighter than the watercolor rungs. Partners stay in
 * one family (A·T warm, G·C cool) so pairs still read at a glance.
 */
export const CARTOON_BASE_TONES = {
	A: new THREE.Color(0xffb02e), // amber
	T: new THREE.Color(0xff7a3d), // orange
	G: new THREE.Color(0x14c4c4), // teal
	C: new THREE.Color(0x3a9ee8), // sky blue
	unassigned: new THREE.Color(0xe6e9ee), // near-white (no sequence)
} as const;

type Base = 'A' | 'T' | 'G' | 'C';
const COMPLEMENT: Record<string, Base> = { A: 'T', T: 'A', G: 'C', C: 'G' };
const toneOf = (base: string | undefined) =>
	base && base in COMPLEMENT ? CARTOON_BASE_TONES[base as Base] : CARTOON_BASE_TONES.unassigned;

/**
 * Tone of one base: its own assigned base, else the complement of its partner's,
 * else near-white.
 */
export function cartoonBaseTone(
	nt: { base: string; baseAssigned: boolean },
	partner: { base: string; baseAssigned: boolean } | null
): THREE.Color {
	if (nt.baseAssigned) return toneOf(nt.base.toUpperCase());
	if (partner?.baseAssigned) return toneOf(COMPLEMENT[partner.base.toUpperCase()]);
	return CARTOON_BASE_TONES.unassigned;
}

// ── Tunables (nm unless noted) ──────────────────────────────────────────────
const TUBE_RADIUS_NM = 0.22;
const TUBE_RADIAL_SEGMENTS = 10;
const CROSSOVER_RADIUS_NM = 0.18;
const SLAB_WIDTH_NM = 0.5; // in the base plane, across the base
const SLAB_THICKNESS_NM = 0.2; // along the helix axis (stacking)
const SLAB_UNPAIRED_LENGTH_NM = 0.75;
// Outline: a world-space width so it shrinks with the model when zoomed out,
// clamped to a pixel range so it never vanishes up close or swamps a far view.
const OUTLINE_WORLD_NM = 0.045;
const OUTLINE_MIN_PX = 0.5;
const OUTLINE_MAX_PX = 1.5;
const OUTLINE_COLOR = new THREE.Color(0x1d2026);
// Cel shading (linear colour space): lit tone is lifted toward white and a bit
// more saturated; the shadow band is the base colour scaled down.
const TOON_LIFT = 0.1;
const TOON_SATURATION = 1.2;
const TOON_SHADOW = 0.55;
const CONTEXT_COLOR = new THREE.Color(0xc9ced6);
const CONTEXT_OPACITY = 0.4;
const MIRROR_OPACITY = 0.5;
// See-through pieces get a softer grey line instead of the near-black one.
const CONTEXT_OUTLINE_COLOR = new THREE.Color(0x8a919b);

// One shared uniform: every outline material refreshes it from the renderer it
// is drawn with (the live canvas or an export renderer). The hook sits on the
// material, not the mesh, because instance copies clone meshes but share materials.
const VIEWPORT_HEIGHT = { value: 800 };
const _size = new THREE.Vector2();
function syncViewport(renderer: THREE.WebGLRenderer): void {
	renderer.getSize(_size);
	VIEWPORT_HEIGHT.value = _size.y;
}

// ── Shaders ─────────────────────────────────────────────────────────────────

// Shared vertex transform: instancing (base slabs) + vertex/instance colour.
const TRANSFORM_CHUNK = /* glsl */ `
	vec4 localPos = vec4(position, 1.0);
	vec3 localNormal = normal;
	#ifdef USE_INSTANCING
		localPos = instanceMatrix * localPos;
		localNormal = mat3(instanceMatrix) * localNormal;
	#endif
	vec3 tint = vec3(1.0);
	#ifdef USE_COLOR
		tint = color;
	#endif
	#ifdef USE_INSTANCING_COLOR
		tint = instanceColor;
	#endif
`;

const TOON_VERTEX = /* glsl */ `
	varying vec3 vNormal;
	varying vec3 vViewDir;
	varying vec3 vTint;
	void main() {
		${TRANSFORM_CHUNK}
		vec4 mvPos = modelViewMatrix * localPos;
		vNormal = normalize(normalMatrix * localNormal);
		vViewDir = normalize(-mvPos.xyz);
		vTint = tint;
		gl_Position = projectionMatrix * mvPos;
	}
`;

// Flat cel shading: one bright tone over most of the surface and a single
// shadow band on the far side of a camera-relative light. More bands read as
// glossy plastic on thin tubes, so keep it to two with a soft (anti-aliased) step.
const TOON_FRAGMENT = /* glsl */ `
	uniform vec3 uColor;
	uniform float uUseTint;
	uniform float uLift;
	uniform float uSaturation;
	uniform float uShadow;
	uniform float uOpacity;
	varying vec3 vNormal;
	varying vec3 vViewDir;
	varying vec3 vTint;
	void main() {
		vec3 n = normalize(vNormal);
		vec3 l = normalize(vec3(-0.4, 0.55, 0.75));
		float d = dot(n, l);
		vec3 base = mix(uColor, vTint, uUseTint);
		float luma = dot(base, vec3(0.2126, 0.7152, 0.0722));
		base = clamp(mix(vec3(luma), base, uSaturation), 0.0, 1.0);
		vec3 lit = mix(base, vec3(1.0), uLift);
		vec3 shadow = base * uShadow;
		float t = smoothstep(-0.32, -0.22, d);
		gl_FragColor = vec4(mix(shadow, lit, t), uOpacity);
		#include <colorspace_fragment>
	}
`;

const OUTLINE_VERTEX = /* glsl */ `
	uniform float uViewportHeight;
	uniform float uWorldWidth;
	uniform float uMinPx;
	uniform float uMaxPx;
	uniform float uBoxCorners;
	void main() {
		${TRANSFORM_CHUNK}
		vec3 dir = localNormal;
		#ifdef USE_INSTANCING
			// Boxes have split face normals: push along each face axis instead, so
			// the enlarged copy stays closed at the corners.
			if (uBoxCorners > 0.5) {
				mat3 m = mat3(instanceMatrix);
				dir = normalize(m[0]) * sign(position.x)
					+ normalize(m[1]) * sign(position.y)
					+ normalize(m[2]) * sign(position.z);
			}
		#endif
		vec4 mvPos = modelViewMatrix * localPos;
		vec3 viewDir = normalize(normalMatrix * dir) * length(dir);
		bool ortho = projectionMatrix[3][3] > 0.5;
		float depth = ortho ? 1.0 : -mvPos.z;
		float worldPerPx = 2.0 * depth / (projectionMatrix[1][1] * uViewportHeight);
		float w = clamp(uWorldWidth, uMinPx * worldPerPx, uMaxPx * worldPerPx);
		mvPos.xyz += viewDir * w;
		gl_Position = projectionMatrix * mvPos;
	}
`;

const OUTLINE_FRAGMENT = /* glsl */ `
	uniform vec3 uColor;
	uniform float uOpacity;
	void main() {
		gl_FragColor = vec4(uColor, uOpacity);
		#include <colorspace_fragment>
	}
`;

type Tint = 'vertex' | 'instance' | 'none';

/**
 * Cel-shaded fill. See-through fills still write depth: their outline hull is drawn
 * after them (`renderOrder`), and its back faces inside the silhouette then fail the
 * depth test, so only the rim line shows instead of a darkened tube. `keepDepth`
 * tells `ghostifyGroup` not to turn that off.
 */
function toonMaterial(color: THREE.Color | null, tinted: Tint, opacity = 1) {
	const material = new THREE.ShaderMaterial({
		uniforms: {
			uColor: { value: (color ?? new THREE.Color(0xffffff)).clone() },
			uUseTint: { value: tinted === 'none' ? 0 : 1 },
			uLift: { value: TOON_LIFT },
			uSaturation: { value: TOON_SATURATION },
			uShadow: { value: TOON_SHADOW },
			uOpacity: { value: opacity },
		},
		vertexShader: TOON_VERTEX,
		fragmentShader: TOON_FRAGMENT,
		vertexColors: tinted === 'vertex',
		transparent: opacity < 1,
	});
	material.userData.keepDepth = true;
	return material;
}

function outlineMaterial(
	boxCorners: boolean,
	vertexColors: boolean,
	color = OUTLINE_COLOR,
	seeThrough = false
) {
	const material = new THREE.ShaderMaterial({
		uniforms: {
			uColor: { value: color.clone() },
			uOpacity: { value: 1 },
			uViewportHeight: VIEWPORT_HEIGHT,
			uWorldWidth: { value: OUTLINE_WORLD_NM },
			uMinPx: { value: OUTLINE_MIN_PX },
			uMaxPx: { value: OUTLINE_MAX_PX },
			uBoxCorners: { value: boxCorners ? 1 : 0 },
		},
		vertexShader: OUTLINE_VERTEX,
		fragmentShader: OUTLINE_FRAGMENT,
		// Declares the `color` attribute the shared transform chunk reads.
		vertexColors,
		side: THREE.BackSide,
		// In the transparent pass so it draws after its see-through fill.
		transparent: seeThrough,
	});
	material.userData.keepDepth = true;
	material.onBeforeRender = (renderer) => syncViewport(renderer);
	return material;
}

function withOutline(
	group: THREE.Group,
	fill: THREE.Mesh,
	outlineMat: THREE.ShaderMaterial,
	name: string
): void {
	fill.name = name;
	fill.userData.kind = name;
	fill.frustumCulled = false;
	const hull =
		fill instanceof THREE.InstancedMesh
			? new THREE.InstancedMesh(fill.geometry, outlineMat, fill.count)
			: new THREE.Mesh(fill.geometry, outlineMat);
	if (hull instanceof THREE.InstancedMesh && fill instanceof THREE.InstancedMesh) {
		hull.instanceMatrix = fill.instanceMatrix;
	}
	hull.name = `${name}-outline`;
	hull.userData.kind = `${name}-outline`;
	hull.frustumCulled = false;
	hull.renderOrder = fill.renderOrder + 1;
	group.add(fill, hull);
}

function roleLook(role: CartoonRole, tint: Exclude<Tint, 'none'>, boxCorners: boolean) {
	const vertex = tint === 'vertex';
	if (role === 'solid') {
		return { fill: toonMaterial(null, tint), outline: outlineMaterial(boxCorners, vertex) };
	}
	const fill =
		role === 'context'
			? toonMaterial(CONTEXT_COLOR, 'none', CONTEXT_OPACITY)
			: toonMaterial(null, tint, MIRROR_OPACITY);
	return {
		fill,
		outline: outlineMaterial(boxCorners, vertex, CONTEXT_OUTLINE_COLOR, true),
	};
}

// ── Builder ─────────────────────────────────────────────────────────────────

export type CartoonRole = 'solid' | 'context' | 'mirror';

interface SlabInstance {
	matrix: THREE.Matrix4;
	color: THREE.Color;
}

const _x = new THREE.Vector3();
const _y = new THREE.Vector3();
const _z = new THREE.Vector3();
const _mid = new THREE.Vector3();

/**
 * Collects NT-model pieces during a scene build and emits them as a few merged
 * meshes. Feed it backbone runs, crossover arcs and bases, then call `finish`.
 */
export class NtCartoonBuilder {
	private readonly _tubes = new Map<CartoonRole, THREE.BufferGeometry[]>();
	private readonly _slabs = new Map<CartoonRole, SlabInstance[]>();

	/** A strand run through backbone points, rounded off at both ends. */
	addRun(points: THREE.Vector3[], color: THREE.Color, role: CartoonRole): void {
		if (points.length < 2) return;
		const curve = new THREE.CatmullRomCurve3(points);
		const segments = Math.max(2, (points.length - 1) * 2);
		this._push(
			role,
			new THREE.TubeGeometry(curve, segments, TUBE_RADIUS_NM, TUBE_RADIAL_SEGMENTS, false),
			color
		);
		this._addCap(points[0], TUBE_RADIUS_NM, color, role);
		this._addCap(points[points.length - 1], TUBE_RADIUS_NM, color, role);
	}

	/** A crossover arc; its ends sit inside the run caps it connects. */
	addCrossover(points: THREE.Vector3[], color: THREE.Color, role: CartoonRole): void {
		if (points.length < 2) return;
		const curve = new THREE.CatmullRomCurve3(points);
		this._push(
			role,
			new THREE.TubeGeometry(curve, 16, CROSSOVER_RADIUS_NM, TUBE_RADIAL_SEGMENTS, false),
			color
		);
	}

	/**
	 * One base as a flat slab from its backbone point toward `target` (the pair
	 * midpoint, or a point along a1 for an unpaired base), stacked along `a3`.
	 */
	addBase(
		backbone: THREE.Vector3,
		target: THREE.Vector3,
		a3: THREE.Vector3,
		color: THREE.Color,
		role: CartoonRole
	): void {
		_x.subVectors(target, backbone);
		// Start the slab at the tube surface so it doesn't poke out the far side.
		const fullLength = _x.length();
		const length = fullLength - TUBE_RADIUS_NM * 0.6;
		if (length <= 0.05) return;
		_x.divideScalar(fullLength);
		_z.copy(a3).addScaledVector(_x, -a3.dot(_x)).normalize();
		if (!Number.isFinite(_z.x) || _z.lengthSq() < 0.5) return;
		_y.crossVectors(_z, _x);
		_mid.copy(target).addScaledVector(_x, -length / 2);
		const matrix = new THREE.Matrix4().makeBasis(
			_x.clone().multiplyScalar(length),
			_y.clone().multiplyScalar(SLAB_WIDTH_NM),
			_z.clone().multiplyScalar(SLAB_THICKNESS_NM)
		);
		matrix.setPosition(_mid);
		let list = this._slabs.get(role);
		if (!list) this._slabs.set(role, (list = []));
		list.push({ matrix, color });
	}

	static unpairedTarget(backbone: THREE.Vector3, a1: THREE.Vector3): THREE.Vector3 {
		return backbone.clone().addScaledVector(a1, SLAB_UNPAIRED_LENGTH_NM);
	}

	/** Add the merged tube and instanced slab meshes, each with its outline, to `group`. */
	finish(group: THREE.Group): void {
		for (const [role, geos] of this._tubes) {
			if (geos.length === 0) continue;
			const merged = mergeGeometries(geos, false);
			for (const g of geos) g.dispose();
			if (!merged) continue;
			const look = roleLook(role, 'vertex', false);
			const name = role === 'solid' ? 'nt-cartoon-backbone' : `nt-cartoon-backbone-${role}`;
			withOutline(group, new THREE.Mesh(merged, look.fill), look.outline, name);
		}

		const box = new THREE.BoxGeometry(1, 1, 1);
		let boxUsed = false;
		for (const [role, slabs] of this._slabs) {
			if (slabs.length === 0) continue;
			const look = roleLook(role, 'instance', true);
			const mesh = new THREE.InstancedMesh(boxUsed ? box.clone() : box, look.fill, slabs.length);
			boxUsed = true;
			slabs.forEach((s, i) => {
				mesh.setMatrixAt(i, s.matrix);
				mesh.setColorAt(i, s.color);
			});
			mesh.instanceMatrix.needsUpdate = true;
			if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
			const name = role === 'solid' ? 'nt-cartoon-bases' : `nt-cartoon-bases-${role}`;
			withOutline(group, mesh, look.outline, name);
		}
		if (!boxUsed) box.dispose();
	}

	private _push(role: CartoonRole, geo: THREE.BufferGeometry, color: THREE.Color): void {
		const count = geo.getAttribute('position').count;
		const colors = new Float32Array(count * 3);
		for (let i = 0; i < count; i++) {
			colors[i * 3] = color.r;
			colors[i * 3 + 1] = color.g;
			colors[i * 3 + 2] = color.b;
		}
		geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
		let list = this._tubes.get(role);
		if (!list) this._tubes.set(role, (list = []));
		list.push(geo);
	}

	private _addCap(at: THREE.Vector3, radius: number, color: THREE.Color, role: CartoonRole): void {
		const sphere = new THREE.SphereGeometry(radius, TUBE_RADIAL_SEGMENTS, 6);
		sphere.translate(at.x, at.y, at.z);
		this._push(role, sphere, color);
	}
}
