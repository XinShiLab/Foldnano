<script lang="ts">
	import { Download, ExternalLink, LoaderCircle } from '@lucide/svelte';
	import { onMount } from 'svelte';

	import { browser } from '$app/environment';
	import DesignFingerprintGlyph from '$lib/components/DesignFingerprintGlyph.svelte';
	import DesignIdChip from '$lib/components/Editor/DesignIdChip.svelte';
	import { Button } from '$lib/components/ui/button';
	import { reportError } from '$lib/errorReporting';
	import { notify } from '$lib/notifications/notify.svelte';
	import { trustedNow } from '$lib/services/serverClock';
	import {
		githubMetadataStore,
		IndexedDbStorageProvider,
		StorageManager,
		type DocumentMetadata,
	} from '$lib/services/storage';
	import {
		designArchiveFileName,
		downloadDesignArchive,
		downloadSavedDesign,
		exportAllDesigns,
	} from '$lib/services/storage/designArchive';
	import { SITE_ORIGIN } from '$lib/site';

	const UNTITLED = 'Untitled Document';
	const publicHost = new URL(SITE_ORIGIN).host;

	// Read-only: no fingerprint backfill or other writes, so this page is safe to open without
	// access to the editor, alongside an editor tab.
	const storageManager = new StorageManager('indexedDB');
	storageManager.registerProvider('indexedDB', new IndexedDbStorageProvider());

	let documents = $state<DocumentMetadata[]>([]);
	let loaded = $state(false);
	let isExportingAll = $state(false);
	let downloadingId = $state<string | null>(null);

	onMount(async () => {
		if (!browser) return;
		await githubMetadataStore.hydrate();
		documents = [...(await storageManager.getDocumentList())].sort(
			(a, b) => b.lastModified - a.lastModified
		);
		loaded = true;
	});

	async function handleDownloadAll() {
		isExportingAll = true;
		try {
			const now = await trustedNow();
			const exportedAt = new Date(now.at);
			const { zip, manifest, skipped } = await exportAllDesigns(
				storageManager,
				(docId) => githubMetadataStore.getFileMetadata(docId),
				exportedAt,
				now.clock
			);
			downloadDesignArchive(zip, exportedAt);
			const count = manifest.designs.length;
			const summary = `${count} design${count === 1 ? '' : 's'} in ${designArchiveFileName(exportedAt)}`;
			if (skipped.length > 0) {
				notify.warning(`Downloaded ${summary}`, {
					description: `Couldn't read ${skipped.map((d) => `"${d.name || UNTITLED}"`).join(', ')}, so ${skipped.length === 1 ? 'it is' : 'they are'} not included.`,
				});
			} else {
				notify.success(`Downloaded ${summary}`);
			}
		} catch (e) {
			reportError(e, 'storage:export-all', { notify: false });
			notify.error("Couldn't download your designs", {
				description: e instanceof Error ? e.message : undefined,
			});
		} finally {
			isExportingAll = false;
		}
	}

	async function handleDownload(doc: DocumentMetadata) {
		downloadingId = doc.id;
		try {
			if (!(await downloadSavedDesign(storageManager, doc))) {
				notify.error(`Couldn't read "${doc.name || UNTITLED}"`);
			}
		} catch (e) {
			reportError(e, 'storage:export-one', { notify: false });
			notify.error(`Couldn't download "${doc.name || UNTITLED}"`, {
				description: e instanceof Error ? e.message : undefined,
			});
		} finally {
			downloadingId = null;
		}
	}

	function helixSummary(doc: DocumentMetadata): string | undefined {
		const count = doc.fingerprint?.helixCount;
		return count === undefined ? undefined : `${count} helix${count === 1 ? '' : 'es'}`;
	}
</script>

<svelte:head>
	<title>Download Saved Designs - Foldnano</title>
</svelte:head>

<main data-stable-gutter class="min-h-dvh bg-background text-foreground">
	<div class="mx-auto flex max-w-4xl flex-col gap-6 px-6 py-8">
		<header
			class="flex flex-col gap-4 border-b border-border pb-5 md:flex-row md:items-end md:justify-between"
		>
			<div>
				<p class="text-xs font-medium text-muted-foreground uppercase">Foldnano</p>
				<h1 class="text-2xl font-semibold">Download Saved Designs</h1>
				<p class="mt-2 max-w-xl text-sm text-muted-foreground">
					These designs are saved in this browser for this site only. Download them as
					<code>.fn.json</code> files, then open each one in Foldnano at
					<!-- eslint-disable svelte/no-navigation-without-resolve -- absolute URL on another host -->
					<a
						href={`${SITE_ORIGIN}/editor`}
						class="inline-flex items-center gap-1 font-medium text-foreground underline underline-offset-4"
						>{publicHost}<ExternalLink class="size-3" /></a
					>
					<!-- eslint-enable svelte/no-navigation-without-resolve -->
					with <strong>Open</strong>.
				</p>
			</div>
			{#if documents.length > 0}
				<Button
					disabled={isExportingAll}
					title="Download every design saved in this browser as one .zip of .fn.json files"
					onclick={handleDownloadAll}
				>
					{#if isExportingAll}
						<LoaderCircle class="size-4 animate-spin" />
					{:else}
						<Download class="size-4" />
					{/if}
					Download All
				</Button>
			{/if}
		</header>

		{#if !loaded}
			<p class="text-sm text-muted-foreground">Reading saved designs...</p>
		{:else if documents.length === 0}
			<div class="border border-border p-8 text-center">
				<p class="text-sm font-medium">No designs saved in this browser</p>
				<p class="mt-1 text-sm text-muted-foreground">
					Designs are kept per browser and per site. Try the browser you designed in.
				</p>
			</div>
		{:else}
			<section class="grid gap-2">
				<p class="text-xs text-muted-foreground">
					{documents.length} design{documents.length === 1 ? '' : 's'}, newest first
				</p>
				<ul class="divide-y divide-border border border-border bg-card">
					{#each documents as doc (doc.id)}
						{@const meta = githubMetadataStore.getFileMetadata(doc.id)}
						<li class="flex items-center gap-3 px-3 py-2">
							<DesignFingerprintGlyph fingerprint={doc.fingerprint} size={40} />
							<div class="min-w-0 flex-1">
								<p class="truncate text-sm font-medium">{doc.name || UNTITLED}</p>
								<div class="flex flex-wrap gap-x-3 text-xs text-muted-foreground">
									<span>{new Date(doc.lastModified).toLocaleString()}</span>
									{#if helixSummary(doc)}<span>{helixSummary(doc)}</span>{/if}
									<span class="flex items-center">ID <DesignIdChip id={doc.id} /></span>
									{#if meta}
										<span class="truncate font-mono"
											>GitHub {meta.owner}/{meta.repo}:{meta.branch}/{meta.path}</span
										>
									{/if}
								</div>
							</div>
							<Button
								variant="outline"
								size="sm"
								disabled={downloadingId === doc.id}
								aria-label="Download {doc.name || UNTITLED}"
								onclick={() => handleDownload(doc)}
							>
								<Download class="size-4" />
								Download
							</Button>
						</li>
					{/each}
				</ul>
			</section>
		{/if}
	</div>
</main>
