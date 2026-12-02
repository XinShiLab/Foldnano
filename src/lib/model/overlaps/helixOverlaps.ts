import type { Part } from '$lib/model/Part';
import type FoldnanoDocument from '$lib/model/document.svelte';
import type { OccurrenceTransform } from '$lib/model/Assembly/Occurrence.svelte';
import {
	BACKBONE_RADIUS_NM,
	BACKBONE_RISE_NM,
	rotateVec,
	type Vec3,
} from '$lib/model/geometry3d/dnaGeometry';

// Where the design, as placed in 3D, would put two pieces of DNA in the same space
// (docs/helix-overlaps.md). Each helix is cut into capsules by pairing: a duplex stretch (both
// strands present) gets the B-DNA radius, a single-stranded one the radius the line view draws
// its backbone at. Only two duplex capsules make a clash; anything with ssDNA is "soft", because
// a single strand's drawn path is not where it really sits.

/** B-DNA radius: two duplexes closer than 2 nm axis to axis overlap. */
export const DS_RADIUS_NM = 1.0;
/** The drawn backbone's distance from the axis: the volume the line view sweeps for ssDNA. */
export const SS_RADIUS_NM = BACKBONE_RADIUS_NM;
/** Penetration below this is touching, not overlapping (and keeps float noise out). */
export const OVERLAP_TOLERANCE_NM = 0.05;
/** Near a crossover between two regions the helices are meant to touch. */
const CROSSOVER_GRACE_BP = 4;

export type OverlapKind = 'clash' | 'soft';

/** One stretch of one helix: duplex, or single-stranded on `strandIdx`. */
export interface HelixCapsule {
	vhId: string;
	vhIndex: number;
	regionId: string;
	paired: boolean;
	/** The strand set a single-stranded stretch is on; null for a duplex. */
	strandIdx: 0 | 1 | null;
	lo: number;
	hi: number;
	radius: number;
	/** Part-space axis point at bp 0, and the axis step per bp. */
	origin: Vec3;
	step: Vec3;
}

/** A Part placed in the scene: an assembly instance, or the Part where it is (no instance). */
export interface OverlapPlacement {
	occurrenceId: string | null;
	transform: OccurrenceTransform | null;
}

export interface OverlapScene {
	parts: readonly Part[];
	placementsOf(part: Part): readonly OverlapPlacement[];
}

/** Which instance and region a side of an overlap is in. */
export interface OverlapPlace {
	partId: string;
	occurrenceId: string | null;
	regionId: string;
}

/** The part of one helix inside the other side's volume, with its lab-space axis ends. */
export interface OverlapStretch {
	place: OverlapPlace;
	vhId: string;
	vhIndex: number;
	paired: boolean;
	strandIdx: 0 | 1 | null;
	lo: number;
	hi: number;
	from: Vec3;
	to: Vec3;
	/** The capsule the stretch is on: same key, same capsule (per instance). */
	capsuleKey: string;
	/** Lab-space axis (the point at bp 0, the step per bp) and the capsule's bp range on it. */
	axis: { origin: Vec3; step: Vec3; lo: number; hi: number };
	/** The volume detection tested: the capsule's core segment and radius (lab space). */
	volume: CapsuleVolume;
}

/** A capsule as a segment and a radius: the points within `radius` of `p`–`q`. */
export interface CapsuleVolume {
	p: Vec3;
	q: Vec3;
	radius: number;
}

export interface OverlapContact {
	kind: OverlapKind;
	/** How far the two volumes interpenetrate (nm). */
	depth: number;
	a: OverlapStretch;
	b: OverlapStretch;
	/** Closest points of the two axes (lab space). */
	pointA: Vec3;
	pointB: Vec3;
}

export interface OverlapTally {
	contacts: number;
	/** Distinct helices involved, both sides. */
	helices: number;
	/** Bases inside the other side's volume: duplex bp of both sides for a clash, ssDNA nt otherwise. */
	bases: number;
	maxDepth: number;
}

/** Every overlap between two places (instance + region), summed. */
export interface OverlapGroup {
	key: string;
	a: OverlapPlace;
	b: OverlapPlace;
	contacts: OverlapContact[];
	clash: OverlapTally;
	soft: OverlapTally;
	/** Lab-space bounds of the overlapping stretches, for framing the camera. */
	min: Vec3;
	max: Vec3;
}

export interface OverlapReport {
	/** Groups with a clash first, deepest first. */
	groups: OverlapGroup[];
	clashCount: number;
	softCount: number;
	maxClashDepth: number;
}

export const EMPTY_OVERLAP_REPORT: OverlapReport = Object.freeze({
	groups: [],
	clashCount: 0,
	softCount: 0,
	maxClashDepth: 0,
}) as OverlapReport;

type Range = [number, number];

function intersectRanges(a: readonly Range[], b: readonly Range[]): Range[] {
	const out: Range[] = [];
	let i = 0;
	let j = 0;
	while (i < a.length && j < b.length) {
		const lo = Math.max(a[i][0], b[j][0]);
		const hi = Math.min(a[i][1], b[j][1]);
		if (lo <= hi) out.push([lo, hi]);
		if (a[i][1] < b[j][1]) i++;
		else j++;
	}
	return out;
}

function subtractRanges(a: readonly Range[], cut: readonly Range[]): Range[] {
	const out: Range[] = [];
	for (const [lo, hi] of a) {
		let start = lo;
		for (const [cLo, cHi] of cut) {
			if (cHi < start || cLo > hi) continue;
			if (cLo > start) out.push([start, cLo - 1]);
			start = Math.max(start, cHi + 1);
		}
		if (start <= hi) out.push([start, hi]);
	}
	return out;
}

/** Part-space capsules of every helix, split where the pairing changes. */
export function partCapsules(part: Part): HelixCapsule[] {
	const capsules: HelixCapsule[] = [];
	for (const vh of part.virtualHelices) {
		const s0 = vh.strandSets[0].mergedIntervals;
		const s1 = vh.strandSets[1].mergedIntervals;
		if (s0.length === 0 && s1.length === 0) continue;
		const frame = part.getVirtualHelixFrame(vh);
		const regionId = part.getRegionForVh(vh).id;
		const step = scale(frame.axis, BACKBONE_RISE_NM);
		const add = (ranges: readonly Range[], paired: boolean, strandIdx: 0 | 1 | null) => {
			for (const [lo, hi] of ranges) {
				capsules.push({
					vhId: vh.id,
					vhIndex: vh.index,
					regionId,
					paired,
					strandIdx,
					lo,
					hi,
					radius: paired ? DS_RADIUS_NM : SS_RADIUS_NM,
					origin: frame.origin,
					step,
				});
			}
		};
		const ds = intersectRanges(s0, s1);
		add(ds, true, null);
		add(subtractRanges(s0, ds), false, 0);
		add(subtractRanges(s1, ds), false, 1);
	}
	return capsules;
}

/** Crossover bps between helices of different regions, keyed by both helix ids. */
function crossRegionCrossovers(part: Part): Map<string, Range[]> {
	const out = new Map<string, Range[]>();
	for (const oligo of part.oligos) {
		for (const segment of oligo.segments) {
			const next = segment.threePrime.connectedSegment;
			if (!next) continue;
			const a = segment.inVirtualHelix;
			const b = next.inVirtualHelix;
			if (a === b || a.regionId === b.regionId) continue;
			const pair: Range = [segment.threePrime.index, next.fivePrime.index];
			push(out, `${a.id}|${b.id}`, pair);
			push(out, `${b.id}|${a.id}`, [pair[1], pair[0]]);
		}
	}
	return out;
}

function push<K, V>(map: Map<K, V[]>, key: K, value: V): void {
	const list = map.get(key);
	if (list) list.push(value);
	else map.set(key, [value]);
}

interface LabCapsule {
	capsule: HelixCapsule;
	place: OverlapPlace;
	/** Placement key: same Part placed twice gives two. */
	instance: string;
	crossovers: Map<string, Range[]>;
	origin: Vec3;
	step: Vec3;
	/** The capsule's core segment: bp ends inset by the radius, so stacked ends don't overlap. */
	p: Vec3;
	q: Vec3;
	min: Vec3;
	max: Vec3;
}

function toLab(capsule: HelixCapsule, transform: OccurrenceTransform | null): [Vec3, Vec3] {
	if (!transform) return [capsule.origin, capsule.step];
	const [x, y, z, w] = transform.quaternion;
	const q = { x, y, z, w };
	return [add(rotateVec(q, capsule.origin), transform.position), rotateVec(q, capsule.step)];
}

function labCapsule(
	capsule: HelixCapsule,
	part: Part,
	placement: OverlapPlacement,
	crossovers: Map<string, Range[]>
): LabCapsule {
	const [origin, step] = toLab(capsule, placement.transform);
	const stepLen = Math.hypot(step.x, step.y, step.z);
	// A bp spans half a step either side of its centre.
	const start = axisAt(origin, step, capsule.lo - 0.5);
	const end = axisAt(origin, step, capsule.hi + 0.5);
	const length = (capsule.hi - capsule.lo + 1) * stepLen;
	let p: Vec3;
	let q: Vec3;
	if (length <= 2 * capsule.radius) {
		p = q = scale(add(start, end), 0.5);
	} else {
		const inset = capsule.radius / stepLen;
		p = axisAt(origin, step, capsule.lo - 0.5 + inset);
		q = axisAt(origin, step, capsule.hi + 0.5 - inset);
	}
	const r = capsule.radius;
	return {
		capsule,
		place: {
			partId: part.id,
			occurrenceId: placement.occurrenceId,
			regionId: capsule.regionId,
		},
		instance: `${part.id}:${placement.occurrenceId ?? ''}`,
		crossovers,
		origin,
		step,
		p,
		q,
		min: { x: Math.min(p.x, q.x) - r, y: Math.min(p.y, q.y) - r, z: Math.min(p.z, q.z) - r },
		max: { x: Math.max(p.x, q.x) + r, y: Math.max(p.y, q.y) + r, z: Math.max(p.z, q.z) + r },
	};
}

/**
 * The document as placed: each Part at its visible instances (a Part with none is placed once,
 * where it is). `parts` narrows it, e.g. to what an export holds.
 */
export function documentOverlapScene(
	doc: FoldnanoDocument,
	parts: readonly Part[] = doc.parts
): OverlapScene {
	return {
		parts,
		placementsOf(part) {
			const occurrences = doc.assembly.occurrencesOf(part.id);
			if (occurrences.length === 0) return [{ occurrenceId: null, transform: null }];
			return occurrences
				.filter((o) => o.visible)
				.map((o) => ({ occurrenceId: o.id, transform: o.transform }));
		},
	};
}

/** Every overlap in the scene: across instances, and across regions within one instance. */
export function findHelixOverlaps(scene: OverlapScene): OverlapReport {
	const all: LabCapsule[] = [];
	for (const part of scene.parts) {
		const placements = scene.placementsOf(part);
		if (placements.length === 0) continue;
		const capsules = partCapsules(part);
		if (capsules.length === 0) continue;
		const crossovers = crossRegionCrossovers(part);
		for (const placement of placements) {
			for (const capsule of capsules) all.push(labCapsule(capsule, part, placement, crossovers));
		}
	}

	// Sweep and prune along x: only capsules whose boxes overlap reach the exact test.
	all.sort((a, b) => a.min.x - b.min.x);
	const contacts: OverlapContact[] = [];
	const active: LabCapsule[] = [];
	for (const c of all) {
		for (let i = active.length - 1; i >= 0; i--) {
			if (active[i].max.x < c.min.x) active.splice(i, 1);
		}
		for (const o of active) {
			if (!boxesOverlap(o, c)) continue;
			const contact = testPair(o, c);
			if (contact) contacts.push(contact);
		}
		active.push(c);
	}
	return groupContacts(contacts);
}

function boxesOverlap(a: LabCapsule, b: LabCapsule): boolean {
	return (
		a.min.y <= b.max.y &&
		b.min.y <= a.max.y &&
		a.min.z <= b.max.z &&
		b.min.z <= a.max.z &&
		a.min.x <= b.max.x &&
		b.min.x <= a.max.x
	);
}

function testPair(a: LabCapsule, b: LabCapsule): OverlapContact | null {
	const sameInstance = a.instance === b.instance;
	// Helices of one region sit where its lattice or layout puts them, by design.
	if (sameInstance && a.capsule.regionId === b.capsule.regionId) return null;
	const reach = a.capsule.radius + b.capsule.radius;
	const closest = closestPoints(a.p, a.q, b.p, b.q);
	const depth = reach - closest.distance;
	if (depth <= OVERLAP_TOLERANCE_NM) return null;
	if (sameInstance && nearCrossover(a, b, closest.pa, closest.pb)) return null;

	const kind: OverlapKind = a.capsule.paired && b.capsule.paired ? 'clash' : 'soft';
	const limit = reach - OVERLAP_TOLERANCE_NM;
	return {
		kind,
		depth,
		a: stretch(a, b, closest.pa, limit),
		b: stretch(b, a, closest.pb, limit),
		pointA: closest.pa,
		pointB: closest.pb,
	};
}

function nearCrossover(a: LabCapsule, b: LabCapsule, pa: Vec3, pb: Vec3): boolean {
	const list = a.crossovers.get(`${a.capsule.vhId}|${b.capsule.vhId}`);
	if (!list) return false;
	const bpA = bpAt(a, pa);
	const bpB = bpAt(b, pb);
	return list.some(
		([xa, xb]) =>
			Math.abs(xa - bpA) <= CROSSOVER_GRACE_BP && Math.abs(xb - bpB) <= CROSSOVER_GRACE_BP
	);
}

/** The bps of `self` whose axis point lies within `limit` of the other's core segment. */
function stretch(self: LabCapsule, other: LabCapsule, near: Vec3, limit: number): OverlapStretch {
	const { capsule } = self;
	const inside = (bp: number) =>
		distanceToSegment(axisAt(self.origin, self.step, bp), other.p, other.q) < limit;
	// Distance along an axis to a segment is convex, so the inside bps are one run around the
	// closest point.
	const seed = Math.min(capsule.hi, Math.max(capsule.lo, Math.round(bpAt(self, near))));
	let lo = seed;
	let hi = seed;
	if (inside(seed)) {
		while (lo > capsule.lo && inside(lo - 1)) lo--;
		while (hi < capsule.hi && inside(hi + 1)) hi++;
	}
	return {
		place: self.place,
		vhId: capsule.vhId,
		vhIndex: capsule.vhIndex,
		paired: capsule.paired,
		strandIdx: capsule.strandIdx,
		lo,
		hi,
		from: axisAt(self.origin, self.step, lo - 0.5),
		to: axisAt(self.origin, self.step, hi + 0.5),
		capsuleKey: `${self.instance}:${capsule.vhId}:${capsule.strandIdx ?? 'ds'}:${capsule.lo}`,
		axis: { origin: self.origin, step: self.step, lo: capsule.lo, hi: capsule.hi },
		volume: { p: self.p, q: self.q, radius: capsule.radius },
	};
}

const placeKey = (p: OverlapPlace) => `${p.partId}:${p.occurrenceId ?? ''}:${p.regionId}`;

function emptyTally(): OverlapTally {
	return { contacts: 0, helices: 0, bases: 0, maxDepth: 0 };
}

function groupContacts(contacts: OverlapContact[]): OverlapReport {
	const groups = new Map<string, OverlapGroup>();
	for (const raw of contacts) {
		// The side that sorts first is `a`, so a pair always lands in one group the same way round.
		const swap = placeKey(raw.a.place) > placeKey(raw.b.place);
		const contact: OverlapContact = swap
			? { ...raw, a: raw.b, b: raw.a, pointA: raw.pointB, pointB: raw.pointA }
			: raw;
		const key = `${placeKey(contact.a.place)}~${placeKey(contact.b.place)}`;
		let group = groups.get(key);
		if (!group) {
			group = {
				key,
				a: contact.a.place,
				b: contact.b.place,
				contacts: [],
				clash: emptyTally(),
				soft: emptyTally(),
				min: { ...contact.a.from },
				max: { ...contact.a.from },
			};
			groups.set(key, group);
		}
		group.contacts.push(contact);
		for (const p of [contact.a.from, contact.a.to, contact.b.from, contact.b.to]) {
			group.min = {
				x: Math.min(group.min.x, p.x),
				y: Math.min(group.min.y, p.y),
				z: Math.min(group.min.z, p.z),
			};
			group.max = {
				x: Math.max(group.max.x, p.x),
				y: Math.max(group.max.y, p.y),
				z: Math.max(group.max.z, p.z),
			};
		}
	}

	let clashCount = 0;
	let softCount = 0;
	let maxClashDepth = 0;
	for (const group of groups.values()) {
		for (const kind of ['clash', 'soft'] as const) {
			const list = group.contacts.filter((c) => c.kind === kind);
			const tally = group[kind];
			tally.contacts = list.length;
			tally.maxDepth = Math.max(0, ...list.map((c) => c.depth));
			const helices = new Set<string>();
			// Bases per helix and strand, merged, so a stretch touching two capsules counts once.
			const ranges = new Map<string, Range[]>();
			for (const c of list) {
				for (const s of [c.a, c.b]) {
					const helix = `${placeKey(s.place)}:${s.vhId}`;
					helices.add(helix);
					if (kind === 'soft' && s.paired) continue;
					push(ranges, `${helix}:${s.strandIdx ?? 'ds'}`, [s.lo, s.hi] as Range);
				}
			}
			tally.helices = helices.size;
			tally.bases = [...ranges.values()].reduce((n, list) => n + mergedLength(list), 0);
		}
		clashCount += group.clash.contacts;
		softCount += group.soft.contacts;
		maxClashDepth = Math.max(maxClashDepth, group.clash.maxDepth);
	}

	const sorted = [...groups.values()].sort(
		(x, y) =>
			Number(y.clash.contacts > 0) - Number(x.clash.contacts > 0) ||
			Math.max(y.clash.maxDepth, y.soft.maxDepth) - Math.max(x.clash.maxDepth, x.soft.maxDepth)
	);
	return { groups: sorted, clashCount, softCount, maxClashDepth };
}

function mergedLength(ranges: Range[]): number {
	ranges.sort((a, b) => a[0] - b[0]);
	let total = 0;
	let end = -Infinity;
	for (const [lo, hi] of ranges) {
		const start = Math.max(lo, end + 1);
		if (hi >= start) total += hi - start + 1;
		end = Math.max(end, hi);
	}
	return total;
}

// ── vector helpers ──────────────────────────────────────────────────────────

function add(a: Vec3, b: Vec3): Vec3 {
	return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

function sub(a: Vec3, b: Vec3): Vec3 {
	return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

function scale(a: Vec3, s: number): Vec3 {
	return { x: a.x * s, y: a.y * s, z: a.z * s };
}

function dot(a: Vec3, b: Vec3): number {
	return a.x * b.x + a.y * b.y + a.z * b.z;
}

function axisAt(origin: Vec3, step: Vec3, bp: number): Vec3 {
	return add(origin, scale(step, bp));
}

function bpAt(c: LabCapsule, point: Vec3): number {
	return dot(sub(point, c.origin), c.step) / dot(c.step, c.step);
}

function distanceToSegment(p: Vec3, a: Vec3, b: Vec3): number {
	const ab = sub(b, a);
	const len2 = dot(ab, ab);
	const t = len2 > 0 ? Math.min(1, Math.max(0, dot(sub(p, a), ab) / len2)) : 0;
	const d = sub(p, add(a, scale(ab, t)));
	return Math.hypot(d.x, d.y, d.z);
}

/** Closest points of segments p1–q1 and p2–q2 (Ericson, Real-Time Collision Detection 5.1.9). */
export function closestPoints(
	p1: Vec3,
	q1: Vec3,
	p2: Vec3,
	q2: Vec3
): { pa: Vec3; pb: Vec3; distance: number } {
	const d1 = sub(q1, p1);
	const d2 = sub(q2, p2);
	const r = sub(p1, p2);
	const a = dot(d1, d1);
	const e = dot(d2, d2);
	const f = dot(d2, r);
	const EPS = 1e-12;
	let s: number;
	let t: number;
	if (a <= EPS && e <= EPS) {
		s = t = 0;
	} else if (a <= EPS) {
		s = 0;
		t = clamp01(f / e);
	} else {
		const c = dot(d1, r);
		if (e <= EPS) {
			t = 0;
			s = clamp01(-c / a);
		} else {
			const b = dot(d1, d2);
			const denom = a * e - b * b;
			s = denom > EPS ? clamp01((b * f - c * e) / denom) : 0;
			t = (b * s + f) / e;
			if (t < 0) {
				t = 0;
				s = clamp01(-c / a);
			} else if (t > 1) {
				t = 1;
				s = clamp01((b - c) / a);
			}
		}
	}
	const pa = add(p1, scale(d1, s));
	const pb = add(p2, scale(d2, t));
	const d = sub(pa, pb);
	return { pa, pb, distance: Math.hypot(d.x, d.y, d.z) };
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
