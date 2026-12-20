<script lang="ts">
	import { Copy, ExternalLink } from '@lucide/svelte';

	import { Button } from '$lib/components/ui/button/index.js';
	import { notify } from '$lib/notifications/notify.svelte';
	import { CITATION_BIBTEX, CITATION_REFERENCE, CITATION_URL } from '$lib/support/support';

	let { class: className = '' }: { class?: string } = $props();

	async function copy(text: string, label: string) {
		try {
			await navigator.clipboard.writeText(text);
			notify.success(`Copied the ${label}`);
		} catch {
			notify.error(`Could not copy the ${label}`);
		}
	}
</script>

<div class="space-y-2 rounded-md bg-muted p-3 {className}">
	<p class="text-xs leading-relaxed break-words select-text">{CITATION_REFERENCE} {CITATION_URL}</p>
	<div class="flex flex-wrap gap-2">
		<Button
			size="sm"
			variant="outline"
			onclick={() => copy(`${CITATION_REFERENCE} ${CITATION_URL}`, 'citation')}
		>
			<Copy />
			Copy citation
		</Button>
		<Button size="sm" variant="outline" onclick={() => copy(CITATION_BIBTEX, 'BibTeX')}>
			<Copy />
			Copy BibTeX
		</Button>
		<Button size="sm" variant="ghost" href={CITATION_URL} target="_blank" rel="noopener">
			<ExternalLink />
			Read preprint
		</Button>
	</div>
</div>
