<script lang="ts">
	// Draws a Part that isn't being edited (see-through unless `ghost` is off) once per visible
	// instance, in the same line / NT style as the active Part. Its own effect rebuilds only when
	// that Part, its kept relaxed poses or those view settings change; moving or hiding an
	// instance only re-places the shared copies.
	import * as THREE from 'three';
	import type { Part } from '$lib/model/Part';
	import type { Occurrence } from '$lib/model/Assembly';
	import type { BlockTransformOverride } from '$lib/model/rbs/rbsTypes';
	import { buildScene } from './helixGeometry';
	import type { NtModelStyle } from './ntCartoon';
	import { disposeGroup } from './threeUtils';
	import { CYLINDERS_NAME, LABELS_NAME, ghostifyGroup, instanceCopy } from './assemblyScene';

	interface Props {
		parent: THREE.Object3D;
		part: Part;
		occurrences: Occurrence[];
		/** The Part's kept relaxation result, drawn instead of the design's positions. */
		relaxed?: Map<string, BlockTransformOverride>;
		/** False draws the Part solid, like the active one. */
		ghost: boolean;
		showNtModel: boolean;
		ntStyle: NtModelStyle;
		onChange: () => void;
	}

	let { parent, part, occurrences, relaxed, ghost, showNtModel, ntStyle, onChange }: Props =
		$props();

	function build() {
		const args = [undefined, null, null, relaxed, undefined, undefined, ntStyle] as const;
		if (!showNtModel) return buildScene(part, false, ...args);
		try {
			return buildScene(part, true, ...args);
		} catch (err) {
			// Same fallback as the active Part, but quiet: one toast per Part would pile up.
			console.warn(`NT model unavailable for Part "${part.name}"; showing lines.`, err);
			return buildScene(part, false, ...args);
		}
	}

	let template = $state.raw<THREE.Group | null>(null);

	$effect(() => {
		const built = build();
		built.labels.name = LABELS_NAME;
		built.cylinders.name = CYLINDERS_NAME;
		// Not drawn, but still raycast so a double-click on this Part picks its instance.
		built.cylinders.visible = false;
		if (ghost) ghostifyGroup(built.group);
		template = built.group;
		return () => disposeGroup(built.group);
	});

	$effect(() => {
		const source = template;
		if (!source) return;
		const copies = occurrences
			.filter((occurrence) => occurrence.visible)
			.map((occurrence) => instanceCopy(source, occurrence.transform, occurrence.id));
		for (const copy of copies) parent.add(copy);
		onChange();
		return () => {
			for (const copy of copies) parent.remove(copy);
			onChange();
		};
	});
</script>
