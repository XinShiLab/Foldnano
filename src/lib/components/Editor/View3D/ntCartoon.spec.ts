import { describe, expect, it } from 'vitest';
import { CARTOON_BASE_TONES, cartoonBaseTone } from './ntCartoon';

const nt = (base: string, baseAssigned = true) => ({ base, baseAssigned });

describe('cartoonBaseTone', () => {
	it('gives each of the four bases its own tone', () => {
		const tones = ['A', 'T', 'G', 'C'].map((b) => cartoonBaseTone(nt(b), null).getHex());
		expect(new Set(tones).size).toBe(4);
		expect(cartoonBaseTone(nt('g'), null)).toBe(CARTOON_BASE_TONES.G);
	});

	it("falls back to the complement of the partner's assigned base", () => {
		expect(cartoonBaseTone(nt('A', false), nt('G'))).toBe(CARTOON_BASE_TONES.C);
		expect(cartoonBaseTone(nt('C', false), nt('T'))).toBe(CARTOON_BASE_TONES.A);
	});

	it('is near-white without any assigned sequence or for an unknown base', () => {
		expect(cartoonBaseTone(nt('A', false), nt('T', false))).toBe(CARTOON_BASE_TONES.unassigned);
		expect(cartoonBaseTone(nt('A', false), null)).toBe(CARTOON_BASE_TONES.unassigned);
		expect(cartoonBaseTone(nt('N'), null)).toBe(CARTOON_BASE_TONES.unassigned);
	});
});
