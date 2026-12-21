<script lang="ts">
	import { Download, ExternalLink, LockKeyhole } from '@lucide/svelte';
	import type { Snippet } from 'svelte';

	import { resolve } from '$app/paths';
	import { page } from '$app/state';

	import { Button } from '$lib/components/ui/button/index.js';
	import { Input } from '$lib/components/ui/input/index.js';
	import { Label } from '$lib/components/ui/label/index.js';
	import { grantAlphaAccess } from '$lib/remote/alphaAccess.remote';
	import { SITE_ORIGIN } from '$lib/site';

	let {
		granted,
		title,
		description,
		footer,
		children,
	}: {
		granted: boolean;
		/** Small label above the heading, e.g. "Alpha Testing". */
		title: string;
		/** Note for testers, shown with the access-code field. */
		description?: string;
		footer?: Snippet;
		children: Snippet;
	} = $props();

	// A design's own page (/editor/<id>, /oligos/<id>) has no copy on the other host: designs are
	// stored per site, so send those visitors to a fresh editor instead.
	const publicUrl = $derived(
		/^\/(editor|oligos)\/./.test(page.url.pathname)
			? `${SITE_ORIGIN}/editor`
			: new URL(page.url.pathname + page.url.search, SITE_ORIGIN).href
	);
	const publicHost = new URL(SITE_ORIGIN).host;
</script>

{#if granted}
	{@render children()}
{:else}
	<div class="grid min-h-dvh place-items-center bg-background px-4 py-8 text-foreground">
		<section class="w-full max-w-md border border-border bg-card p-5 shadow-sm">
			<!-- Ordered for visitors who reached this host by mistake; testers know to scroll to the code. -->
			<p
				class="flex items-center gap-1.5 text-xs font-medium tracking-wide text-muted-foreground uppercase"
			>
				<LockKeyhole class="size-3.5" />
				{title}
			</p>
			<h1 class="mt-2 text-lg font-semibold">This is an internal alpha build of Foldnano</h1>
			<p class="mt-1 text-sm text-muted-foreground">
				You probably want to visit the official site.
			</p>
			<Button
				href={publicUrl}
				class="mt-4 h-auto w-full flex-col gap-0.5 py-3 text-base font-semibold whitespace-normal"
			>
				<span class="inline-flex items-center gap-2">
					Go to the official site
					<ExternalLink class="size-4" />
				</span>
				<span class="text-sm font-normal opacity-90">{publicHost}</span>
			</Button>

			<div class="mt-5 space-y-3 border-t border-border pt-4 text-sm text-muted-foreground">
				<p>
					If you used this site before we added this notice, your designs are still saved in this
					browser. You can download them here and open them on the official site. Sorry for the
					confusion.
				</p>
				<Button href={resolve('/toc/download')} variant="outline" class="w-full">
					<Download class="size-4" />
					Download your saved designs
				</Button>
			</div>

			<form
				{...grantAlphaAccess}
				class="mt-5 space-y-3 border-t border-border pt-4 text-sm text-muted-foreground"
			>
				<div class="space-y-1.5">
					<Label for="alpha-access-code">If you have an access code:</Label>
					{#if description}<p class="text-xs">{description}</p>{/if}
					<Input
						id="alpha-access-code"
						autocomplete="off"
						{...grantAlphaAccess.fields._code.as('password')}
					/>
					{#each grantAlphaAccess.fields._code.issues() as issue (issue.message)}
						<p class="text-xs text-destructive">{issue.message}</p>
					{/each}
				</div>
				<Button
					type="submit"
					variant="secondary"
					class="w-full"
					disabled={grantAlphaAccess.pending > 0}
				>
					{grantAlphaAccess.pending ? 'Checking...' : 'Continue'}
				</Button>
			</form>

			{#if footer}
				<div class="mt-5 space-y-3 border-t border-border pt-4 text-sm text-muted-foreground">
					{@render footer()}
				</div>
			{/if}
		</section>
	</div>
{/if}
