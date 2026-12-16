import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import FoldnanoDocument from '$lib/model/document.svelte';
import type { LatticedDesignRegion } from '$lib/model/Part/DesignRegion';
import { FoldnanoIndexedDb } from '../indexeddb/FoldnanoIndexedDb';

function designSnapshot(id: string): object {
	const doc = new FoldnanoDocument(id, 'six helices');
	const part = doc.addNewPart('HONEYCOMB');
	const region = part.getDefaultRegion() as LatticedDesignRegion;
	for (let col = 0; col < 6; col++) region.addVhAtCoords(part, col, 0);
	return doc.snapshot();
}

describe('saved-document fingerprints', () => {
	let db: FoldnanoIndexedDb;

	beforeEach(() => {
		db = new FoldnanoIndexedDb(`test-fingerprints-${crypto.randomUUID()}`);
	});

	afterEach(async () => {
		await db.delete();
	});

	it('lists every saved design with a fingerprint of its snapshot', async () => {
		await db.saveDocument('doc-1', designSnapshot('doc-1'));

		const [listed] = await db.getDocumentList();

		expect(listed.fingerprint?.helixCount).toBe(6);
		expect(listed.fingerprint?.views[0].dots).toHaveLength(12);
	});

	it('fills designs saved before fingerprints existed, once', async () => {
		await db.saveDocument('doc-1', designSnapshot('doc-1'));
		await db.documents.update('doc-1', { fingerprint: undefined });
		expect((await db.getDocumentList())[0].fingerprint).toBeUndefined();

		expect(await db.fillMissingFingerprints()).toBe(1);
		expect((await db.getDocumentList())[0].fingerprint?.helixCount).toBe(6);
		expect(await db.fillMissingFingerprints()).toBe(0);
	});

	it('marks an unreadable design null so it is not retried', async () => {
		await db.saveDocument('doc-1', { id: 'doc-1', name: 'broken', formatVersion: 9999 });
		await db.documents.update('doc-1', { fingerprint: undefined });

		await db.fillMissingFingerprints();

		expect((await db.getDocumentList())[0].fingerprint).toBeNull();
	});

	it('keeps the fingerprint when a design moves to a new id', async () => {
		await db.saveDocument('doc-1', designSnapshot('doc-1'));

		await db.rekeyDocument('doc-1', 'doc-2');

		expect((await db.getDocumentList())[0]).toMatchObject({
			id: 'doc-2',
			fingerprint: { helixCount: 6 },
		});
	});
});
