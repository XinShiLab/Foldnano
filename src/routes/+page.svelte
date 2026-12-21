<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import GitFork from '@lucide/svelte/icons/git-fork';

	import AlphaAccessGate from '$lib/components/AlphaAccessGate.svelte';
	import Hero3D from '$lib/components/landing/Hero3D.svelte';
	import FundingAcknowledgement from '$lib/components/support/FundingAcknowledgement.svelte';
	import fn from '$lib/assets/fn.svg';
	import heroIllustration from '$lib/assets/landing/hero-illustration.svg';
	import LandingIllustration, {
		type HighlightKind,
		type ThemeKind,
	} from '$lib/components/landing/LandingIllustration.svelte';
	import editorExample from '$lib/assets/landing/showcase/editor-example.webp';
	import oxdnaReplay from '$lib/assets/landing/showcase/oxdna-replay.webp';
	import SeoMeta from '$lib/components/SeoMeta.svelte';
	import { OG_IMAGE, SITE_NAME, SITE_ORIGIN } from '$lib/site';
	import { CITATION_URL, REPO_URL } from '$lib/support/support';

	import type { PageData } from './$types';

	const PAGE_TITLE = 'Foldnano: DNA nanostructure design in your browser';
	const PAGE_DESCRIPTION =
		'Free, open-source, local-first DNA origami design tool. Mix lattices, run Python plugins, and export to oxDNA/mrDNA. No installation, no account.';
	// `<` is escaped so no string can close the script tag early.
	const structuredData = JSON.stringify({
		'@context': 'https://schema.org',
		'@type': 'WebApplication',
		name: SITE_NAME,
		url: SITE_ORIGIN,
		description: PAGE_DESCRIPTION,
		image: OG_IMAGE.url,
		applicationCategory: 'DesignApplication',
		operatingSystem: 'Any (web browser)',
		browserRequirements: 'Requires JavaScript and WebGL',
		isAccessibleForFree: true,
		offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
		license: 'https://opensource.org/licenses/MIT',
		sameAs: [REPO_URL],
		citation: CITATION_URL,
		creator: {
			'@type': 'Organization',
			name: 'Xin Shi Lab, KU Leuven',
			parentOrganization: { '@type': 'CollegeOrUniversity', name: 'KU Leuven' },
		},
	}).replace(/</g, '\\u003c');
	// Split closing tag: a literal one would end this script block.
	const jsonLdTag = `<script type="application/ld+json">${structuredData}<${'/'}script>`;

	let { data }: { data: PageData } = $props();

	const HERO_DESIGN_URL = '/hero-design.json';
	const GITHUB_URL = 'https://github.com/XinShiLab/foldnano';

	const exampleHref = $derived(
		`${resolve('/editor')}?url=${encodeURIComponent(new URL(HERO_DESIGN_URL, page.url).href)}`
	);

	// Read-only illustrative snippet; not executed, no highlighter dependency.
	const codeSample = `part = load_part(ctx.get_part_as_foldnano_json(), ctx.active_region_id)
region = part.get_region(ctx.active_region_id)
region.increase_length_by(region.step)
ctx.set_result_mutation_log(part.mutation_log)`;

	type TokenKind = 'kw' | 'fn' | 'attr' | 'str' | 'num' | 'com' | 'punct' | 'plain';
	interface CodeToken {
		text: string;
		kind: TokenKind;
	}
	const PY_KEYWORDS = new Set(
		'and as class def elif else False for from if import in is lambda None not or pass return True while with yield'.split(
			' '
		)
	);
	const PY_TOKEN_RE =
		/(#.*)|('(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*")|(\b\d+(?:\.\d+)?\b)|([A-Za-z_]\w*)|(\s+)|(.)/g;

	function tokenizePython(src: string): CodeToken[] {
		const tokens: CodeToken[] = [];
		for (const m of src.matchAll(PY_TOKEN_RE)) {
			const [text, com, str, num, ident, space] = m;
			let kind: TokenKind = 'punct';
			if (com) kind = 'com';
			else if (str) kind = 'str';
			else if (num) kind = 'num';
			else if (space) kind = 'plain';
			else if (ident) {
				const end = m.index + text.length;
				if (PY_KEYWORDS.has(text)) kind = 'kw';
				else if (src[end] === '(') kind = 'fn';
				else if (src[m.index - 1] === '.') kind = 'attr';
				else kind = 'plain';
			}
			tokens.push({ text, kind });
		}
		return tokens;
	}
	const codeTokens = tokenizePython(codeSample);

	interface Highlight {
		kind: HighlightKind;
		title: string;
		body: string;
		href: string;
		experimental?: boolean;
	}

	// Order is deliberate: the two established features first, then the two newest.
	const highlights: Highlight[] = [
		{
			kind: 'lattices',
			title: 'Mix lattices',
			body: 'Square, honeycomb, freeform, and wireframe regions in one scaffold.',
			href: resolve('/docs/guide/views'),
		},
		{
			kind: 'plugins',
			title: 'Python plugins',
			body: 'Sandboxed Python plugins that run in the browser. No server, no setup.',
			href: resolve('/docs/guide/plugins-for-users'),
		},
		{
			kind: 'wireframe',
			title: 'Wireframes from a mesh',
			body: 'Drop in a .ply mesh and route it with a plugin such as pyDAEDALUS.',
			href: resolve('/docs/guide/wireframe'),
			experimental: true,
		},
		{
			kind: 'agent',
			title: 'Bring your own agent',
			body: 'A coding agent edits the open design; each change is checked and one undo step.',
			href: resolve('/docs/plugin-development/agent-runs'),
			experimental: true,
		},
	];

	interface ThemeItem {
		title: string;
		body: string;
		href?: string;
	}
	interface Theme {
		id: string;
		eyebrow: string;
		title: string;
		items: ThemeItem[];
		// 'illustration' (LandingIllustration's assembly/simulate drawings) is kept as a swap-in option.
		media:
			| { kind: 'image'; src: string; alt: string }
			| { kind: 'illustration'; illustration: ThemeKind }
			| { kind: 'code' };
	}

	const themes: Theme[] = [
		{
			id: 'design',
			eyebrow: 'Design',
			title: 'A modern CAD user experience',
			media: {
				kind: 'image',
				src: editorExample,
				alt: 'Foldnano editor with the plugins panel, a 3D view of a honeycomb bundle and a wireframe region, and the strand view with both regions',
			},
			items: [
				{
					title: 'A plugin hub in the editor',
					body: 'Install curated and community Python tools, such as staple auto-break and wireframe routing, in one click. They run in your browser.',
					href: resolve('/docs/guide/plugins-for-users'),
				},
				{
					title: 'Assemblies and sticky ends',
					body: 'Place linked copies of other designs and find complementary overhangs by sequence.',
					href: resolve('/docs/guide/assemblies'),
				},
				{
					title: 'Repeat groups',
					body: 'Copy a unit once; every mirror follows each edit to the original.',
					href: resolve('/docs/guide/duplicates-repeat-groups'),
				},
				{
					title: 'Drop-in cadnano compatibility',
					body: 'Open and save classic cadnano .json without conversion.',
				},
			],
		},
		{
			id: 'simulate',
			eyebrow: 'Inspect and export',
			title: 'See the structure before you order it',
			media: {
				kind: 'image',
				src: oxdnaReplay,
				alt: 'An oxDNA trajectory replayed over a wireframe design in the 3D view',
			},
			items: [
				{
					title: 'Live 3D with overlays',
					body: 'Inspect the design as you edit, and overlay PDB or mrDNA structures to check the fit.',
					href: resolve('/docs/guide/3d-overlays'),
				},
				{
					title: 'Rigid-body relax',
					body: 'Relax long bonds between blocks without leaving the editor.',
				},
				{
					title: 'oxDNA and mrDNA, both ways',
					body: 'Export simulation-ready files, then replay oxDNA trajectories on your own strands.',
					href: resolve('/docs/guide/simulation-export'),
				},
				{
					title: 'Figures and reports',
					body: 'Vector strand maps, circular scaffold maps, an oligo report, and sequence CSV.',
					href: resolve('/docs/guide/oligo-report'),
				},
			],
		},
		{
			id: 'extend',
			eyebrow: 'Script and share',
			title: 'Automate it, version it, build on it',
			media: { kind: 'code' },
			items: [
				{
					title: 'Script Lab',
					body: 'Write Python against the open design; the result is one change you apply or undo.',
					href: resolve('/docs/guide/script-lab'),
				},
				{
					title: 'Version control with GitHub',
					body: 'Save designs to your own repositories, with history and branches.',
					href: resolve('/docs/guide/saving-github'),
				},
				{
					title: 'Ship your method as a plugin',
					body: 'Developing a design algorithm? Package your Python code as a plugin, as pyDAEDALUS and pyOrigamiBreak do, and anyone can run it in the browser from the Plugin Hub.',
					href: resolve('/docs/plugin-development/plugin-quickstart'),
				},
			],
		},
	];

	let scrolled = $state(false);
	$effect(() => {
		const onScroll = () => (scrolled = window.scrollY > 4);
		onScroll();
		window.addEventListener('scroll', onScroll, { passive: true });
		return () => window.removeEventListener('scroll', onScroll);
	});

	// Once content scrolls over the pinned 3D stage, pause the hero and fade it back,
	// so the sections read on a calm background instead of over the model.
	let overlayStartEl = $state<HTMLElement>();
	let heroSuspended = $state(false);
	$effect(() => {
		const el = overlayStartEl;
		if (!el) return;
		const io = new IntersectionObserver((entries) => {
			const e = entries[0];
			heroSuspended = e.isIntersecting || e.boundingClientRect.top < 0;
		});
		io.observe(el);
		return () => io.disconnect();
	});
</script>

<SeoMeta title={PAGE_TITLE} description={PAGE_DESCRIPTION} />
<svelte:head>
	<!-- eslint-disable-next-line svelte/no-at-html-tags -- static JSON-LD built from constants -->
	{@html jsonLdTag}
</svelte:head>

<AlphaAccessGate
	granted={data.alphaAccessGranted}
	title="Beta Testing"
	description="Foldnano is in beta testing. Enter your access code to continue."
>
	<div class="landing flex min-h-screen flex-col overflow-x-clip">
		<header
			class="sticky top-0 z-50 transition-colors {scrolled
				? 'border-b border-[var(--landing-border)] bg-[var(--landing-bg)]/80 backdrop-blur'
				: 'border-b border-transparent'}"
		>
			<div class="mx-auto flex h-14 max-w-6xl items-center gap-2 px-4 sm:gap-4 sm:px-6">
				<a
					href={resolve('/')}
					class="flex shrink-0 items-center gap-2 text-lg font-extrabold text-[var(--landing-ink)] sm:text-xl"
				>
					<img src={fn} alt="" class="size-7 sm:size-8" />
					Foldnano
				</a>
				<nav class="ml-auto flex min-w-0 items-center gap-0 text-sm sm:gap-1">
					<a
						href={resolve('/docs')}
						class="rounded-[10px] px-2 py-1.5 text-[var(--landing-muted)] transition-colors hover:text-[var(--landing-ink)] sm:px-3"
					>
						Docs
					</a>
					<!-- Hidden on the narrowest phones so the wordmark and Open Editor fit; Support stays in the footer -->
					<a
						href={resolve('/support')}
						class="rounded-[10px] px-2 py-1.5 text-[var(--landing-muted)] transition-colors hover:text-[var(--landing-ink)] max-[399px]:hidden sm:px-3"
					>
						Support
					</a>
					<a
						href={GITHUB_URL}
						target="_blank"
						rel="noopener"
						class="hidden items-center gap-1.5 rounded-[10px] px-3 py-1.5 text-[var(--landing-muted)] transition-colors hover:text-[var(--landing-ink)] sm:flex"
					>
						<GitFork size={15} />GitHub
					</a>
					<a
						href={resolve('/editor')}
						class="ml-1 rounded-full bg-[var(--landing-blue)] px-3 py-1.5 font-semibold whitespace-nowrap text-white transition-opacity hover:opacity-90 sm:px-4"
					>
						Open Editor
					</a>
				</nav>
			</div>
		</header>

		<main class="flex-1">
			<div class="relative">
				<!-- Pinned 3D stage (md+); dimmed and paused once the sheet covers it -->
				<div
					class="mx-auto max-w-7xl px-4 transition-opacity duration-500 md:sticky md:top-14 md:px-6 {heroSuspended
						? 'md:opacity-60'
						: ''}"
				>
					<div class="relative h-72 sm:h-96 md:h-[calc(100vh-3.5rem)]">
						<!-- Below md the text sits under the stage: crop the poster to its drawing (right side) instead of letterboxing it -->
						<Hero3D
							illustration={heroIllustration}
							designUrl={HERO_DESIGN_URL}
							alt="Line drawing of a DNA design in strand-view style, with lattice cross-sections and a wireframe triangle"
							fill
							suspended={heroSuspended}
							posterFit="object-cover object-[95%_50%] md:object-contain md:object-center"
						/>
					</div>
				</div>

				<div class="pointer-events-none relative z-10 md:-mt-[calc(100vh-3.5rem)]">
					<!-- 1. Hero: one message -->
					<section
						class="relative mx-auto flex max-w-7xl flex-col justify-center px-4 md:h-[calc(100vh-3.5rem)] md:px-6"
					>
						<div
							class="glass-panel pointer-events-auto mt-6 w-full rounded-3xl p-6 text-left sm:p-7 md:mt-0 md:max-w-xl md:p-10"
						>
							<p
								class="font-heading text-[10px] tracking-[0.12em] text-[var(--landing-muted)] uppercase md:text-xs md:tracking-[0.18em]"
							>
								Integrated Design Environment · MIT License
							</p>
							<h1
								class="mt-4 text-3xl leading-[1.05] font-extrabold text-[var(--landing-ink)] sm:text-4xl md:text-5xl"
							>
								The <span class="text-[var(--landing-green)]">IDE</span> for<br />
								<span class="text-[var(--landing-blue)] sm:whitespace-nowrap"
									>DNA Nanostructures</span
								>
							</h1>
							<p class="mt-4 max-w-md text-base text-[var(--landing-muted)] sm:text-lg">
								Design, inspect, script, and export DNA origami, entirely in your browser.
							</p>
							<div class="mt-6 flex flex-wrap items-center gap-3">
								<a
									href={resolve('/editor')}
									class="lift rounded-full bg-[var(--landing-blue)] px-7 py-3 text-base font-semibold text-white shadow-sm"
								>
									Open Editor
								</a>
								<!-- eslint-disable svelte/no-navigation-without-resolve -- exampleHref is built with resolve() -->
								<a
									href={exampleHref}
									class="rounded-full border border-[var(--landing-border)] bg-[var(--landing-card)] px-7 py-3 text-base font-semibold text-[var(--landing-ink)] transition-colors hover:border-[var(--landing-muted)]"
								>
									Open example design
								</a>
								<!-- eslint-enable svelte/no-navigation-without-resolve -->
							</div>
						</div>
					</section>

					<!-- 2–5. One frosted sheet rising over the pinned 3D stage. The stage stays
					     behind it, so the blur always has the model to frost; no cards inside. -->
					<div class="mx-auto max-w-7xl px-2 pt-6 pb-10 sm:px-4 md:px-6 md:pt-0">
						<div
							bind:this={overlayStartEl}
							class="sheet pointer-events-auto rounded-[2rem] px-5 py-12 sm:px-10 md:px-14 md:py-20"
						>
							<!-- 2. Highlights -->
							<section id="highlights" class="scroll-mt-24">
								<p class="eyebrow">Highlights</p>
								<h2 class="section-title">What Foldnano is built around</h2>
								<div class="mt-10 grid grid-cols-1 gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
									{#each highlights as f (f.kind)}
										<!-- eslint-disable svelte/no-navigation-without-resolve -- f.href is built with resolve() -->
										<a href={f.href} class="group flex flex-col">
											<div class="tile aspect-[5/3] rounded-2xl p-3">
												<LandingIllustration kind={f.kind} />
											</div>
											<h3
												class="mt-5 flex flex-wrap items-center gap-x-2 gap-y-1 text-base leading-snug font-bold text-[var(--landing-ink)]"
											>
												{f.title}
												{#if f.experimental}
													<span
														class="rounded-[8px] border border-[var(--landing-border)] px-1.5 py-px font-heading text-[10px] font-normal text-[var(--landing-muted)]"
														>Experimental</span
													>
												{/if}
											</h3>
											<p class="mt-1.5 text-sm text-[var(--landing-muted)]">{f.body}</p>
											<span
												class="mt-auto inline-flex items-center gap-1 pt-3 text-sm font-semibold text-[var(--landing-blue)]"
											>
												Learn more
												<ArrowRight
													size={14}
													class="transition-transform group-hover:translate-x-0.5"
												/>
											</span>
										</a>
										<!-- eslint-enable svelte/no-navigation-without-resolve -->
									{/each}
								</div>
							</section>

							<!-- 3. Three themes -->
							{#each themes as t, i (t.id)}
								<section
									id={t.id}
									class="section-rule grid scroll-mt-24 grid-cols-1 items-center gap-10 lg:grid-cols-5 lg:gap-14"
								>
									<div class="lg:col-span-3 {i % 2 === 1 ? 'lg:order-2' : ''}">
										{#if t.media.kind === 'image'}
											<img
												src={t.media.src}
												alt={t.media.alt}
												loading="lazy"
												decoding="async"
												class="frame w-full rounded-xl"
											/>
										{:else if t.media.kind === 'illustration'}
											<div class="tile aspect-[16/10] w-full rounded-2xl p-4">
												<LandingIllustration kind={t.media.illustration} />
											</div>
										{:else}
											<pre
												class="frame overflow-x-auto rounded-xl bg-[#1d1d1f] p-6 font-heading text-xs leading-relaxed text-[#e8e8ed] sm:text-[13px]"><code
													>{#each codeTokens as tok, j (j)}<span class="tok-{tok.kind}"
															>{tok.text}</span
														>{/each}</code
												></pre>
											<a
												href={resolve('/docs/plugin-development/plugin-quickstart')}
												class="mt-4 block"
												aria-label="Plugin quickstart: package a Python method as a plugin and share it on the Plugin Hub"
											>
												<div class="tile aspect-[3/1] w-full rounded-2xl p-3">
													<LandingIllustration kind="method" />
												</div>
											</a>
										{/if}
									</div>
									<div class="lg:col-span-2">
										<p class="eyebrow">
											{t.eyebrow}
										</p>
										<h2 class="section-title">{t.title}</h2>
										<ul class="mt-6 flex flex-col gap-4">
											{#each t.items as item (item.title)}
												<li>
													{#if item.href}
														<!-- eslint-disable svelte/no-navigation-without-resolve -- item.href is built with resolve() -->
														<a
															href={item.href}
															class="group inline-flex items-center gap-1 font-semibold text-[var(--landing-ink)] hover:text-[var(--landing-blue)]"
														>
															{item.title}
															<ArrowRight
																size={14}
																class="text-[var(--landing-muted)] transition-transform group-hover:translate-x-0.5"
															/>
														</a>
														<!-- eslint-enable svelte/no-navigation-without-resolve -->
													{:else}
														<span class="font-semibold text-[var(--landing-ink)]">{item.title}</span
														>
													{/if}
													<p class="mt-0.5 text-sm text-[var(--landing-muted)]">{item.body}</p>
												</li>
											{/each}
										</ul>
									</div>
								</section>
							{/each}

							<!-- 4. Closing call to action -->
							<section class="section-rule text-center">
								<h2 class="text-3xl font-extrabold text-[var(--landing-ink)] sm:text-4xl">
									Start designing
								</h2>
								<p class="mx-auto mt-3 max-w-lg text-[var(--landing-muted)]">
									Free and open source (MIT). No installation, no account, and your designs stay on
									your machine unless you export them or save to GitHub.
								</p>
								<div class="mt-7 flex flex-wrap items-center justify-center gap-3">
									<a
										href={resolve('/editor')}
										class="lift rounded-full bg-[var(--landing-blue)] px-7 py-3 text-base font-semibold text-white shadow-sm"
									>
										Open Editor
									</a>
									<!-- eslint-disable svelte/no-navigation-without-resolve -- exampleHref is built with resolve() -->
									<a
										href={exampleHref}
										class="rounded-full border border-[var(--landing-border)] bg-[var(--landing-card)] px-7 py-3 text-base font-semibold text-[var(--landing-ink)] transition-colors hover:border-[var(--landing-muted)]"
									>
										Open example design
									</a>
									<!-- eslint-enable svelte/no-navigation-without-resolve -->
								</div>
								<p class="mt-8 text-sm text-[var(--landing-muted)]">
									Using Foldnano in published work?
									<!-- eslint-disable svelte/no-navigation-without-resolve -- external link -->
									<a
										href={CITATION_URL}
										target="_blank"
										rel="noopener"
										class="font-medium text-[var(--landing-ink)] underline-offset-2 hover:underline"
										>Cite it</a
									>
									<!-- eslint-enable svelte/no-navigation-without-resolve -->
									and
									<a
										href={resolve('/support')}
										class="font-medium text-[var(--landing-ink)] underline-offset-2 hover:underline"
										>add your lab to the map</a
									>.
								</p>
							</section>
						</div>
					</div>
				</div>
			</div>
		</main>

		<footer class="border-t border-[var(--landing-border)]">
			<div
				class="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 text-center text-sm text-[var(--landing-muted)] sm:px-6"
			>
				<div class="flex flex-col items-center justify-between gap-4 sm:flex-row">
					<div class="flex flex-col items-center gap-1 sm:items-start">
						<span class="flex items-center gap-2">
							<img src={fn} alt="" class="size-4 opacity-70" />
							Foldnano, open-source DNA nanostructure design
						</span>
						<span class="text-xs">
							Maintained by Xin Shi, Department of Chemistry, KU Leuven ·
							<a
								href="{GITHUB_URL}/blob/main/LICENSE"
								target="_blank"
								rel="noopener"
								class="underline-offset-2 hover:text-[var(--landing-ink)] hover:underline"
								>MIT License</a
							>
						</span>
					</div>
					<nav class="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
						<a href={resolve('/editor')} class="hover:text-[var(--landing-ink)]">Editor</a>
						<a href={resolve('/docs')} class="hover:text-[var(--landing-ink)]">Docs</a>
						<a href={resolve('/support')} class="hover:text-[var(--landing-ink)]">Support</a>
						<a href={resolve('/privacy')} class="hover:text-[var(--landing-ink)]">Privacy</a>
						<a
							href={GITHUB_URL}
							target="_blank"
							rel="noopener"
							class="hover:text-[var(--landing-ink)]">GitHub</a
						>
					</nav>
				</div>
				<FundingAcknowledgement
					class="items-center sm:flex-row sm:gap-4 sm:text-left"
					textClass="max-w-3xl text-xs"
				/>
			</div>
		</footer>
	</div>
</AlphaAccessGate>

<style>
	.tok-kw {
		color: #c792ea;
	}
	.tok-fn {
		color: #82b1ff;
	}
	.tok-attr {
		color: #7fdc9a;
	}
	.tok-str,
	.tok-num {
		color: #f7c97e;
	}
	.tok-com {
		color: #8b8b93;
		font-style: italic;
	}
	.tok-punct {
		color: #a1a1aa;
	}

	/* Landing-scoped tokens, fixed so the page keeps its own brand palette apart from the editor's
	   theme tokens; the .dark block below follows the app's ModeWatcher class. */
	.landing {
		--landing-bg: #f5f5f7;
		--landing-card: #ffffff;
		--landing-ink: #1d1d1f;
		--landing-muted: #6e6e73;
		--landing-green: #34a853;
		--landing-blue: #2b6cb5;
		--landing-border: #e8e8ed;
		background-color: var(--landing-bg);
		color: var(--landing-ink);
	}

	:global(.dark) .landing {
		--landing-bg: #17181c;
		--landing-card: #1e2126;
		--landing-ink: #f2f2f4;
		--landing-muted: #9aa0a8;
		--landing-green: #3ecf70;
		--landing-blue: #4d8ac9;
		--landing-border: rgb(255 255 255 / 0.12);
	}

	.glass-panel {
		background: rgb(255 255 255 / 0.55);
		border: 1px solid rgb(255 255 255 / 0.7);
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.6),
			0 8px 32px rgb(0 0 0 / 0.08);
		-webkit-backdrop-filter: blur(18px) saturate(1.4);
		backdrop-filter: blur(18px) saturate(1.4);
	}

	:global(.dark) .glass-panel {
		background: rgb(30 32 36 / 0.55);
		border: 1px solid rgb(255 255 255 / 0.12);
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.06),
			0 8px 32px rgb(0 0 0 / 0.4);
	}

	/* One continuous frosted sheet over the pinned 3D stage (instead of separate cards): the
	   model stays behind it, so the blur has something to frost. A faint dot grid nods to a
	   CAD canvas. */
	.sheet {
		background-color: rgb(255 255 255 / 0.6);
		background-image: radial-gradient(circle at 1px 1px, rgb(29 29 31 / 0.07) 1px, transparent 0);
		background-size: 24px 24px;
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.85),
			0 0 0 1px rgb(0 0 0 / 0.04),
			0 40px 100px -30px rgb(0 0 0 / 0.18);
		-webkit-backdrop-filter: blur(32px) saturate(1.6);
		backdrop-filter: blur(32px) saturate(1.6);
	}

	:global(.dark) .sheet {
		background-color: rgb(26 28 32 / 0.62);
		background-image: radial-gradient(
			circle at 1px 1px,
			rgb(255 255 255 / 0.06) 1px,
			transparent 0
		);
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.07),
			0 0 0 1px rgb(255 255 255 / 0.08),
			0 40px 100px -30px rgb(0 0 0 / 0.6);
	}

	.section-rule {
		margin-top: 4rem;
		padding-top: 4rem;
		border-top: 1px solid var(--landing-border);
	}

	@media (min-width: 768px) {
		.section-rule {
			margin-top: 5rem;
			padding-top: 5rem;
		}
	}

	.eyebrow {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		font-family: var(--font-heading);
		font-size: 11px;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--landing-muted);
	}

	/* Small accent dot before each section label. */
	.eyebrow::before {
		content: '';
		width: 6px;
		height: 6px;
		border-radius: 999px;
		background: var(--landing-blue);
	}

	.section-title {
		margin-top: 0.6rem;
		font-size: 1.75rem;
		line-height: 1.15;
		font-weight: 800;
		color: var(--landing-ink);
	}

	/* Illustration well: a tinted inset, not a white box. */
	.tile {
		background: color-mix(in srgb, var(--landing-blue) 7%, transparent);
		box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--landing-blue) 12%, transparent);
		transition:
			transform 0.2s ease,
			box-shadow 0.2s ease;
	}

	a:hover .tile {
		box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--landing-blue) 40%, transparent);
	}

	/* Screenshot / code frame: lifted off the sheet by a soft shadow. */
	.frame {
		border: 1px solid var(--landing-border);
		box-shadow:
			0 1px 2px rgb(0 0 0 / 0.06),
			0 24px 60px -24px rgb(0 0 0 / 0.28);
	}

	@media (prefers-reduced-motion: no-preference) {
		.lift {
			transition:
				transform 0.15s ease,
				box-shadow 0.15s ease;
		}
		.lift:hover {
			transform: translateY(-1px);
			box-shadow: 0 6px 20px color-mix(in srgb, var(--landing-blue) 25%, transparent);
		}
		a:hover .tile {
			transform: translateY(-2px);
		}
	}
</style>
