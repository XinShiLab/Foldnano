<script lang="ts">
	import ercEuLogo from '$lib/assets/funders/erc-eu.webp';
	import kuLeuvenLogo from '$lib/assets/funders/ku-leuven.webp';
	import { FUNDING_STATEMENT } from '$lib/support/support';

	let { class: className = '', textClass = '' }: { class?: string; textClass?: string } = $props();
</script>

<div class="flex flex-col gap-3 {className}">
	<!-- White tile in dark mode only: both logos have dark ink on transparency. -->
	<div
		class="flex w-fit shrink-0 flex-wrap items-center gap-5 rounded-lg dark:bg-white dark:px-3 dark:py-2"
	>
		<img
			src={ercEuLogo}
			alt="Funded by the European Union. European Research Council, established by the European Commission"
			class="h-12 w-auto"
			width="900"
			height="388"
			loading="lazy"
		/>
		<img
			src={kuLeuvenLogo}
			alt="KU Leuven"
			class="h-8 w-auto"
			width="444"
			height="162"
			loading="lazy"
		/>
	</div>
	<p class={textClass}>{FUNDING_STATEMENT}</p>
</div>
