import { collectDesignIssues, type DesignCheckSelection } from '$lib/model/checks/collect';
import type { Vec3 } from '$lib/model/geometry3d/dnaGeometry';
import type { DesignIssue } from '$lib/model/checks/designIssue';
import { designCheckPrompt } from '../designCheckPrompt.svelte';
import { checkPartIntegrity } from '$lib/model/checks/integrity';
import { notifyDesignIssues } from './documentRecovery';
import type { CadnanoLattice } from '$lib/model/io/cadnanoLattice';
import { createContext, untrack } from 'svelte';
import type { Stage } from 'svelte-konva';
import { SvelteSet } from 'svelte/reactivity';
import { notify } from '$lib/notifications/notify.svelte';

import type { Category, EditorMode, LeafTarget } from '$lib/canvasEditor/core/modes';
import { PluginCoordinator } from '$lib/plugin/PluginCoordinator.svelte';
import { PluginRegistry } from '$lib/plugin/PluginRegistry.svelte';
import { PluginInstallGate } from '../Plugin/PluginInstallGate.svelte';
import { PluginDevMode } from '$lib/plugin/PluginDevMode.svelte';
import { AgentRunListener } from '$lib/plugin/AgentRunListener.svelte';
import { buildDesignOverview } from '$lib/model/io/designOverview';
import { SameDesignGate } from './SameDesignGate.svelte';
import { LinkedPluginReviewGate } from '../Plugin/LinkedPluginReviewGate.svelte';
import type { SegmentEnd, OligoSegment } from '$lib/model/Oligo';
import type Oligo from '$lib/model/Oligo';
import {
	DEFAULT_OLIGO_LENGTH_LIMITS,
	normalizeOligoLengthLimits,
	type OligoLengthLimits,
} from './oligoHighlight';
import type { Part } from '$lib/model/Part';
import type { NtModelStyle } from '../View3D/ntCartoon';
import type { Occurrence } from '$lib/model/Assembly';
import type { DuplicateCheck } from '$lib/model/Part/Part.svelte';
import {
	type DesignRegion,
	type RegionKind,
	FreeformRegion,
	HoneycombRegion,
	SquareRegion,
	WireframeRegion,
	type ReferenceGeometry,
	type ReferenceMesh,
} from '$lib/model/Part/DesignRegion';
import { hasFiniteVertices, scaleReferenceMesh } from '$lib/model/geometry3d/referenceMesh';
import { readPlyMeshFile } from '$lib/model/io/plyMesh';
import { Plane } from '$lib/model/Part/Plane.svelte';
import type { SolverParams } from '$lib/model/rbs/rbsTypes';
import type { GizmoMode } from '../View3D/transformGizmo';
import type { OverlayInstance } from '../View3D/overlayInstance';
import type { OxDnaReplay } from '../View3D/replay/OxDnaReplay.svelte';
import type { ReplayFrameRenderer, VideoSize } from '../View3D/replay/replayVideoExport';
import { addPlaneCmd, removePlaneCmd } from '$lib/commands/planes';
import { addRegionAndPlaneCmd, setRegionReferenceGeometryCmd } from '$lib/commands/regions';
import { addPartCmd, deletePartCmd } from '$lib/commands/assembly';
import { transformPlaneCmd } from '$lib/commands/planes';
import type { HistoryEntry } from '$lib/commands/historyChanges';
import { BUILTIN_MODIFICATIONS } from '$lib/model/modifications';
import {
	DEFAULT_STICKY_LENGTH,
	MIN_STICKY_LENGTH,
	type StickyLinkMode,
} from '$lib/model/stickyEnds/stickyEnds';
import { StickyEndMatcher } from '$lib/services/stickyEnds/StickyEndMatcher.svelte';
import { OverlapChecker } from '$lib/services/overlaps/OverlapChecker.svelte';
import FoldnanoDocument from '$lib/model/document.svelte';
import { CadnanoJSON } from '$lib/model/io/cadnanoJSON';
import type {
	CanHide,
	CanHighlight,
	CanWarn,
	ColorContext,
	ContextMenuInfo,
	ModificationContext,
	RecentSequenceFill,
	SelectAllMode,
	SelectionToggle,
	SequenceContext,
	SkipInsertContext,
	TemporalPartInfo,
} from './types';
import { EditorDocumentSession } from './EditorDocumentSession.svelte';
import type { StorageManager } from '$lib/services/storage';
import type { SidePanelId } from '../sidePanels';
import type { SimulationExportRequest } from '$lib/model/io/assemblyNtModel';

export type ActiveViewer = 'STRAND' | 'HELIX' | 'VIEW3D';

/** What the Split region tool would do on click: split between helix rows, or along the helix
 * axis just before bp `cut` (`ok` false carries the reason it can't). */
export type SplitPreview =
	| {
			kind: 'rows';
			gapAfterVhId: string;
			regionId: string;
			newRegionName: string;
			gapDisplayRow: number;
	  }
	| {
			kind: 'bp';
			regionId: string;
			cut: number;
			newRegionName: string;
			ok: boolean;
			shift: number;
			reason: string;
			blockingSegmentIds: string[];
	  };

/** Placement state of an in-progress Duplicate (DUPLICATE mode). `anchorBp` is the pointer bp
 * at which `baseDelta` was last pinned; null until the pointer next moves. `linked` places
 * mirror copies: a new repeat group, or another instance of `groupId`. */
export interface DuplicateState {
	oligos: Oligo[];
	linked: boolean;
	groupId: string | null;
	snapStep: number;
	anchorBp: number | null;
	baseDelta: number;
	delta: number;
	check: DuplicateCheck;
}

export interface StrandToolbarController {
	part: Part;
	stage: Stage | undefined;
	updateViewportBounds: () => void;
	updateViewportScale: () => void;
	/** Shifts the view by screen pixels; positive dx/dy moves the content right/down. */
	panBy: (dx: number, dy: number) => void;
	/**
	 * Centers the view on a helix's base, expanding its region if collapsed; false if not shown.
	 * `onlyIfOffscreen` leaves the view alone when that base is already on screen.
	 */
	centerOn: (vhId: string, bp: number, opts?: { onlyIfOffscreen?: boolean }) => boolean;
	/** Scrolls vertically until a helix's row is on screen (no-op if it already is); false if not shown. */
	revealVh: (vhId: string) => boolean;
	/** Brings the selection into view (or every helix when nothing is selected); never zooms in. */
	fitView: () => void;
	/** Default zoom at base 0, scrolled to the active region's header. */
	resetView: () => void;
}

export interface HelixToolbarController {
	stage: Stage | undefined;
	/** Zooms and pans to the active region's helices; set by viewers that support it. */
	fitView?: () => void;
}

export interface View3DToolbarDiagnostics {
	maxConstraintError: number;
	rmsConstraintError: number;
	maxOverlap: number;
	blockCount: number;
	constraintCount: number;
}

export type View3DToolPanelMode = 'inspector' | 'overlays' | 'mesh' | 'replay' | 'overlaps';

export interface View3DToolbarController {
	showVH: boolean;
	showNtModel: boolean;
	ntStyle: NtModelStyle;
	solidOtherParts: boolean;
	showCursor: boolean;
	selectionMode: boolean;
	lockSelection: boolean;
	useRelaxedPositions: boolean;
	hasRelaxedPositions: boolean;
	isSimStale: boolean;
	showStress: boolean;
	simRunning: boolean;
	simDiagnostics: View3DToolbarDiagnostics | null;
	solverParams: SolverParams;
	showDesign: boolean;
	showCoordinateAxis: boolean;
	showPlanes: boolean;
	show3DOverlays: boolean;
	overlays: OverlayInstance[];
	activeOverlayId: string | null;
	selectedPlaneId: string | null;
	gizmoMode: GizmoMode;
	showStats: boolean;
	planeSelectionMode: boolean;
	pendingBasePlane: 'XY' | 'XZ' | 'YZ';
	pendingRegionKind: RegionKind | null;
	toolPanelMode: View3DToolPanelMode;
	/** Session-only oxDNA trajectory replay for the current part. */
	replay: OxDnaReplay | null;
	onToggleLock: () => void;
	onResetCamera?: () => void;
	onFrameActivePlane?: () => void;
	onSimulate?: () => void;
	onClearRelaxed?: () => void;
	onDownload?: () => void;
	/** Offscreen renderer of the shown replay for video export (null size = the 3D view's). */
	onCreateReplayFrameRenderer?: (size: VideoSize | null) => ReplayFrameRenderer | null;
	onExportGlb?: () => void;
	onExportOxDna?: (request?: SimulationExportRequest) => void;
	onExportMrdna?: (request?: SimulationExportRequest) => void;
	onLoadOverlay?: (file: File) => Promise<void>;
	onDuplicateOverlay?: (id: string) => void;
	onClearOverlay?: (id: string) => void;
	onFrameOverlay?: (id: string) => void;
	/** Moves the 3D camera onto a lab-space box, keeping its viewing direction. */
	onFrameBounds?: (min: Vec3, max: Vec3) => void;
	onToggleOverlayPlacement?: (id: string) => void;
	onResetOverlayPlacement?: (id: string) => void;
	onToggleOverlayGhost?: (id: string) => void;
	onToggleOverlayVisible?: (id: string) => void;
	onSelectBasePlane?: (plane: 'XY' | 'XZ' | 'YZ') => void;
	onAddPlane?: () => void;
	onRemovePlane?: () => void;
	onToggleShowVH?: () => void;
	onToggleCursor?: () => void;
	onTogglePlanes?: () => void;
	onToggleNtModel?: () => void;
}

/** Mirror oligos can't be edited on their own, so selecting any part of one selects its
 * whole original instead. */
function redirectMirrorEnds(ends: SegmentEnd[]): SegmentEnd[] {
	if (!ends.some((end) => end.segment?.oligo?.isMirror)) return ends;
	return ends.flatMap((end) => {
		const tag = end.segment?.oligo?.mirrorOf;
		if (!tag) return [end];
		const source = end.inPart.getOligoById(tag.sourceOligoId);
		return source ? [...source.allEnds] : [];
	});
}

class EndSelection {
	ends: SvelteSet<SegmentEnd> = $state(new SvelteSet());

	set(newEnds: SegmentEnd[]) {
		this.ends.clear();
		redirectMirrorEnds(newEnds).forEach((end) => this.ends.add(end));
	}

	add(ends: SegmentEnd[]) {
		redirectMirrorEnds(ends).forEach((end) => this.ends.add(end));
	}

	remove(ends: SegmentEnd[]) {
		ends.forEach((end) => this.ends.delete(end));
	}

	clear() {
		this.ends.clear();
	}

	includesAll(ends: SegmentEnd[]): boolean {
		for (const end of ends) {
			if (!this.ends.has(end)) return false;
		}
		return true;
	}
}

export { type EndSelection };

const fromToggleToLeafTarget = (toggles: SelectionToggle[]): Set<LeafTarget | Category> => {
	const withAlwaysOn = [...toggles, 'EMPTY', 'VH', 'VH_TAG', 'VH_GRID', 'CS_CURSOR', 'CONTROL'] as (
		LeafTarget | Category
	)[];
	return new Set<LeafTarget | Category>(withAlwaysOn);
};

const DETAIL_ZOOM_THRESHOLD = 0.6;
const DESIGN_CHECK_MAX_WAIT_MS = 1000;
const CONTEXT_SAVE_DELAY_MS = 500;
const DESIGN_CHECK_DELAY_MS = 150;

const DEFAULT_DESIGN_CHECKS: DesignCheckSelection = {
	integrity: true,
	simulation: false,
	cadnano: false,
	stickyPairs: true,
};

class StrandViewContext {
	selected: EndSelection = $state(new EndSelection());
	selectAllMode: SelectAllMode = $state('NONE');
	tempParts: TemporalPartInfo[] = $state([]);
	footnote: string = $state('');
	hoverOligo: Oligo | null = $state(null);
	hoverSegment: OligoSegment | null = $state(null);

	colorContext: ColorContext = $state({
		currentColor: '#ff0000',
		savedColors: ['#ff0000', '#00ff00', '#0000ff'],
	});
	sequenceContext: SequenceContext = $state({
		mode: 'RANDOM',
		gcContent: 0.5,
		base: 'T',
		sequence: '',
		fillType: 'ONLY_EMPTY',
		fillResults: [],
	});
	recentFill: RecentSequenceFill | null = $state.raw(null);
	modificationContext: ModificationContext = $state({
		currentModification: null,
		builtinModifications: [...BUILTIN_MODIFICATIONS],
	});
	skipInsertContext: SkipInsertContext = $state({
		applyToAllVh: false,
	});

	hideContext: Record<CanHide, boolean> = $state({
		crossovers: false,
		unconstrained_crossovers: false,
		sequence: false,
	});
	highlightContext: Record<CanHighlight, boolean> = $state({
		scaffold: false,
		circular_strand: false,
		// free_end: false,
		modification_site: false,
		longer_than: false,
		shorter_than: false,
		sticky_end_matches: false,
	});
	oligoLengthLimits: OligoLengthLimits = $state({ ...DEFAULT_OLIGO_LENGTH_LIMITS });
	/** Shortest complementary run that counts as a sticky-end match (`MIN_STICKY_LENGTH` up). */
	stickyEndMinLength: number = $state(DEFAULT_STICKY_LENGTH);
	/** 3D sticky-end lines between instances: every possible binding, or nearest per instance. */
	stickyEndLinkMode: StickyLinkMode = $state('all');
	warningContext: Record<CanWarn, boolean> = $state({
		mismatch: true,
	});
	/** Which design checks the issue overlay shows; editor rules on, export profiles opt-in. */
	designChecks: DesignCheckSelection = $state({ ...DEFAULT_DESIGN_CHECKS });
	// Scaffold off: it runs through every helix of an origami, so it's the easiest thing to mis-click.
	selectionToggles: SelectionToggle[] = $state(['STAP', 'END', 'XOVER', 'SEGMENT']);
	selectionFilter: Set<LeafTarget | Category> = $derived(
		fromToggleToLeafTarget(this.selectionToggles)
	);
	collapsedRegionIds: string[] = $state([]);
	showBlocks: boolean = $state(false);
	csCursorIdx: number = $state(0);
	activeCsRegionId: string | null = $state(null);
	splitPreviewState: SplitPreview | null = $state.raw(null);
	// Raw: holds live Oligo instances, and every update replaces the whole object.
	duplicateState: DuplicateState | null = $state.raw(null);
	contextMenu: ContextMenuInfo = $state({
		x: 0,
		y: 0,
		targetId: '',
		targetKind: '',
		visible: false,
		items: [],
	});
	activeAround: { rowIdx: number; bpIdx: number } = $state({ rowIdx: -1, bpIdx: -1 });

	viewportBounds = $state({
		x: 0,
		y: 0,
		width: 1000,
		height: 800,
	});

	viewportScale: number = $state(1.0);

	/** What viewport culling tests against: the viewport plus a margin, replaced only when the
	 * viewport nears its edge (`nextRenderWindow`). Cull against this, not `viewportBounds`,
	 * which changes on every pan and zoom step. */
	renderBounds = $state.raw({ x: -250, y: -200, width: 1500, height: 1200 });

	/** Zoomed in far enough for sequence letters and modification names. Read this instead of
	 * comparing `viewportScale`, so a zoom step re-evaluates readers only when it flips. */
	isDetailZoom: boolean = $derived(this.viewportScale > DETAIL_ZOOM_THRESHOLD);
}

export interface SerializableStrandViewContext {
	colorContext: ColorContext;
	sequenceContext: SequenceContext;
	modificationContext: ModificationContext;
	hideContext: Record<CanHide, boolean>;
	/** Saves from before the length limits were editable hold `longer_than_90` / `shorter_than_15`. */
	highlightContext: Partial<Record<CanHighlight | 'longer_than_90' | 'shorter_than_15', boolean>>;
	oligoLengthLimits?: OligoLengthLimits;
	stickyEndMinLength?: number;
	stickyEndLinkMode?: StickyLinkMode;
	warningContext?: Record<CanWarn, boolean>;
	designChecks?: DesignCheckSelection;
	selectionToggles: SelectionToggle[];
	collapsedRegionIds: string[];
	csCursorIdx: number;
	activeCsRegionId: string | null;
	activePartId?: string | null;
}

export interface MeshDraft {
	mesh: ReferenceMesh;
	fileName: string;
	/** Nanometres per file unit. */
	scale: number;
}

export class EditorViewContext {
	strandViewContext: StrandViewContext = new StrandViewContext();
	selectedFreeformVhIndices: SvelteSet<number> = new SvelteSet();
	selectedLatticeVhIndices: SvelteSet<number> = new SvelteSet();
	otherFootnote: string = $state('');
	editorMode: EditorMode = $state('SELECT');
	activeViewer: ActiveViewer = $state('STRAND');
	show3D: boolean = $state(false);
	showShortcuts: boolean = $state(false);
	aboutDialogOpen: boolean = $state(false);
	showBackups: boolean = $state(false);
	showScaffoldMap: boolean = $state(false);
	/** The Sticky Ends tool panel; opening it shows the matches too. */
	showStickyEndsPanel: boolean = $state(false);
	/** Sticky-end matches of the open design, computed while the highlight or panel shows them. */
	readonly stickyEnds = new StickyEndMatcher(
		() => this.currentDoc,
		() => ({
			enabled:
				this.strandViewContext.highlightContext.sticky_end_matches || this.showStickyEndsPanel,
			minLength: this.strandViewContext.stickyEndMinLength,
		})
	);
	/** Show where helices overlap in 3D (markers, the Overlaps panel's list, the badge). */
	showOverlaps: boolean = $state(false);
	/** While overlaps show, dim every strand of the active Part that isn't in one. */
	overlapLens: boolean = $state(true);
	/** Draw duplex clashes as solid cylinders shaded where they run into each other. */
	overlapShading: boolean = $state(true);
	/** Also mark overlaps involving ssDNA in 3D (always listed in the panel). */
	overlapShowSoft: boolean = $state(false);
	/** Helix overlaps of the open design as placed in 3D, computed while they are shown. */
	readonly overlaps = new OverlapChecker(
		() => this.currentDoc,
		() => ({ enabled: this.show3D && this.showOverlaps })
	);
	showSidePanel: boolean = $state(false);
	sidePanelTab: SidePanelId = $state('GITHUB');
	/** Plugin ids whose code editor is in a pop-out window; their panel stays mounted off-tab. */
	poppedOutPluginPanels: SvelteSet<string> = new SvelteSet();
	/** Owned plugins whose editor panel has a sidebar icon; open editors stay mounted off-tab. */
	pluginEditorIds: SvelteSet<string> = new SvelteSet();
	newFileDialogOpen: boolean = $state(false);
	/** Link Part from… (linked Parts); opened from the Assembly panel and the start screen. */
	insertLinkedPartDialogOpen: boolean = $state(false);
	/** Design listed first in Link Part from…: the one a new assembly was started from. */
	insertLinkedPartFromDocId: string | null = $state(null);
	publishToGitHubDialogOpen: boolean = $state(false);
	activeGitHubTab: 'files' | 'changes' | 'graph' = $state('files');
	localOnlyEntriesVersion: number = $state(0);
	repoTreeVersion: number = $state(0);
	strandToolbarController: StrandToolbarController | null = $state(null);
	helixToolbarController: HelixToolbarController | null = $state(null);
	view3DToolbarController: View3DToolbarController | null = $state(null);
	planeSelectionMode: boolean = $state(false);
	pendingRegionKind: RegionKind | null = $state(null);
	pendingBasePlane: 'XY' | 'XZ' | 'YZ' = $state('XY');
	/** A chosen mesh not yet on a region: previewed in 3D until it is confirmed or cancelled. */
	meshDraft: MeshDraft | null = $state.raw(null);
	scaledMeshDraft: ReferenceMesh | null = $derived(
		this.meshDraft ? scaleReferenceMesh(this.meshDraft.mesh, this.meshDraft.scale) : null
	);
	hiddenReferenceMeshRegionIds = new SvelteSet<string>();
	hidden3DRegionIds = new SvelteSet<string>();
	isAddingRegionToExistingPart: boolean = $state(false);
	/** The Part that was active before `startNewPart`, restored if the plane picker is cancelled. */
	#partBeforeNewPart: string | null = null;
	/**
	 * The Part the open plane picker created (a new Part, or a new design's first one), and the
	 * history entry that added it. The picker previews the chosen plane on this Part only, and
	 * cancel or confirm act on it by id, never on whatever Part is active by then.
	 */
	#draftPart: DraftPart | null = null;
	/** The Part an open Add Region picker adds to; confirm refuses any other. */
	#regionTargetPartId: string | null = null;
	activeRegionId: string | null = $state(null);
	/** The Part the editor works on; null means the document's first Part. See `activePart`. */
	activePartId: string | null = $state(null);
	/** Which instance of the active Part the 3D view edits; null means its first one. */
	editedOccurrenceId: string | null = $state(null);
	/** The instance the 3D gizmo is moving, if any (any Part's, not only the active one). */
	movingOccurrenceId: string | null = $state(null);
	footnote: string = $derived(`${this.otherFootnote} | ${this.strandViewContext.footnote}`);

	pluginRegistry: PluginRegistry = new PluginRegistry();
	session: EditorDocumentSession;
	pluginCoordinator: PluginCoordinator;
	pluginInstallGate: PluginInstallGate;
	pluginDevMode: PluginDevMode;
	agentRuns: AgentRunListener;
	linkedPluginReviewGate = new LinkedPluginReviewGate();
	sameDesignGate = new SameDesignGate();

	constructor() {
		this.session = new EditorDocumentSession({
			resetEphemeralEditorState: () => this.#resetEphemeralEditorState(),
			clearStaleSelectionsAfterReplay: () => this.#clearStaleSelectionsAfterReplay(),
			repairActiveRegion: () => this.repairActiveRegion(),
			loadPersistedContext: () => this.loadContextFromLocalStorage(),
			savePersistedContext: () => this.saveContextToLocalStorage(),
			isEditorBusy: () => this.#isBusyForIdleSave(),
			chooseSameDesignAction: (question) => this.sameDesignGate.request(question),
		});
		this.pluginCoordinator = new PluginCoordinator(
			this.pluginRegistry,
			() => this.currentDoc,
			() => this.historyStack,
			() => this.activeRegion
		);
		this.pluginRegistry.setBusyCheck((id) => this.pluginCoordinator.isPluginBusyOrPending(id));
		this.pluginCoordinator.setEditGate(() => this.session.isTabOwner);
		this.pluginCoordinator.setActivePartGetter(() => this.activePart);
		this.pluginCoordinator.setCadnanoInputReviewer((pluginName, issues) =>
			designCheckPrompt.ask({
				title: `Run "${pluginName}" on this region?`,
				description:
					"This plugin works on cadnano JSON, which can't hold all of this region. If you apply its result, what cadnano drops is lost from the region.",
				proceedLabel: 'Run anyway',
				issues,
			})
		);
		this.pluginInstallGate = new PluginInstallGate(() => this.pluginRegistry);
		this.pluginDevMode = new PluginDevMode(this.pluginRegistry, () => this.pluginCoordinator);
		this.pluginCoordinator.setLinkedFolderReader((plugin) => this.pluginDevMode.readFolder(plugin));
		this.pluginDevMode.setReviewer((review) => this.linkedPluginReviewGate.request(review));
		this.agentRuns = new AgentRunListener({
			registry: this.pluginRegistry,
			devMode: this.pluginDevMode,
			getCoordinator: () => this.pluginCoordinator,
			getDocId: () => this.session.currentDoc.id,
			getDocName: () => this.session.currentDoc.name,
			isAwaitingUser: () => this.linkedPluginReviewGate.pending !== null,
			getPartJson: () => {
				const part = this.activePart;
				return part ? JSON.stringify(part.toJSON()) : null;
			},
			getOverview: (part = this.activePart ?? undefined) =>
				part ? buildDesignOverview(part, this.activeRegionId) : null,
			canEdit: () => this.session.isTabOwner,
			origin: typeof window === 'undefined' ? '' : window.location.origin,
		});
		this.pluginCoordinator.setPendingResolvedListener((token, resolution) =>
			this.agentRuns.onPendingResolved(token, resolution)
		);
		// An unsaved draft brings its editor's icon back after a reload.
		void this.pluginRegistry.ready.then(() => {
			for (const plugin of this.pluginRegistry.all) {
				if (plugin.authoring && plugin.draftCode !== null && plugin.enabled) {
					this.pluginEditorIds.add(plugin.manifest.id);
				}
			}
		});
		this.#startDesignChecks();
	}

	get currentDoc(): FoldnanoDocument {
		return this.session.currentDoc;
	}

	get storageManager(): StorageManager {
		return this.session.storageManager;
	}

	get historyStack() {
		return this.session.historyStack;
	}

	/** A pointer is pressed; a drag may run longer than the idle delay between events. */
	#pointerHeld = false;

	/** Window-level input feed for the idle autosave (`docs/autosave.md` § Idle save). */
	noteInputActivity(e: Event): void {
		if (e instanceof PointerEvent) {
			if (e.type === 'pointerdown') this.#pointerHeld = true;
			else if (e.type === 'pointerup' || e.type === 'pointercancel') this.#pointerHeld = false;
			else if (e.buttons === 0) {
				// Hovering isn't editing; it also clears a press whose release landed off-window.
				this.#pointerHeld = false;
				return;
			}
		}
		this.historyStack.noteActivity();
	}

	#isBusyForIdleSave(): boolean {
		const view3D = this.view3DToolbarController;
		return this.#pointerHeld || !!view3D?.simRunning || !!view3D?.replay?.playing;
	}

	get isTabOwner(): boolean {
		return this.session.isTabOwner;
	}

	/** Whether the helix and strand tools may edit the active Part: this tab owns the document
	 * and the Part isn't linked from another design (the history guard refuses those edits). */
	get canEditActivePart(): boolean {
		return this.session.isTabOwner && !this.activePart?.source;
	}

	/** Pan always; Select in the owning tab (it only selects on a linked Part); the editing
	 * modes only where `canEditActivePart`. */
	isModeEnabled(mode: EditorMode): boolean {
		if (mode === 'PAN') return true;
		if (mode === 'SELECT') return this.session.isTabOwner;
		return this.canEditActivePart;
	}

	openSidePanel(tab: SidePanelId): void {
		this.sidePanelTab = tab;
		this.showSidePanel = true;
	}

	closeSidePanel(): void {
		this.showSidePanel = false;
	}

	setSidePanelTab(tab: SidePanelId): void {
		this.sidePanelTab = tab;
	}

	/** Opens an owned plugin's editor panel; other open editors keep theirs. */
	openPluginEditor(pluginId: string): void {
		this.pluginEditorIds.add(pluginId);
		this.openSidePanel(`plugin:${pluginId}` as const);
	}

	/** Removes the editor's sidebar icon; a stored draft is kept. */
	closePluginEditor(pluginId: string): void {
		this.pluginEditorIds.delete(pluginId);
		this.poppedOutPluginPanels.delete(pluginId);
		if (this.sidePanelTab === (`plugin:${pluginId}` as const)) this.sidePanelTab = 'PLUGIN';
	}

	toggleSidePanel(tab: SidePanelId): void {
		if (this.showSidePanel && this.sidePanelTab === tab) {
			this.closeSidePanel();
			return;
		}
		this.openSidePanel(tab);
	}

	#designIssues = $state.raw<DesignIssue[]>([]);
	#stopDesignChecks: (() => void) | null = null;

	/** Issues of the checks selected in `designChecks`. The checks walk every base, so they run
	 * shortly after an edit, when the browser is idle, instead of inside it; a burst of edits
	 * runs them once. The list shown meanwhile is the previous one. */
	get designIssues(): DesignIssue[] {
		return this.#designIssues;
	}

	#startDesignChecks(): void {
		this.#stopDesignChecks = $effect.root(() => {
			$effect(() => {
				const { integrity, simulation, cadnano, stickyPairs } = this.strandViewContext.designChecks;
				const doc = this.currentDoc;
				void this.historyStack.revision;
				const part = this.activePart ?? undefined;
				const region = this.activeRegion;
				const linkState = part ? this.session.partLinks.statusOf(part)?.state : null;
				const run = () => {
					this.#designIssues = untrack(() =>
						collectDesignIssues(
							part,
							region,
							{ integrity, simulation, cadnano, stickyPairs },
							linkState,
							doc
						)
					);
				};
				if (typeof window === 'undefined') return run();
				// Safari has no requestIdleCallback before 26.
				if (!window.requestIdleCallback) {
					const timer = window.setTimeout(run, DESIGN_CHECK_DELAY_MS);
					return () => window.clearTimeout(timer);
				}
				const handle = window.requestIdleCallback(run, { timeout: DESIGN_CHECK_MAX_WAIT_MS });
				return () => window.cancelIdleCallback(handle);
			});
		});
	}

	/** Whether the fill highlight survives the current mode: Sequence, or panning to inspect it. */
	get keepsRecentFill(): boolean {
		return this.editorMode === 'SEQUENCE' || this.editorMode === 'PAN';
	}

	/** The last Sequence-tool fill, while it is still the latest edit and Sequence (or Pan) mode is on. */
	get activeRecentFill(): RecentSequenceFill | null {
		const fill = this.strandViewContext.recentFill;
		if (!fill || !this.keepsRecentFill) return null;
		return fill.revision === this.historyStack.revision ? fill : null;
	}

	/**
	 * The one Part the 2D views, tools and plugins edit. Falls back to the first Part while
	 * `activePartId` is unset or names a Part the document no longer has.
	 */
	get activePart(): Part | null {
		const parts = this.currentDoc.parts;
		if (this.activePartId) {
			const part = parts.find((p) => p.id === this.activePartId);
			if (part) return part;
		}
		return parts[0] ?? null;
	}

	/** The placement of the active Part the 3D view edits in; null only for an unplaced Part. */
	get activeOccurrence(): Occurrence | null {
		const part = this.activePart;
		if (!part) return null;
		const occurrences = this.currentDoc.assembly.occurrencesOf(part.id);
		return occurrences.find((o) => o.id === this.editedOccurrenceId) ?? occurrences[0] ?? null;
	}

	/** Makes the instance's Part active and edits it in that instance's placement. */
	editOccurrence(occurrenceId: string): void {
		const occurrence = this.currentDoc.assembly.getById(occurrenceId);
		if (!occurrence || !this.currentDoc.parts.some((p) => p.id === occurrence.partId)) return;
		this.setActivePart(occurrence.partId);
		this.editedOccurrenceId = occurrenceId;
	}

	/** Shows the 3D view with the move gizmo on this instance. */
	startMovingOccurrence(occurrenceId: string): void {
		if (!this.currentDoc.assembly.getById(occurrenceId)) return;
		this.movingOccurrenceId = occurrenceId;
		if (this.view3DToolbarController) this.view3DToolbarController.activeOverlayId = null;
		this.show3D = true;
		this.setActiveViewer('VIEW3D');
	}

	stopMovingOccurrence(): void {
		this.movingOccurrenceId = null;
	}

	/** Switches the edited Part. Selections, the active region and pending previews belong to the
	 * old Part, so they are dropped here rather than left pointing into it. */
	setActivePart(partId: string | null): void {
		// Switching Parts abandons a plane picker that is open for a new Part or region.
		if (this.planeSelectionMode && partId !== this.activePart?.id) this.cancelRegionCreation();
		const before = this.activePart;
		this.activePartId = this.currentDoc.parts.find((p) => p.id === partId)?.id ?? null;
		if (this.activePart === before) return;
		this.editedOccurrenceId = null;
		this.#clearStaleSelectionsAfterReplay();
		this.strandViewContext.recentFill = null;
		this.strandViewContext.splitPreviewState = null;
		this.strandViewContext.activeCsRegionId = null;
		if (this.view3DToolbarController) this.view3DToolbarController.selectedPlaneId = null;
		this.pluginCoordinator.pendingApply = null;
		this.activeRegionId = null;
		this.repairActiveRegion();
		// A linked Part is read-only: only Pan and Select stay enabled (`isModeEnabled`).
		if (!this.isModeEnabled(this.editorMode)) this.editorMode = 'SELECT';
	}

	get activeRegion(): DesignRegion | null {
		const part = this.activePart;
		if (!part || !this.activeRegionId) return null;
		return part.regions.find((region) => region.id === this.activeRegionId) ?? null;
	}

	get activePlane(): Plane | null {
		const region = this.activeRegion;
		const part = this.activePart;
		if (!region || !part) return null;
		return part.getPlaneById(region.planeId);
	}

	setActiveRegion(regionId: string | null): void {
		// The cross-section cursor follows the activated region, even one already active, whose
		// cursor may have been left elsewhere (a restored view, an older session).
		if (regionId !== null) this.moveCsCursorToRegion(regionId);
		if (this.activeRegionId === regionId) return;
		this.strandViewContext.selected.clear();
		this.clearSelectedFreeformVhs();
		this.clearSelectedLatticeVhs();
		this.activeRegionId = regionId;
	}

	private moveCsCursorToRegion(regionId: string): void {
		const strandCtx = this.strandViewContext;
		strandCtx.activeCsRegionId = regionId;
		const region = this.activePart?.regions.find((r) => r.id === regionId);
		if (region && strandCtx.csCursorIdx >= region.maxBase) {
			strandCtx.csCursorIdx = Math.max(0, region.maxBase - 1);
		}
	}

	/**
	 * After a Part's object was replaced outside undo/redo (a linked Part's Update): selections hold
	 * the old Part's objects, and its active region may be gone. Same cleanup as after a replay.
	 */
	afterPartReplaced(partId: string): void {
		if (this.activePart?.id === partId) this.#clearStaleSelectionsAfterReplay();
		this.repairActiveRegion();
	}

	repairActiveRegion(): void {
		if (this.activePartId && !this.currentDoc.parts.some((p) => p.id === this.activePartId)) {
			this.activePartId = null;
		}
		const part = this.activePart;
		if (!part || part.regions.length === 0) {
			this.setActiveRegion(null);
			return;
		}
		if (this.activeRegionId && part.regions.some((region) => region.id === this.activeRegionId)) {
			return;
		}
		this.setActiveRegion(part.getDefaultRegion()?.id ?? null);
	}

	setActiveViewer(viewer: ActiveViewer): void {
		this.activeViewer = viewer;
	}

	activateHelixPane(): void {
		this.activeViewer = this.show3D ? 'VIEW3D' : 'HELIX';
	}

	setShow3D(nextShow3D: boolean): void {
		this.show3D = nextShow3D;
		if (this.activeViewer === 'HELIX' || this.activeViewer === 'VIEW3D') {
			this.activeViewer = nextShow3D ? 'VIEW3D' : 'HELIX';
		}
	}

	registerStrandToolbarController(controller: StrandToolbarController | null): void {
		this.strandToolbarController = controller;
	}

	registerHelixToolbarController(controller: HelixToolbarController | null): void {
		this.helixToolbarController = controller;
	}

	registerView3DToolbarController(controller: View3DToolbarController | null): void {
		this.view3DToolbarController = controller;
		if (controller) {
			controller.onAddPlane = () => this.addPlaneBasedOnSelected();
			controller.onRemovePlane = () => this.removePlaneIfEmpty();
		}
	}

	#resetViewerChrome(): void {
		this.show3D = false;
		this.activeViewer = 'STRAND';
	}

	#resetEphemeralEditorState(): void {
		// An open plane picker belongs to the old document (its draft Part, its history), so it is
		// dropped without touching either.
		if (this.planeSelectionMode) this.#finishRegionCreation(true);
		this.#clearStaleSelectionsAfterReplay();
		this.activePartId = null;
		this.editedOccurrenceId = null;
		this.movingOccurrenceId = null;
		this.#resetViewerChrome();
	}

	// Undo/redo replay can leave selections pointing at deleted entities; clear them
	// without disturbing viewer chrome (show3D / activeViewer), which must survive history navigation.
	#clearStaleSelectionsAfterReplay(): void {
		this.strandViewContext.selected.clear();
		this.strandViewContext.duplicateState = null;
		if (this.editorMode === 'DUPLICATE') this.editorMode = 'SELECT';
		this.clearSelectedFreeformVhs();
		this.clearSelectedLatticeVhs();
	}

	setSelectedFreeformVhs(indices: Iterable<number>): void {
		this.selectedFreeformVhIndices.clear();
		for (const index of indices) this.selectedFreeformVhIndices.add(index);
	}

	addSelectedFreeformVhs(indices: Iterable<number>): void {
		for (const index of indices) this.selectedFreeformVhIndices.add(index);
	}

	toggleSelectedFreeformVh(index: number): void {
		if (this.selectedFreeformVhIndices.has(index)) {
			this.selectedFreeformVhIndices.delete(index);
		} else {
			this.selectedFreeformVhIndices.add(index);
		}
	}

	clearSelectedFreeformVhs(): void {
		this.selectedFreeformVhIndices.clear();
	}

	setSelectedLatticeVhs(indices: Iterable<number>): void {
		this.selectedLatticeVhIndices.clear();
		for (const index of indices) this.selectedLatticeVhIndices.add(index);
	}

	addSelectedLatticeVhs(indices: Iterable<number>): void {
		for (const index of indices) this.selectedLatticeVhIndices.add(index);
	}

	toggleSelectedLatticeVh(index: number): void {
		if (this.selectedLatticeVhIndices.has(index)) {
			this.selectedLatticeVhIndices.delete(index);
		} else {
			this.selectedLatticeVhIndices.add(index);
		}
	}

	clearSelectedLatticeVhs(): void {
		this.selectedLatticeVhIndices.clear();
	}

	enterPlaneSelectionMode(kind: RegionKind): void {
		if (this.currentDoc.parts.length === 0) {
			const part = addPartCmd(this.historyStack, this.currentDoc, kind);
			this.#draftPart = this.#draftOf(part);
			this.isAddingRegionToExistingPart = false;
		} else {
			this.isAddingRegionToExistingPart = true;
			this.#regionTargetPartId = this.activePart?.id ?? null;
		}
		this.#openPlaneSelection(kind);
	}

	/**
	 * Adds a Part whose first region is `kind`, makes it the active Part and opens the plane picker
	 * for it. Cancelling the picker removes the Part again and goes back to the previous Part.
	 */
	startNewPart(kind: RegionKind): void {
		const previous = this.activePart?.id ?? null;
		const part = addPartCmd(this.historyStack, this.currentDoc, kind);
		this.#draftPart = this.#draftOf(part);
		this.setActivePart(part.id);
		this.#partBeforeNewPart = previous;
		this.isAddingRegionToExistingPart = false;
		this.#openPlaneSelection(kind);
	}

	#openPlaneSelection(kind: RegionKind): void {
		this.pendingRegionKind = kind;
		this.pendingBasePlane = 'XY';
		this.meshDraft = null;
		this.planeSelectionMode = true;
		this.show3D = true;
		this.setActiveViewer('VIEW3D');
	}

	/** Dropping a mesh on the empty editor opens the new-region panel with it filled in. */
	async startWireframeRegionFromFile(file: File): Promise<void> {
		const draft = await this._readMeshDraft(file);
		if (!draft) return;
		this.enterPlaneSelectionMode('WIREFRAME');
		this.meshDraft = draft;
	}

	async loadMeshDraft(file: File): Promise<void> {
		const draft = await this._readMeshDraft(file);
		if (draft) this.meshDraft = draft;
	}

	private async _readMeshDraft(file: File): Promise<MeshDraft | null> {
		try {
			return { mesh: await readPlyMeshFile(file), fileName: file.name, scale: 1 };
		} catch (err) {
			notify.error('Could not read this mesh', {
				description: err instanceof Error ? err.message : String(err),
			});
			return null;
		}
	}

	setMeshDraftScale(scale: number): void {
		if (!this.meshDraft || !Number.isFinite(scale) || scale <= 0) return;
		// JSON saves a non-finite coordinate as null, which would silently damage the mesh.
		if (!hasFiniteVertices(scaleReferenceMesh(this.meshDraft.mesh, scale))) {
			notify.error('This scale is too large', {
				description: 'It makes some mesh coordinates too large to store.',
			});
			return;
		}
		this.meshDraft = { ...this.meshDraft, scale };
	}

	clearMeshDraft(): void {
		this.meshDraft = null;
	}

	toggleReferenceMeshHidden(regionId: string): void {
		if (!this.hiddenReferenceMeshRegionIds.delete(regionId)) {
			this.hiddenReferenceMeshRegionIds.add(regionId);
		}
	}

	toggleRegionHiddenIn3D(regionId: string): void {
		if (!this.hidden3DRegionIds.delete(regionId)) {
			this.hidden3DRegionIds.add(regionId);
		}
	}

	#draftOf(part: Part): DraftPart {
		const { origin, u, v, normal } = part.getDefaultPlane();
		return {
			partId: part.id,
			entry: this.historyStack.lastUndoEntry,
			initialPlane: { origin: { ...origin }, u: { ...u }, v: { ...v }, normal: { ...normal } },
		};
	}

	/** The draft Part of the open plane picker, while it is still in the design. */
	#draftPartInDoc(): Part | null {
		const draft = this.#draftPart;
		return draft ? (this.currentDoc.parts.find((p) => p.id === draft.partId) ?? null) : null;
	}

	selectPendingBasePlane(plane: 'XY' | 'XZ' | 'YZ'): void {
		this.pendingBasePlane = plane;
		if (this.isAddingRegionToExistingPart) return;
		// A live preview outside history: confirm records it, cancel removes the Part.
		const part = this.#draftPartInDoc();
		if (!part) return;
		part.setPlaneTransform(part.getDefaultPlane().id, BASIS_PLANE_TRANSFORMS[plane]);
	}

	cancelRegionCreation(): void {
		this.planeSelectionMode = false;
		this.pendingRegionKind = null;
		this.meshDraft = null;
		const draft = this.#draftPart;
		const draftPart = this.#draftPartInDoc();
		this.#draftPart = null;
		if (!this.isAddingRegionToExistingPart && draft) {
			if (draftPart) {
				// Nothing committed since: undo the add itself. Otherwise remove the Part as its own
				// step, so the edits made meanwhile stay.
				if (draft.entry && this.historyStack.lastUndoEntry === draft.entry) {
					this.historyStack.undoOnce();
				} else {
					deletePartCmd(this.historyStack, this.currentDoc, draft.partId);
				}
			}
			if (this.#partBeforeNewPart) this.setActivePart(this.#partBeforeNewPart);
		}
		this.#partBeforeNewPart = null;
		this.#regionTargetPartId = null;
		this.isAddingRegionToExistingPart = false;
	}

	loadCadnanoAsRegion(
		cadnano: CadnanoJSON,
		basePlane: 'XY' | 'XZ' | 'YZ',
		lattice?: CadnanoLattice
	): void {
		const transform = BASIS_PLANE_TRANSFORMS[basePlane];
		let loaded: { part: Part; regionId: string } | null = null;
		const existing = this.activePart;
		if (!existing) {
			// A new Part changes the Part list, so this one needs the whole-document snapshot.
			this.historyStack.snapshotTx('Load Cadnano as region', () => {
				const part = cadnano.toPart({ lattice });
				this.currentDoc.addPart(part);
				part.setPlaneTransform(part.getDefaultPlane().id, transform);
				this.setActiveRegion(part.getDefaultRegion().id);
				loaded = { part, regionId: part.getDefaultRegion().id };
			});
		} else {
			this.historyStack.partSnapshotTx('Load Cadnano as region', existing, () => {
				const part = existing;
				const plane = new Plane(
					part.nextPlaneName(),
					undefined,
					{ ...transform.origin },
					{ ...transform.u },
					{ ...transform.v },
					{ ...transform.normal }
				);
				const region = cadnano.toRegionInPart(part, plane, { lattice });
				this.setActiveRegion(region.id);
				loaded = { part, regionId: region.id };
			});
		}
		if (loaded) {
			const { part, regionId } = loaded;
			// eslint-disable-next-line svelte/prefer-svelte-reactivity -- one-off scope, not state
			notifyDesignIssues(this.currentDoc.id, checkPartIntegrity(part, new Set([regionId])));
		}
		for (const w of cadnano.warnings) {
			notify.warning('Cadnano import warning', { description: w });
		}
	}

	confirmRegionCreation(): void {
		if (!this.isAddingRegionToExistingPart) {
			this.#confirmDraftPart();
			return;
		}
		const part = this.activePart;
		if (!part || part.id !== this.#regionTargetPartId) {
			this.cancelRegionCreation();
			return;
		}
		const meshDraft = this.scaledMeshDraft;
		const geometry: ReferenceGeometry | undefined = meshDraft
			? { unit: 'nm', mesh: meshDraft }
			: undefined;

		if (this.isAddingRegionToExistingPart) {
			if (!this.pendingRegionKind) return;
			const transform = BASIS_PLANE_TRANSFORMS[this.pendingBasePlane];
			const plane = new Plane(
				part.nextPlaneName(),
				undefined,
				{ ...transform.origin },
				{ ...transform.u },
				{ ...transform.v },
				{ ...transform.normal }
			);
			const kind = this.pendingRegionKind;
			const name = part.nextRegionName(kind);
			const region =
				kind === 'SQUARE'
					? new SquareRegion(name, plane.id)
					: kind === 'FREEFORM'
						? new FreeformRegion(name, plane.id)
						: kind === 'WIREFRAME'
							? new WireframeRegion(name, plane.id)
							: new HoneycombRegion(name, plane.id);
			// Set before the region joins the part, so adding it stays one undo step.
			if (region instanceof WireframeRegion) region.referenceGeometry = geometry;
			addRegionAndPlaneCmd(this.historyStack, part, plane, region);
			this.setActiveRegion(region.id);
		}
		this.#finishRegionCreation(!!geometry);
	}

	/**
	 * Confirms the picker's new Part: its chosen plane (and reference mesh) become part of the
	 * history. When nothing was committed since the Part was added, the add is redone with them as
	 * one undo step; otherwise they are recorded as their own steps on that Part.
	 */
	#confirmDraftPart(): void {
		const draft = this.#draftPart;
		const draftPart = this.#draftPartInDoc();
		const kind = this.pendingRegionKind;
		const meshDraft = this.scaledMeshDraft;
		const geometry: ReferenceGeometry | undefined = meshDraft
			? { unit: 'nm', mesh: meshDraft }
			: undefined;
		const chosen = BASIS_PLANE_TRANSFORMS[this.pendingBasePlane];
		this.planeSelectionMode = false;
		if (!draft || !draftPart || !kind) {
			// The new Part was undone while the picker was open; there is nothing to confirm.
			this.#finishRegionCreation(false);
			return;
		}
		let part: Part;
		if (draft.entry && this.historyStack.lastUndoEntry === draft.entry) {
			this.historyStack.undoOnce();
			part = this.historyStack.snapshotTx('Add Part', () => {
				const added = this.currentDoc.addNewPart(kind);
				added.setPlaneTransform(added.getDefaultPlane().id, chosen);
				const region = added.getDefaultRegion();
				if (geometry && region instanceof WireframeRegion) region.referenceGeometry = geometry;
				return added;
			});
		} else {
			part = draftPart;
			const planeId = part.getDefaultPlane().id;
			transformPlaneCmd(
				this.historyStack,
				part,
				planeId,
				draft.initialPlane,
				chosen,
				'Set base plane'
			);
			if (geometry) {
				setRegionReferenceGeometryCmd(
					this.historyStack,
					part,
					part.getDefaultRegion().id,
					geometry
				);
			}
		}
		this.setActivePart(part.id);
		this.setActiveRegion(part.getDefaultRegion().id);
		this.#finishRegionCreation(!!geometry);
	}

	#finishRegionCreation(keep3D: boolean): void {
		this.planeSelectionMode = false;
		this.pendingRegionKind = null;
		this.meshDraft = null;
		this.isAddingRegionToExistingPart = false;
		this.#partBeforeNewPart = null;
		this.#regionTargetPartId = null;
		this.#draftPart = null;
		// A reference mesh is drawn only in 3D, so leaving 3D here would hide what was just added.
		if (!keep3D) {
			this.show3D = false;
			this.setActiveViewer('HELIX');
		}
	}

	addPlaneBasedOnSelected(): void {
		const part = this.activePart;
		if (!part) return;
		const ctrl = this.view3DToolbarController;
		const srcId = ctrl?.selectedPlaneId;
		const src = (srcId ? part.getPlaneById(srcId) : null) ?? part.getDefaultPlane();
		const newPlane = new Plane(
			part.nextPlaneName(),
			undefined,
			{ ...src.origin },
			{ ...src.u },
			{ ...src.v },
			{ ...src.normal }
		);
		addPlaneCmd(this.historyStack, part, newPlane);
		if (ctrl) {
			ctrl.showPlanes = true;
			ctrl.selectedPlaneId = newPlane.id;
		}
	}

	addPlaneFromAxisPlane(axisPlane: 'xy' | 'xz' | 'yz'): void {
		const part = this.activePart;
		if (!part) return;
		const ctrl = this.view3DToolbarController;
		const key = axisPlane.toUpperCase() as 'XY' | 'XZ' | 'YZ';
		const transform = BASIS_PLANE_TRANSFORMS[key];
		const newPlane = new Plane(
			part.nextPlaneName(),
			undefined,
			{ ...transform.origin },
			{ ...transform.u },
			{ ...transform.v },
			{ ...transform.normal }
		);
		addPlaneCmd(this.historyStack, part, newPlane);
		if (ctrl) {
			ctrl.showPlanes = true;
			ctrl.selectedPlaneId = newPlane.id;
		}
	}

	removePlaneIfEmpty(): void {
		const part = this.activePart;
		if (!part) return;
		const ctrl = this.view3DToolbarController;
		const planeId = ctrl?.selectedPlaneId;
		if (!planeId) return;
		const plane = part.getPlaneById(planeId);
		if (!plane) return;
		if (part.regions.some((region) => region.planeId === planeId)) {
			notify.error('Cannot remove a plane that has regions attached to it.');
			return;
		}
		if (part.planes.length <= 1) {
			notify.error('Cannot remove the only plane in the part.');
			return;
		}
		removePlaneCmd(this.historyStack, part, plane);
		if (ctrl) ctrl.selectedPlaneId = null;
	}

	private getSerializableContext(): SerializableStrandViewContext {
		return {
			colorContext: this.strandViewContext.colorContext,
			sequenceContext: this.strandViewContext.sequenceContext,
			modificationContext: this.strandViewContext.modificationContext,
			hideContext: this.strandViewContext.hideContext,
			highlightContext: this.strandViewContext.highlightContext,
			oligoLengthLimits: this.strandViewContext.oligoLengthLimits,
			stickyEndMinLength: this.strandViewContext.stickyEndMinLength,
			stickyEndLinkMode: this.strandViewContext.stickyEndLinkMode,
			warningContext: this.strandViewContext.warningContext,
			designChecks: this.strandViewContext.designChecks,
			selectionToggles: this.strandViewContext.selectionToggles,
			collapsedRegionIds: this.strandViewContext.collapsedRegionIds,
			csCursorIdx: this.strandViewContext.csCursorIdx,
			activeCsRegionId: this.strandViewContext.activeCsRegionId,
			activePartId: this.activePartId,
		};
	}

	private applySerializedContext(data: SerializableStrandViewContext): void {
		// First: switching Part clears Part-scoped state, which the lines below then restore.
		if (data.activePartId) this.setActivePart(data.activePartId);
		this.strandViewContext.colorContext = data.colorContext;
		this.strandViewContext.sequenceContext = data.sequenceContext;
		if (data.modificationContext) {
			this.strandViewContext.modificationContext = {
				currentModification: data.modificationContext.currentModification,
				builtinModifications: [...BUILTIN_MODIFICATIONS],
			};
		}
		// Rebuilt key by key: saved contexts may hold the removed `connections` option, and the Hide menu lists every key.
		this.strandViewContext.hideContext = {
			crossovers: data.hideContext.crossovers,
			unconstrained_crossovers: data.hideContext.unconstrained_crossovers ?? false,
			sequence: data.hideContext.sequence,
		};
		// Rebuilt key by key (the Highlight menu lists every key): older saves lack newer keys and
		// name the length highlights after their old fixed limits.
		const savedHighlight = data.highlightContext ?? {};
		const currentHighlight = this.strandViewContext.highlightContext;
		this.strandViewContext.highlightContext = {
			scaffold: savedHighlight.scaffold ?? currentHighlight.scaffold,
			circular_strand: savedHighlight.circular_strand ?? currentHighlight.circular_strand,
			modification_site: savedHighlight.modification_site ?? currentHighlight.modification_site,
			longer_than:
				savedHighlight.longer_than ?? savedHighlight.longer_than_90 ?? currentHighlight.longer_than,
			shorter_than:
				savedHighlight.shorter_than ??
				savedHighlight.shorter_than_15 ??
				currentHighlight.shorter_than,
			sticky_end_matches: savedHighlight.sticky_end_matches ?? currentHighlight.sticky_end_matches,
		};
		this.strandViewContext.oligoLengthLimits = normalizeOligoLengthLimits(data.oligoLengthLimits);
		this.strandViewContext.stickyEndMinLength = Math.max(
			MIN_STICKY_LENGTH,
			data.stickyEndMinLength ?? DEFAULT_STICKY_LENGTH
		);
		this.strandViewContext.stickyEndLinkMode =
			data.stickyEndLinkMode === 'nearest' ? 'nearest' : 'all';
		this.strandViewContext.warningContext = data.warningContext ?? { mismatch: true };
		this.strandViewContext.designChecks = { ...DEFAULT_DESIGN_CHECKS, ...data.designChecks };
		this.strandViewContext.selectionToggles = data.selectionToggles;
		this.strandViewContext.collapsedRegionIds = data.collapsedRegionIds ?? [];
		this.strandViewContext.csCursorIdx = data.csCursorIdx;
		this.strandViewContext.activeCsRegionId = data.activeCsRegionId ?? null;
	}

	#contextSaveTimer: ReturnType<typeof setTimeout> | null = null;
	#contextLoading = false;

	/** Changes whenever a persisted view setting does; the editor watches it to save them. */
	get serializableContextSignature(): string {
		return JSON.stringify(this.getSerializableContext());
	}

	/**
	 * Saves the view settings shortly after they change. They aren't design edits, so the design's
	 * own saves (which also write them) never run for a filter toggle alone.
	 */
	scheduleContextSave(): void {
		if (this.#contextSaveTimer) clearTimeout(this.#contextSaveTimer);
		this.#contextSaveTimer = setTimeout(() => {
			this.#contextSaveTimer = null;
			// Mid-load the settings are defaults about to be replaced; saving them would overwrite
			// the stored ones.
			if (this.session.isLoading || this.#contextLoading) return;
			if (!this.isTabOwner || !this.session.hasSavableName) return;
			void this.saveContextToLocalStorage();
		}, CONTEXT_SAVE_DELAY_MS);
	}

	async saveContextToLocalStorage(): Promise<boolean> {
		try {
			return await this.storageManager.saveContext(
				this.currentDoc.id,
				this.getSerializableContext()
			);
		} catch (e) {
			console.error('[EditorViewContext] Failed to save context:', e);
			return false;
		}
	}

	async loadContextFromLocalStorage(): Promise<boolean> {
		this.#contextLoading = true;
		try {
			const data = await this.storageManager.loadContext(this.currentDoc.id);
			if (!data) return false;
			this.applySerializedContext(data as SerializableStrandViewContext);
			return true;
		} catch (e) {
			console.error('[EditorViewContext] Failed to load context:', e);
			return false;
		} finally {
			this.#contextLoading = false;
		}
	}

	destroy(): void {
		if (this.#contextSaveTimer) clearTimeout(this.#contextSaveTimer);
		this.#stopDesignChecks?.();
		this.agentRuns.dispose();
		this.session.destroy();
		this.pluginCoordinator.pendingApply = null;
		this.pluginCoordinator.terminate();
	}
}

type PlaneVec3 = { x: number; y: number; z: number };
type PlaneTransformDef = { origin: PlaneVec3; u: PlaneVec3; v: PlaneVec3; normal: PlaneVec3 };

/** A Part the plane picker added, with the history entry that added it and its first plane. */
interface DraftPart {
	partId: string;
	entry: HistoryEntry | undefined;
	initialPlane: PlaneTransformDef;
}

// Every basis must be right-handed (u × v = normal; `isRightHandedBasis`): a mirrored plane
// reverses the helix twist in 3D and export relative to the 2D layout.
export const BASIS_PLANE_TRANSFORMS: Record<'XY' | 'XZ' | 'YZ', PlaneTransformDef> = {
	XY: {
		origin: { x: 0, y: 0, z: 0 },
		u: { x: 1, y: 0, z: 0 },
		v: { x: 0, y: 1, z: 0 },
		normal: { x: 0, y: 0, z: 1 },
	},
	XZ: {
		origin: { x: 0, y: 0, z: 0 },
		u: { x: 1, y: 0, z: 0 },
		v: { x: 0, y: 0, z: -1 },
		normal: { x: 0, y: 1, z: 0 },
	},
	YZ: {
		origin: { x: 0, y: 0, z: 0 },
		u: { x: 0, y: 1, z: 0 },
		v: { x: 0, y: 0, z: 1 },
		normal: { x: 1, y: 0, z: 0 },
	},
};

export const [getEditorViewContext, setEditorViewContext] = createContext<EditorViewContext>();
