<script lang="ts" module>
	export type HighlightKind = 'lattices' | 'plugins' | 'wireframe' | 'agent';
	export type ThemeKind = 'assembly' | 'simulate' | 'method';
	export type IllustrationKind = HighlightKind | ThemeKind;
</script>

<script lang="ts">
	interface Props {
		kind: IllustrationKind;
	}
	let { kind }: Props = $props();

	// Highlight cards are 5:3, theme panels 16:10, the method strip 3:1.
	const viewBox = $derived(
		kind === 'method'
			? '0 0 360 120'
			: kind === 'assembly' || kind === 'simulate'
				? '0 0 320 200'
				: '0 0 200 120'
	);

	function wave(x0: number, x1: number, y: number, amp: number, phase: number): string {
		const pts: string[] = [];
		for (let x = x0; x <= x1; x += 2) {
			pts.push(`${x},${(y + amp * Math.sin((x - x0) / 5 + phase)).toFixed(1)}`);
		}
		return `M${pts.join(' L')}`;
	}

	// Three double helices side by side; the faded copies suggest trajectory frames.
	const BUNDLE = [66, 96, 126].flatMap((y) => [
		{ d: wave(40, 222, y, 6, 0), cls: 'strand-blue' },
		{ d: wave(40, 222, y, 6, Math.PI), cls: 'strand-green' },
	]);

	const HONEYCOMB = Array.from({ length: 6 }, (_, i) => {
		const a = (Math.PI / 3) * i;
		return { x: 44 + 17 * Math.cos(a), y: 60 + 17 * Math.sin(a) };
	});
	const SQUARE = [
		{ x: 96, y: 51 },
		{ x: 114, y: 51 },
		{ x: 96, y: 69 },
		{ x: 114, y: 69 },
	];
	const FREEFORM = [
		{ x: 152, y: 38 },
		{ x: 174, y: 58 },
		{ x: 156, y: 84 },
	];

	// Triangle mesh subdivided once; the routed copy sits 100 units to the right.
	const MESH_OUTER = 'M20,96 L80,96 L50,30 Z';
	const MESH_INNER = 'M50,96 L65,63 L35,63 Z';
	const MESH_VERTS = [
		[20, 96],
		[80, 96],
		[50, 30],
		[50, 96],
		[65, 63],
		[35, 63],
	];
</script>

<!-- Theme-aware line drawings (colors come from the page's --landing-* tokens). -->
<svg {viewBox} class="h-full w-full" aria-hidden="true">
	{#if kind === 'lattices'}
		<path class="link" d="M62,60 C74,60 80,51 88,51" />
		<path class="link" d="M122,69 C132,69 140,44 144,40" />
		{#each HONEYCOMB as c, i (i)}
			<circle class="helix-blue" cx={c.x} cy={c.y} r="8" />
		{/each}
		{#each SQUARE as c, i (i)}
			<circle class="helix-green" cx={c.x} cy={c.y} r="8" />
		{/each}
		{#each FREEFORM as c, i (i)}
			<circle class="helix-free" cx={c.x} cy={c.y} r="8" />
		{/each}
	{:else if kind === 'plugins'}
		<rect class="panel" x="18" y="14" width="164" height="92" rx="8" />
		<line class="rule" x1="18" y1="30" x2="182" y2="30" />
		<circle class="dot" cx="30" cy="22" r="2.5" />
		<circle class="dot" cx="38" cy="22" r="2.5" />
		<circle class="dot" cx="46" cy="22" r="2.5" />
		<rect class="bar-blue" x="32" y="44" width="46" height="6" rx="3" />
		<rect class="bar-muted" x="40" y="57" width="58" height="6" rx="3" />
		<rect class="bar-green" x="40" y="70" width="38" height="6" rx="3" />
		<rect class="bar-muted" x="32" y="83" width="52" height="6" rx="3" />
		<path class="slot" d="M128,50 h11 a6,6 0 0 1 12,0 h11 v36 h-34 v-12 a6,6 0 0 1 0,-12 z" />
		<path
			class="piece"
			d="M136,44 h11 a6,6 0 0 1 12,0 h11 v36 h-34 v-12 a6,6 0 0 1 0,-12 z"
			transform="rotate(-8 153 62)"
		/>
	{:else if kind === 'wireframe'}
		<path class="mesh" d={MESH_OUTER} />
		<path class="mesh" d={MESH_INNER} />
		{#each MESH_VERTS as [x, y], i (i)}
			<circle class="vert-muted" cx={x} cy={y} r="2.5" />
		{/each}
		<path class="arrow" d="M90,63 H110 M104,57 L110,63 L104,69" />
		<g transform="translate(100 0)">
			<path class="dx-outer" d={MESH_OUTER} />
			<path class="dx-outer" d={MESH_INNER} />
			<path class="dx-inner" d={MESH_OUTER} />
			<path class="dx-inner" d={MESH_INNER} />
			{#each MESH_VERTS as [x, y], i (i)}
				<circle class="vert-green" cx={x} cy={y} r="3" />
			{/each}
		</g>
	{:else if kind === 'assembly'}
		<!-- A source Part, two linked copies placed on a base, joined by sticky ends -->
		<rect class="panel" x="14" y="36" width="76" height="118" rx="8" />
		<rect class="block-green" x="38" y="52" width="28" height="86" rx="5" />
		<line class="fiber-green" x1="47" y1="60" x2="47" y2="130" />
		<line class="fiber-green" x1="57" y1="60" x2="57" y2="130" />
		<path class="link" d="M92,72 C112,64 126,62 141,62" />
		<path class="arrow" d="M135,58 L141,62 L135,66" />
		<path class="link" d="M92,52 C150,10 250,8 276,46" />
		<path class="arrow" d="M268.7,42.5 L276,46 L275.3,37.9" />
		<rect class="block-blue" x="136" y="150" width="170" height="32" rx="6" />
		{#each [159, 166, 173] as y (y)}
			<line class="fiber-blue" x1="146" y1={y} x2="296" y2={y} />
		{/each}
		{#each [[190, -18] as const, [252, 18] as const] as [cx, angle] (cx)}
			<g transform="rotate({angle} {cx} 140)">
				<rect class="block-green" x={cx - 14} y="52" width="28" height="86" rx="5" />
				<line class="fiber-green" x1={cx - 5} y1="60" x2={cx - 5} y2="130" />
				<line class="fiber-green" x1={cx + 5} y1="60" x2={cx + 5} y2="130" />
			</g>
			{#each [-6, 0, 6] as dx (dx)}
				<line class="sticky" x1={cx + dx} y1="141" x2={cx + dx} y2="149" />
			{/each}
		{/each}
	{:else if kind === 'method'}
		<!-- A method's Python file, packaged as a plugin, listed on the Plugin Hub -->
		<path class="panel" d="M14,14 h62 l20,20 v62 h-82 z" />
		<path class="fold" d="M76,14 v20 h20 z" />
		<rect class="bar-blue" x="24" y="28" width="38" height="6" rx="3" />
		<rect class="bar-muted" x="32" y="42" width="48" height="6" rx="3" />
		<rect class="bar-green" x="32" y="56" width="40" height="6" rx="3" />
		<rect class="bar-muted" x="32" y="70" width="54" height="6" rx="3" />
		<rect class="bar-blue" x="32" y="84" width="28" height="6" rx="3" />
		<text class="label" x="55" y="112">your_method.py</text>
		<path class="arrow" d="M104,55 H122 M116,49 L122,55 L116,61" />
		<rect class="panel" x="134" y="14" width="88" height="82" rx="8" />
		<path
			class="piece"
			d="M159,41 h11 a6,6 0 0 1 12,0 h11 v36 h-34 v-12 a6,6 0 0 1 0,-12 z"
			transform="rotate(-8 176 59)"
		/>
		<rect class="tag" x="196" y="22" width="18" height="22" rx="3" />
		<line class="rule" x1="200" y1="29" x2="210" y2="29" />
		<line class="rule" x1="200" y1="35" x2="207" y2="35" />
		<text class="label" x="178" y="112">plugin</text>
		<path class="arrow" d="M230,55 H248 M242,49 L248,55 L242,61" />
		<rect class="panel" x="258" y="14" width="90" height="82" rx="8" />
		<line class="rule" x1="258" y1="30" x2="348" y2="30" />
		<circle class="dot" cx="270" cy="22" r="2.5" />
		<circle class="dot" cx="278" cy="22" r="2.5" />
		<circle class="dot" cx="286" cy="22" r="2.5" />
		<rect class="icon-green" x="268" y="40" width="12" height="12" rx="3" />
		<rect class="bar-green" x="286" y="43" width="34" height="6" rx="3" />
		<circle class="badge" cx="334" cy="46" r="7" />
		<path class="download" d="M334,42.5 V49 M331,46.5 L334,49.5 L337,46.5" />
		<rect class="icon-muted" x="268" y="60" width="12" height="12" rx="3" />
		<rect class="bar-muted" x="286" y="63" width="42" height="6" rx="3" />
		<rect class="icon-muted" x="268" y="78" width="12" height="12" rx="3" />
		<rect class="bar-muted" x="286" y="81" width="30" height="6" rx="3" />
		<text class="label" x="303" y="112">Plugin Hub</text>
	{:else if kind === 'simulate'}
		<!-- An overlaid structure, a bundle moving through trajectory frames, and the replay bar -->
		<path
			class="blob"
			d="M236,70 C250,52 282,56 290,74 C300,92 286,112 266,110 C252,122 228,114 226,96 C214,88 222,76 236,70 Z"
		/>
		{#each [-3, 3] as angle (angle)}
			<g class="ghost" transform="rotate({angle} 131 96)">
				{#each BUNDLE as s, i (i)}
					<path class={s.cls} d={s.d} />
				{/each}
			</g>
		{/each}
		{#each BUNDLE as s, i (i)}
			<path class={s.cls} d={s.d} />
		{/each}
		<path class="play" d="M30,163 L30,177 L42,170 Z" />
		<line class="track" x1="56" y1="170" x2="296" y2="170" />
		<line class="progress" x1="56" y1="170" x2="176" y2="170" />
		<circle class="knob" cx="176" cy="170" r="6" />
	{:else}
		<rect class="panel" x="12" y="18" width="80" height="84" rx="8" />
		<g transform="translate(0 6)">
			<!-- You: bubble with a person avatar on the right -->
			<rect class="bar-muted" x="22" y="28" width="44" height="12" rx="6" />
			<circle class="avatar-user" cx="78" cy="34" r="7" />
			<circle class="figure-user" cx="78" cy="32" r="2.4" />
			<path class="figure-user" d="M73.6,38.6 a4.4,3.6 0 0 1 8.8,0 z" />
			<!-- Agent: robot avatar on the left, two reply bubbles -->
			<line class="robot-line" x1="25" y1="51" x2="25" y2="48" />
			<circle class="robot-eye" cx="25" cy="47" r="1.3" />
			<rect class="avatar" x="18.5" y="51" width="13" height="11" rx="3.5" />
			<circle class="robot-eye" cx="22.5" cy="56.5" r="1.3" />
			<circle class="robot-eye" cx="27.5" cy="56.5" r="1.3" />
			<rect class="bar-blue" x="36" y="51" width="46" height="12" rx="6" />
			<rect class="bar-blue" x="36" y="68" width="30" height="12" rx="6" />
		</g>
		<path class="arrow" d="M98,60 H110 M105,55 L110,60 L105,65" />
		<rect class="panel" x="116" y="18" width="72" height="84" rx="8" />
		<line class="strand-blue" x1="128" y1="42" x2="176" y2="42" />
		<line class="strand-green" x1="128" y1="50" x2="176" y2="50" />
		<line class="strand-blue" x1="128" y1="70" x2="176" y2="70" />
		<line class="strand-green" x1="128" y1="78" x2="176" y2="78" />
		<path class="strand-blue" d="M150,42 V70" />
		<path class="strand-green" d="M162,50 V78" />
		<circle class="badge" cx="186" cy="20" r="9" />
		<path class="check" d="M182,20 L185,23 L190,17" />
	{/if}
</svg>

<style>
	svg {
		--ill-blue: var(--landing-blue);
		--ill-green: var(--landing-green);
		--ill-muted: var(--landing-muted);
		--ill-card: var(--landing-card);
		--ill-border: var(--landing-border);
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.panel {
		fill: var(--ill-card);
		stroke: var(--ill-border);
		stroke-width: 1.5;
	}
	.rule {
		stroke: var(--ill-border);
		stroke-width: 1.5;
	}
	.dot {
		fill: var(--ill-border);
	}
	.bar-blue {
		fill: color-mix(in srgb, var(--ill-blue) 35%, transparent);
	}
	.bar-green {
		fill: color-mix(in srgb, var(--ill-green) 35%, transparent);
	}
	.bar-muted {
		fill: color-mix(in srgb, var(--ill-muted) 22%, transparent);
	}
	.helix-blue {
		fill: color-mix(in srgb, var(--ill-blue) 16%, var(--ill-card));
		stroke: var(--ill-blue);
		stroke-width: 1.75;
	}
	.helix-green {
		fill: color-mix(in srgb, var(--ill-green) 16%, var(--ill-card));
		stroke: var(--ill-green);
		stroke-width: 1.75;
	}
	.helix-free {
		fill: var(--ill-card);
		stroke: var(--ill-muted);
		stroke-width: 1.75;
		stroke-dasharray: 3 2.5;
	}
	.link {
		fill: none;
		stroke: var(--ill-muted);
		stroke-width: 1.5;
		stroke-dasharray: 2 3;
	}
	.slot {
		fill: none;
		stroke: var(--ill-muted);
		stroke-width: 1.25;
		stroke-dasharray: 3 3;
	}
	.piece {
		fill: color-mix(in srgb, var(--ill-green) 22%, var(--ill-card));
		stroke: var(--ill-green);
		stroke-width: 1.75;
	}
	.mesh {
		fill: none;
		stroke: var(--ill-muted);
		stroke-width: 1.25;
		stroke-dasharray: 3 3;
	}
	.vert-muted {
		fill: var(--ill-muted);
	}
	.vert-green {
		fill: var(--ill-green);
	}
	.arrow {
		fill: none;
		stroke: var(--ill-muted);
		stroke-width: 1.75;
	}
	/* Wide blue stroke under a narrower card-colored one reads as a double-helix edge. */
	.dx-outer {
		fill: none;
		stroke: var(--ill-blue);
		stroke-width: 7;
	}
	.dx-inner {
		fill: none;
		stroke: var(--ill-card);
		stroke-width: 3;
	}
	.avatar {
		fill: color-mix(in srgb, var(--ill-green) 22%, var(--ill-card));
		stroke: var(--ill-green);
		stroke-width: 1.5;
	}
	.robot-eye {
		fill: var(--ill-green);
	}
	.robot-line {
		stroke: var(--ill-green);
		stroke-width: 1.5;
	}
	.avatar-user {
		fill: color-mix(in srgb, var(--ill-muted) 16%, var(--ill-card));
		stroke: var(--ill-muted);
		stroke-width: 1.25;
	}
	.figure-user {
		fill: var(--ill-muted);
	}
	.strand-blue {
		fill: none;
		stroke: var(--ill-blue);
		stroke-width: 2.25;
	}
	.strand-green {
		fill: none;
		stroke: var(--ill-green);
		stroke-width: 2.25;
	}
	.badge {
		fill: var(--ill-green);
	}
	.block-blue {
		fill: color-mix(in srgb, var(--ill-blue) 14%, var(--ill-card));
		stroke: var(--ill-blue);
		stroke-width: 1.75;
	}
	.block-green {
		fill: color-mix(in srgb, var(--ill-green) 14%, var(--ill-card));
		stroke: var(--ill-green);
		stroke-width: 1.75;
	}
	.fiber-blue {
		stroke: color-mix(in srgb, var(--ill-blue) 55%, var(--ill-card));
		stroke-width: 1.5;
	}
	.fiber-green {
		stroke: color-mix(in srgb, var(--ill-green) 55%, var(--ill-card));
		stroke-width: 1.5;
	}
	.sticky {
		stroke: var(--ill-muted);
		stroke-width: 1.5;
		stroke-dasharray: 2 2;
	}
	.blob {
		fill: color-mix(in srgb, var(--ill-muted) 10%, transparent);
		stroke: var(--ill-muted);
		stroke-width: 1.25;
		stroke-dasharray: 3 3;
	}
	.ghost {
		opacity: 0.18;
	}
	.play {
		fill: var(--ill-muted);
	}
	.track {
		stroke: var(--ill-border);
		stroke-width: 4;
	}
	.progress {
		stroke: var(--ill-blue);
		stroke-width: 4;
	}
	.knob {
		fill: var(--ill-card);
		stroke: var(--ill-blue);
		stroke-width: 2;
	}
	.check,
	.download {
		fill: none;
		stroke: var(--ill-card);
		stroke-width: 2;
	}
	.fold {
		fill: var(--ill-border);
		stroke: var(--ill-border);
		stroke-width: 1.5;
	}
	.tag {
		fill: var(--ill-card);
		stroke: var(--ill-muted);
		stroke-width: 1.25;
	}
	.icon-green {
		fill: color-mix(in srgb, var(--ill-green) 22%, var(--ill-card));
		stroke: var(--ill-green);
		stroke-width: 1.5;
	}
	.icon-muted {
		fill: color-mix(in srgb, var(--ill-muted) 16%, var(--ill-card));
	}
	.label {
		fill: var(--ill-muted);
		font-family: var(--font-heading);
		font-size: 9px;
		text-anchor: middle;
	}
</style>
