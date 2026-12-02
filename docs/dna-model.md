---
covers:
  - src/lib/model/Part/**
  - src/lib/model/Assembly/**
  - src/lib/components/Editor/Assembly/**
  - src/lib/model/Oligo/**
  - src/lib/model/VirtualHelix/**
  - src/lib/model/document.svelte.ts
  - src/lib/model/documentFormat.ts
  - static/schemas/foldnano-v*.schema.json
  - src/lib/model/modifications.ts
  - src/lib/model/io/designFileName.ts
---

# DNA Model

This document describes the current domain model in `src/lib/model/`. The core
change since the older single-lattice design is that every `Part` now owns
first-class `Plane` and `DesignRegion` objects, while still remaining the sole
owner of DNA topology and mutations.

---

## Overview

```text
FoldnanoDocument
├── Assembly
│   └── Occurrence[]   (partId + transform: where each Part is placed, possibly several times)
└── Part[]             (definitions)
    ├── Plane[]
    ├── DesignRegion[]
    ├── VirtualHelix[]
    │   └── StrandSet[2]
    │       └── segmentIds: SvelteSet<string>
    ├── Oligo (SvelteSet)
    │   └── OligoSegment (SvelteSet)
    │       ├── FivePrimeEnd
    │       ├── ThreePrimeEnd
    │       └── Slot[]
    ├── segmentsLookup: Map<string, OligoSegment>
    └── SpatialIndexService
```

Rules that still define the model:

- `Part` is the only mutation owner.
- Oligos and segments are part-global, not region-owned.
- Cross-region topology is legal because regions describe placement, not DNA
  ownership.
- `StrandSet` stores segment IDs, not segment references.

---

## FoldnanoDocument

**File:** `src/lib/model/document.svelte.ts`

`FoldnanoDocument` is the serialization root.

Key fields:

- `id`
- `name`
- `parts: Part[]`: Part definitions
- `assembly: Assembly`: where they are placed (§ Assembly)

Saved JSON (`DocSnapshot`) also carries a format header: `format: 'foldnano'`,
`formatVersion`, and `savedWith: { app, commit }`. See "Serialization And Migration".

Key methods:

- `toJSON()`
- `snapshot()`: detached deep copy of `toJSON()` (a JSON round-trip). Use it, not
  `$state.snapshot(doc)`, whenever correctness depends on a real copy (history
  before/after states, rollback, autosave). `$state.snapshot` is only a copy in the
  client compile. In Svelte's server compile, which Vitest uses for `.svelte.ts`
  files, `const x = $state.snapshot(y)` becomes `const x = y`, so the "copy" is the
  live document and changes along with it. That made `snapshotTx()` record nothing
  in tests and `tx()` rollback restore the already-edited document. `snapshot()`
  copies in every compile mode, and since `toJSON()` is the save format, the JSON
  round-trip loses nothing. See `commands-and-history.md` and
  `reactivity-patterns.md`.
- `fromJSON()`
- `restore(snapshot)`
- `addNewPart('HONEYCOMB' | 'SQUARE' | 'FREEFORM')`

The model supports multiple parts. The editor works on one of them at a time:
`EditorViewContext.activePart`, picked by `activePartId` and falling back to the
first Part while that is unset or stale. Views, tools, toolbar actions, design
checks and plugin runs all read `activePart`; `setActivePart(id)` switches it and
drops everything scoped to the old Part (selections, active region, cross-section
region, recent fill, pending plugin result). `activePartId` is saved with the
editor context and reset when another document is adopted. An eslint rule bans
`.parts[0]` under `components/Editor`, `plugin` and `canvasEditor`, so new editor
code can't quietly assume the first Part. Standalone pages (`routes/oligos/*`,
landing hero) still read `parts[0]`.

`FoldnanoDocument.isAssembly` reads a design as an assembly file when every Part is linked
(`Part.source`); nothing is stored, the format is that of any design. It drives the toolbar's
**Assembly** badge, the teal status bar (`StatusBar.svelte`) and the Assembly panel's main button (**Link Part** in an assembly or an empty
design, **New assembly** elsewhere). Keep it the one rule for "assembly file": Parts that only
join others, if they come, would count there.

The Assembly side panel (`components/Editor/Assembly/AssemblyBrowser.svelte`,
built-in panel `'ASSEMBLY'`) lists the Parts with their instances and, for the
active Part, its regions; it is the UI for the assembly commands, including
linking or deleting a broken occurrence. **New Part in this design** (under the header's arrow) calls
`EditorViewContext.startNewPart(kind)`: `addPartCmd`, make it active, then the
usual plane picker for its first region. The picker keeps that draft Part's id and
the history entry that added it: the plane preview writes only to the draft, and
switching Parts while it is open cancels it. Confirm redoes the add with the chosen
plane as one step (or, if something was committed meanwhile, records the plane on
the draft as its own step); cancel undoes the add only if it is still the last
entry, else deletes the draft Part, and returns to the previous Part. **Add Region** on an
existing Part opens the same picker bound to that Part (`#regionTargetPartId`): confirming on
another Part cancels instead, and adopting another document drops the picker without touching
either document's history. With more than one Part, `PartBreadcrumb`
above the strand view shows `document › Part › region` and switches Parts. The
strand and tool panels are wrapped in `{#key activePart.id}` in `Editor.svelte`,
and the plane view (`HelixView`) inside `HelixViewer`, because they set up
Part-scoped state on mount. `HelixViewer` and the 3D view follow the `part` prop
instead, so the camera and 3D toolbar state survive a switch.

A Part with `source` set is a **linked Part**: a read-only cached copy of another
design's Part, inserted with **Link Part from…** and refreshed with **Update from
source**. History refuses edits to it; `EditorViewContext.canEditActivePart` is false
while one is active, so only Pan and Select stay enabled (`isModeEnabled`; Select
selects but doesn't drag), and `PartBreadcrumb` shows "Linked, read-only". A plugin
result aimed at it can be previewed, not applied. See `docs/linked-parts.md`.

Saved sticky-end pairs and ignored matches (`StickyRecords`) sit on the Part
(`Part.stickyRecords`, both sides in that Part) or on the assembly
(`Assembly.stickyRecords`, sides in two Parts), saved as the optional
`stickyPairs` / `ignoredMatches` fields of each. See `docs/sticky-ends.md` § Saved pairs.

`EditorViewContext.activeOccurrence` is the instance of the active Part that the
3D view edits in (`editedOccurrenceId`, else its first instance);
`editOccurrence(id)` switches Part and instance together, and switching Part
forgets the picked instance. `movingOccurrenceId` puts the 3D gizmo on any
instance (`startMovingOccurrence` / `stopMovingOccurrence`). See
`docs/editor-3d-view.md` § Assembly for how 3D draws them.

### Names

A design has one user-facing name: `FoldnanoDocument.name`. For a file-backed
document it _is_ the file name without its design extension (`syncNameWithPath`
re-derives it on load; renaming the document renames the file). Files therefore don't
store it: `stringifyDesignFile` leaves the top-level `name` out of every written file,
and only IndexedDB keeps it (`docs/storage-architecture.md` § The name stays out of files).
What identifies a design across copies is `FoldnanoDocument.id`, not the name; the UI shows it
as `shortDesignId(id)` (`#` plus the first 8 hex characters) through `DesignIdChip.svelte`. `Part.name`
names a Part within the document (it becomes visible once a document holds
several; `renamePartCmd`), and occurrence names default to `<part name> <n>`
(`Assembly.nextOccurrenceName`):

- imports that create a new single-Part document overwrite it with the document
  name (the `"name"` inside a cadnano file is often a stale file name such as
  `Hilbert_FinalHC.json`);
- `addNewPart` names parts `Part 1`, `Part 2`, …; `duplicatePartCmd` uses
  `<name> copy`, numbered when taken;
- renaming a design with one Part of its own renames that Part and its `<part name> <n>`
  occurrences too (`followDesignRenameCmd`, its own undo step), but only while the Part's name
  still follows the design: a default `Part N` or the old design name. A name the user chose and
  a linked Part's name are kept. Every rename of the open design goes through
  `EditorDocumentSession.#setCurrentDocName` so this holds for the toolbar, the name prompt and
  explorer renames alike.

Names typed by the user (toolbar, explorer rename, New File, the name prompt) pass
`validateDesignName`: letters of any script, digits, spaces, `-`, `_`, `.`, and
parentheses; no dot-only names, no ending that looks like part of a design
extension (`.fn`, `.cadnano`, `.cweb`; a full typed extension is dropped first
by `normalizeDesignName`), no leading or trailing space or dot, no Windows
device names, at most `DESIGN_NAME_MAX_LENGTH` characters, and not the reserved
`UNTITLED_DOCUMENT_NAME` (see `docs/autosave.md` § Reserved blank name). Names
and paths are compared ignoring case (`designNameKey`, `findPathClash`), because
a macOS or Windows clone can't hold two files that differ only by case. Names
from opened files are not validated; a taken one gets a ` (2)` suffix
(`uniqueDesignName`).

Every export is named from the document through `exportBaseName(doc.name,
suffix)` in `src/lib/model/io/designFileName.ts`, never from `Part.name`.
Exported cadnano JSON stores its own file name in `"name"`, as cadnano2 does.
Extensions are stripped with `splitDesignExtension` / `designNameFromPath`, which
only recognise known design extensions (`.cadnano.json`, `.cweb.json`,
`.fn.json`, `.json`), so dots inside a name (`origami.v2.fn.json`) survive.
Multi-part export would add the part name as a suffix, as the cadnano export
already does for regions.

---

## Part

**File:** `src/lib/model/Part/Part.svelte.ts`

`Part` owns:

- all `VirtualHelix` instances
- all `Oligo` instances
- all segment lookup / spatial indexing state
- all persisted `Plane` objects
- all persisted `DesignRegion` objects

It does **not** assume one geometry model anymore. Instead, it delegates
placement and lattice behavior through regions.

### Core fields

| Field                                   | Purpose                                       |
| --------------------------------------- | --------------------------------------------- |
| `planes`                                | persisted base planes in lab coordinates      |
| `regions`                               | placement/editing rules for subsets of VHs    |
| `_virtualHelices`                       | all VHs in the part                           |
| `oligos`                                | all oligos in the part                        |
| `repeatGroups`                          | repeat groups (mirror copies); see below      |
| `segmentsLookup`                        | authoritative `segmentId -> OligoSegment` map |
| `_spatialIndex`                         | O(1) VH/strand/bp lookup cache                |
| `_vhById`, `_vhByIndex`, `_vhByListRow` | lookup maps maintained by `syncListRows()`    |

### Capability flags

UI and exporters use capability flags instead of `instanceof` checks. The flags live on `DesignRegion` (see below), not on `Part` — a mixed part with both lattice and freeform regions has no honest part-level answer, so callers gate on the _active_ region (`editorViewContext.activeRegion`):

| Getter                          | Meaning                                                                                           |
| ------------------------------- | ------------------------------------------------------------------------------------------------- |
| `supportsLatticeGrid`           | show lattice plane editor                                                                         |
| `supportsConstrainedXoverSites` | show constrained xover overlays                                                                   |
| `supportsLatticeAutoStaple`     | allow auto-staple                                                                                 |
| `supportsFreeformPlacement`     | helices placed by `localFrame`: show the freeform plane editor and tools                          |
| `supportsPlaneAxisEditing`      | plane-view axis edits (rotate handle, direction field), which set the axis `z` to 0               |
| `supportsPlaneViewEditing`      | plane view may add / move / rotate / roll / delete helices and drag ends; else draw + select only |
| `supportsReferenceGeometry`     | can carry a reference mesh: the 3D toolbar shows the Mesh button; `referenceMesh` reads the mesh  |

`DesignRegion` and `FreeformRegion` return `false` for the three lattice flags; `LatticedDesignRegion` (and its `HoneycombRegion` / `SquareRegion` subclasses) return `true`. `FreeformRegion` returns `true` for the last two; `WireframeRegion` keeps `supportsFreeformPlacement` and turns off `supportsPlaneAxisEditing`, since its helices usually point out of the plane, and `supportsPlaneViewEditing`, so its plane view is drawn batched and only selects (edits go through the Select panel). `supportsPlaneViewEditing` is `true` on every other region. Check these flags, not `kind === 'FREEFORM'`, which misses the subclass. Cadnano import/export is gated the same way, by checking whether the active region is a lattice region (e.g. `Toolbar.svelte`'s `activeLatticeRegion`), not by a dedicated capability getter.

### Geometry entry point

External geometry consumers should call:

```ts
part.getVirtualHelixFrame(vh): VirtualHelixFrame
```

This delegates to `part.getRegionForVh(vh).getVirtualHelixFrame(vh)`.

That indirection is now the canonical way to obtain lab-frame helix placement
for:

- `View3D`
- rigid-body simulation setup
- oxDNA export
- freeform and lattice viewers

### Region-aware row order

`vh.listRow` is still present, but it is no longer "array position equals row".
`Part.syncListRows()` flattens region-local `vhOrder` into one display order:

1. walk `part.regions` in order
2. walk each region's `vhOrder`
3. assign `vh.regionId`
4. **assign** `vh.listRow` (this is a write, not a getter — `listRow` is plain `$state`)
5. rebuild lookup maps (`_vhById`, `_vhByIndex`, `_vhByListRow`)

`listRow` is therefore a _display_ coordinate, not stable model identity. VH identity comes from `vh.id` (uuid) or `vh.index` (cadnano-style integer). Never write `vh.listRow` directly; reorder a region's `vhOrder` (via `reorderVirtualHelixCmd`) or the regions themselves (`Part.moveRegion` via `moveRegionCmd`) and let `syncListRows()` rebuild.

### Current compatibility getters

`Part.step`, `Part.subStepSize`, and `Part.maxBase` read the default region,
which is simply `part.regions[0]`, so their value changes when regions are
reordered. Use them only for single-region parts (cadnano import, tutorials) or
as a fallback; anything per region reads that region. Region length changes go
through `DesignRegion.increaseVhsLengthBy` on the region itself (there is no
part-level variant).

---

## Plane

**File:** `src/lib/model/Part/Plane.svelte.ts`

A `Plane` is a persisted coordinate frame:

```ts
{
	(id, name, origin, u, v, normal);
}
```

Key methods:

- `transformPoint(local)`
- `transformVector(local)`
- `transformFrame(localFrame)`
- `toJSON()`
- `fromJSON()`

Planes are edited from the 3D view. While dragging, the scene updates through
`part.setPlaneTransform(...)`; on commit, history records a `PlaneTransform`.

### Plane creation

Planes are always named with the pattern `Plane N`, where `N` is one greater
than the highest trailing integer found among existing plane names
(`Part.nextPlaneName()`). The pattern survives plane deletion: removing
`Plane 2` from `[Plane 1, Plane 2, Plane 3]` and adding a new one yields
`Plane 4`, not a duplicate `Plane 2`. The first plane created during part
initialization (`_createDefaultPlane()`) follows this same pattern — it is
named `Plane 1` rather than carrying a basis-axis label like `XY Plane`.

Plane creation goes through one of:

| Entry point                                     | When                                                                                                                                                                                               |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Part._createDefaultPlane()`                    | called from `Part.initializeDefaultPlaneAndRegion()` to bootstrap the first plane of a new part                                                                                                    |
| `EditorViewContext.confirmRegionCreation()`     | user adds a new region to an existing part; creates a plane oriented to a chosen basis axis (`XY` / `XZ` / `YZ` via `BASIS_PLANE_TRANSFORMS`) and pairs it with a region in `addRegionAndPlaneCmd` |
| `EditorViewContext.addPlaneBasedOnSelected()`   | user duplicates the currently selected plane's transform                                                                                                                                           |
| `EditorViewContext.addPlaneFromAxisPlane(axis)` | user adds a plane oriented to a basis axis without a region                                                                                                                                        |
| `EditorViewContext.loadCadnanoAsRegion(...)`    | cadnano import into a new region of an existing part                                                                                                                                               |

Plane geometry (origin / u / v / normal) is independent of the name: a plane
called `Plane 1` may carry any orientation. `BASIS_PLANE_TRANSFORMS` only
supplies the _initial_ transform for axis-aligned creations and does not affect
naming.

Every plane basis must be right-handed (`u × v = normal`, `isRightHandedBasis`). Helix twist
is computed in lab space (`backbonePoint`, the NT model), so a mirrored plane reverses it
relative to the 2D layout and crossover sites stop facing each other in 3D and export. Rotating
a plane in 3D rebuilds `normal = u × v`, translating keeps the basis; the Side (YZ) base plane
is `u = +Y, v = +Z, normal = +X` (its 2D view shows Z downward, as Top shows Y).

---

## DesignRegion

**File:** `src/lib/model/Part/DesignRegion.ts`

A `DesignRegion` describes how a subset of VHs should be interpreted and drawn.

Common fields:

- `id`
- `name`
- `kind: 'HONEYCOMB' | 'SQUARE' | 'FREEFORM'`
- `planeId`
- `vhOrder: string[]`
- `step`
- `subStepSize`
- `maxBase`

Common responsibilities:

- map region-local placement to lab-frame VH frames
- define adjacency and constrained crossover rules when applicable
- define region-local row order
- define default VH length / step for that region

Concrete types:

- `HoneycombRegion`
- `SquareRegion`
- `FreeformRegion`

### LatticedDesignRegion

`LatticedDesignRegion` adds:

- lattice coordinate helpers
- adjacency calculation
- `potentialXoverSites(vhIdx)`
- `addVhAtCoords(part, col, row)`
- region-local lattice frame generation via `getHelixXY(...)`
- `autoStaple()`

#### Auto-staple vs cadnano2

`autoStaple()` follows cadnano2's `Part.autoStaple` outline (lay staple strands over contiguous
scaffold, then crossover at potential staple crossover sites) but is not a port; the same scaffold
can yield different staples. The user guide (`src/content/guide/04-creating-a-design.md` §
Auto-Staple) states only this general claim — keep it in sync if the rules change.

|                  | cadnano2                                                                                                     | Foldnano                                                                              |
| ---------------- | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------- |
| Existing staples | Removes every staple oligo first                                                                             | Kept; only VHs whose staple strand set is empty get filled                            |
| Site filter      | Staple must span `[idx-1, idx+2]`; no scaffold xover at `idx-4` / `idx+5`; edge-xover checks at `idx±1`/`±2` | Both sides occupied, and ≥ 6 bp from every scaffold segment end and VH end            |
| Building staples | Deletes temp strands, recreates them split at chosen sites, then joins with `createXover`                    | `breakOligoAt` on existing oligos, then `createCrossover`; skips already-joined sites |

### FreeformRegion

`FreeformRegion` does not derive position from lattice coordinates. It expects
its VHs to carry explicit `localFrame` data.

`localFrame` is `{ origin, axis, radial0 }` in plane-local nm. `radial0` is the
phase-0 direction, so it also stores the helix's **roll** about its own axis;
there is no separate roll field. Roll is derived, not stored:

- `referenceRadial0(axis)` is roll 0: the plane normal (+Z) projected
  perpendicular to the axis, or +X for a helix standing within about 25° of ±Z (`PERPENDICULAR_AXIS_DOT`, the same threshold the plane view uses to draw it as a circle; the lattice
  convention). Every creation path (`FreeformRegion.addVhAt`, the draw command,
  Python `add_vh_at`) uses it, so the same axis always starts at the same phase.
- `rollDegOf(frame)` / `withRoll(frame, deg)` read and set it, right-handed about
  the axis (the same sense as `backbonePoint`). The Python mirror is
  `foldnano/_frame.py`; keep both in step.
- `normalizeFrame` makes the axis unit and `radial0` perpendicular; plugin ops go
  through it, and the `freeform-frame` integrity rule flags files that don't.
- Changing the axis (rotate drag, direction field) must carry the roll over with
  `withRoll(newFrame, rollDegOf(oldFrame))`, never reset `radial0`.

### WireframeRegion

`WireframeRegion extends FreeformRegion`: helices are placed exactly as in a freeform region, and the
distinct `WIREFRAME` kind is what lets plugins and later tooling recognise the design. The main app does
not place helices from the geometry: how many helices an edge gets, their lengths and their roll belong to
the routing method. `vh.length === region.maxBase` holds here too, so edges of different lengths are helices
of one length whose strands cover only the bases each edge needs.

It adds an optional `referenceGeometry` (input shape, region-local, in nm), set through
`setRegionReferenceGeometryCmd`. It is reference only: helices are the source of truth and nothing syncs
between them. It is replaced whole and never mutated, so copies such as `splitRegionCmd`'s may share it.

Wireframe support is experimental and open to everyone: the start card (badged **Experimental**), **Add
Region** and `.ply` drop. During the developer preview the last two were gated on `pluginDevMode.enabled`;
that gate is gone. Routing comes only from plugins (the first is the community pyDAEDALUS plugin).

### DesignRegion creation

Region names follow the pattern `KIND Region N` (e.g. `HONEYCOMB Region 1`,
`FREEFORM Region 2`), assigned by `Part.nextRegionName(kind)`. Numbering is
per-kind and survives deletion the same way `nextPlaneName()` does — it scans
existing regions of that kind, takes the max trailing integer, and increments.

Region creation flows:

| Entry point                                                 | When                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Part._createDefaultRegion(kind, planeId, opts)`            | called from `Part.initializeDefaultPlaneAndRegion()` during part bootstrap. Constructs the concrete `HoneycombRegion` / `SquareRegion` / `FreeformRegion` for the kind and seeds `vhOrder` from the part's existing VHs.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `Part.initializeDefaultPlaneAndRegion(kind, opts)`          | one-shot bootstrap for a new part: creates the default plane, the default region, attaches any pre-existing VHs (`vh.regionId == null` → bound to the new region), and calls `syncListRows()`. No-op if the part already has any plane or region.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `EditorViewContext.confirmRegionCreation()`                 | user adds a region of `pendingRegionKind` on a basis-axis plane to an existing part. Creates a fresh `Plane` + region pair and applies them atomically through `addRegionAndPlaneCmd`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `duplicateRegionCmd(history, part, regionId)`               | Add Region menu → **Duplicate _region_**. `Part/duplicateRegion.ts` copies the region's plane (shifted along `u` past its helices), the region (inserted after the original), its VHs (fresh ids, indices shifted by an even offset) and every strand on them. Nothing in the copy links back to the original region: a repeat group lying wholly inside the region becomes a new group of the copy (fresh group/instance ids, same offsets), and copies of any other group's oligos are plain. A strand crossing to another region is copied up to the boundary: the cut crossovers become free ends, one oligo per remaining piece. One `snapshotTx`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `splitRegionAtBpCmd(history, part, regionId, cut)`          | **Split region** tool, pointer on a helix's strands. `Part/splitRegionAtBp.ts` splits a lattice region along the helix axis just before bp `cut`: every strand at or right of it moves to a new region (own plane, inserted after) on fresh copies of the region's VHs (same lattice coords, indices shifted by an even offset), renumbered by `-shift`. `analyzeBpSplit` gates it: no segment may run through the cut, and both sides must keep a strand. `shift` is the largest whole number of `step`s not past the first moved base, so twist phase and crossover-site tables (`bp mod step`) still hold and constrained crossovers stay constrained; the new plane sits `shift` rises further along the normal, so nothing moves in 3D. Oligo and segment ids are kept, so connections across the cut become cross-region connections. The original region is truncated to `ceil(cut / step) · step` (`DesignRegion.truncateVhsTo`). A repeat group with members on both sides is detached (mirror = source + offset on the _same_ VHs no longer holds); one wholly on a side is kept, moved mirrors re-tagged. Lattice regions only: a freeform helix's axis needn't follow the plane normal. One `partSnapshotTx`. |
| `EditorViewContext.loadCadnanoAsRegion(cadnano, basePlane)` | cadnano import: if the part exists, builds a new plane on the chosen basis axis and calls `cadnano.toRegionInPart(part, plane)`; otherwise creates the part from cadnano and orients its default plane to the chosen basis.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |

`DesignRegion` instances are created detached and must be wired into the part
via `region.attachToPart(part)` before being added to `part.regions`. The
`addRegionAndPlaneCmd` / `addPlaneCmd` commands handle this and ensure undo /
redo records both the plane and the region together when applicable.

A part is never expected to be without a region at runtime. Bootstrapping
goes through `initializeDefaultPlaneAndRegion()` (called from `Part.forType()`)
so that the first plane and the first region exist together before any UI sees
the part.

---

## VirtualHelix

**File:** `src/lib/model/VirtualHelix/VirtualHelix.svelte.ts`

```text
VirtualHelix
├── id
├── index
├── listRow
├── regionId?
├── latticeCoords?
├── localFrame?
├── length
├── inPart
└── strandSets: [StrandSet, StrandSet]
```

Important changes:

- `localFrame` replaced the older freeform-only `frame` naming.
- `regionId` is now first-class persisted state.
- `latticeCoords` are still used for lattice regions, but they are now
  interpreted as region-local placement data.

Key methods:

- `toJSON()`
- `fromJSON(json, part)`
- `createNewSegment(fivePrimeIdx, threePrimeIdx)`
- `removeSegment(segment)`

### Parity

Parity is still derived from `latticeCoords` for lattice VHs:

```ts
vh.isEvenParity;
vh.isOddParity;
vh.scaffoldStrandIndex;
```

Freeform VHs do not have lattice parity and will throw if parity helpers are
used without `latticeCoords`.

**Lattice coords are assumed non-negative.** Parity is `row % 2 === col % 2`, and
the Python plugin API (`MutableVirtualHelix.parity_is_even`) uses the same
expression. `%` differs for negatives (JS `-1 % 2 === -1`, Python `-1 % 2 == 1`),
so a negative coord would give the two runtimes different parity, and different
scaffold strands and crossover sites. Nothing in the model enforces this today
(`LatticedDesignRegion.addVhAtCoords` takes any integer). If negative coords ever
become possible, switch both sides to a sign-safe parity (e.g. `((row + col) % 2 + 2) % 2 === 0`).

---

## StrandSet

**File:** `src/lib/model/VirtualHelix/StrandSet.svelte.ts`

`StrandSet` stores only segment IDs:

```text
StrandSet
├── ownerVh
├── strandIndex: 0 | 1
└── segmentIds: SvelteSet<string>
```

Segments are resolved through `part.segmentsLookup`.

Paths that create oligos or segments take the caller's ids when given (`createOligo` opts, `breakOligoAt`'s `newOligoId` / `newSegmentId`, `removeSegmentFromOligo`'s `newOligoId`): `foldnano.edit` replay names everything it creates, so later ops in the same log can refer to it.

Any path that destroys a segment must also `part.unregisterSegment` it (e.g. `Oligo.removeEndSegment`, used by the adjacent-end merge `SegmentEnd.mergeTo`); a stale entry makes undo/redo throw when it re-registers the id.

Important helpers:

- `isIndexOccupied(index)`
- `isRangeOccupied(start, end)`
- `isRangeOccupiedBy(start, end)`
- `mergedIntervals`
- `getSegmentEndIndices()`

The merged-interval cache is still used to make occupancy checks cheap.

---

## Oligo And OligoSegment

**Files:** `src/lib/model/Oligo/*`

`Oligo` is still the routed DNA strand object. It owns a `SvelteSet` of
`OligoSegment`s and exposes convenience getters like `fivePrime`, `threePrime`,
and `allEnds`.

`OligoSegment` remains the atomic routed segment:

```text
OligoSegment
├── id
├── inPart
├── inVirtualHelix
├── fivePrime
├── threePrime
├── slots
└── inStrandIndex
```

Slots still hold:

- sequence text
- skip / insertion information
- per-base sequence assignment state

`OligoSegment.seqVersion` bumps on every slot write (a base change, a slot added or
removed, the slot array replaced). Views that only need to know "this segment's
sequence changed" read it instead of subscribing to every slot. It is not persisted.
A `Slot` bumps the `seqVersion` of the segment it was built with (`Slot.segment` is
fixed), so slots handed to another segment (e.g. by `breakSegmentAt`) must be rebuilt
for that segment. Otherwise the new segment never redraws its sequence.

Crossovers still connect `ThreePrimeEnd` to `FivePrimeEnd`.

**Every segment spans at least 2 bp.** A segment's strand is never stored:
`inStrandIndex` derives it from direction (5' < 3' → strand 0), so a 1-bp
segment (5' = 3') would read as strand 1 whichever strand it is on, and on
reload it would be registered on both. 1-nt strands aren't a valid design
element anyway. `VirtualHelix.createNewSegment` rejects them, and end moves are
gated by `keepsSegmentDirection` (in `SegmentEnd.canMoveTo` and the drag
preview's `canBatchMoveByDelta`), which rejects an end landing on its
segment's other end.

### Repeat groups and mirror oligos

`Oligo.repeatGroupId` marks the originals of a `Part.repeatGroups` entry;
`Oligo.mirrorOf` marks a **mirror**: a real oligo that is a derived copy of an
original shifted by a repeat instance's bp offset, rebuilt by `syncRepeatGroups`
at the end of every history transaction. Mirrors can't be edited directly
(`Part` guards break / connect / remove), and exports and oligo lists use
`Part.realOligos`. Full design: `docs/repeat-units.md`.

### Moving a segment: resize vs translate

`Part` owns two distinct ways to change a segment's endpoints, and they treat
slot content differently:

- `moveOligoTerminusTo(end, toIdx)` — moves **one** end (a resize/stretch).
  Slot content whose `bpIndex` falls outside the segment's new range is
  dropped; newly-covered positions start as blank `'N'` slots, then
  `updateSlotsAfterEndMove()` immediately calls `fillNsFromComplementary()`,
  which auto-fills each new `'N'` from the reverse-complement of whatever the
  complementary strand already has there. This is safe to do silently because
  it only ever fills a slot that had **no** prior content — there's no
  competing, previously-authored value to choose between.
- `translateOligoSegments(moves)` — moves a **batch** of whole segments (both
  ends of each, by the same delta — a body-drag slide). Every slot's
  `bpIndex` shifts by that delta instead, so sequence and skip/insert content
  moves with the strand rather than being clipped and reinitialized. Unlike
  the resize path, translate never calls `fillNsFromComplementary()` and never
  writes to the complementary strand's sequence (skip/insert state is still
  mirrored there, same as `addSkipOrInsertion` does — that invariant stays
  hard). The moved strand's own already-authored bases are preserved exactly
  as they were; if that now conflicts with the stationary complementary
  strand's already-authored bases, both sides are **left as-is** rather than
  either being silently overwritten — see Sequence mismatch detection below
  for why.

`translateOligoSegments` takes the _whole_ batch of moving segments at once,
not one segment at a time, because it needs to resolve each segment's
complementary-strand partner (same VH, other strand — for skip/insert
mirroring) and crossover partner (different VH, connected end) while every
position in the batch is still pristine. Segments that are each other's
partner and are translating by the same delta are treated as moving in
lockstep — their pairing (skip/insert alignment, or a shared crossover bp) is
preserved automatically with no mutation between them, since both sides shift
identically. A constrained (crossover-connected) end is only accepted here
when its partner is in the same batch, translating by the same delta;
otherwise the crossover invariant (both ends always share one bp) can't be
preserved without moving something outside the batch, so the whole translate
is rejected. See `docs/commands-and-history.md` § Batch Semantics for how
`moveOligoEndCmd` decides which path a given move takes, and its Boundaries
section for why this can't be called in a per-segment loop.

### Sequence mismatch detection

Sequence text is a soft, unvalidated property everywhere in this model — no
mutation path checks that two complementary bases are actually Watson-Crick
paired. A translate can leave a carried base mismatched against a
complementary strand that didn't move (see above), and by design the model
does not try to auto-resolve that: doing so would mean silently picking a
side (overwrite the strand that moved, or overwrite the one that didn't)
between two values a person deliberately assigned. There's no way to infer
which one is "wrong" from the model alone, so instead of guessing, the tool
surfaces the conflict and lets the person decide which strand to fix.

`OligoSegment.mismatchedBps(): number[]` is a read-only, advisory query (not a
validation gate — nothing throws or blocks on its result) that flags plain
single-base slots (`seq.length === 1`, excluding skip/insert and unassigned
`'N'`) whose complementary slot is also assigned and not Watson-Crick
complementary. It's consumed by the StrandView's mismatch-warning overlay
(`docs/editor-strand-viewer.md`) and by the post-translate warning toast in
`movingEndsOps.ts` — both are UI affordances for finding and fixing mismatches
manually, not model-level enforcement. `Part.countMismatchedBasePairs()` sums it
over strand-0 segments (each pair once); `PluginCoordinator.confirmApply` uses it
to warn when an applied plugin result added mismatches.

### One-strand sequence writes (plugins)

`Part.setOligoSequence(oligo, seq)` / `Part.setSegmentSequence(segment, seq)` write
bases 5'→3' over that oligo or segment **only** — unlike `Oligo.fillSequence` /
`OligoSegment.fillSequence`, they never write the complementary strand. They back the
`foldnano.edit` `fill_sequence` ops: a plugin owns both strands, and an
editor-style complement fill would make its result depend on write order. Length must
match `totalNucleotides` exactly (skips hold 0, insertions n) and letters are
`ACGTN`. A circular oligo has no free 5' end, so it starts at an explicit segment or at
`circularStartSegment` (`oligoKey.ts`: lowest 5' end by helix index, then bp), the same
start the OligoKey / oligo report use; the Python side always records the start it chose
(`startSegmentId`), since helix indices of helices added in a run are provisional there. As
everywhere, a changed base clears `isSequenceLocked` (the `Slot.seq` setter) — the
flag is a "set deliberately" reminder, not a lock, and nothing refuses a write to a
locked oligo.

Editor whole-oligo fills (`Oligo.fillSequence` / `fillRandomSequence`) start at the free
5' end and do nothing on a ring; `fillRandomSequence` throws `InvalidOperationError`
(`CIRCULAR_FILL_ERROR`) there rather than a plain `Error`, so a caller that reaches it gets a
refusal toast, not an Error Log entry. The Sequence tool refuses before calling either.

### Empty-only fill (random or one base)

`Part.fillEmptySequence(segments, gcContent, base?)` (`Part/fillEmptySequence.ts`) is
the safe "fill the gaps" path behind the Sequence tool's Random + "Fill only
the empty parts" and its Base tab (one fixed base). Unlike `fillSequence` it only ever writes `'N'` characters,
so no assigned base changes on either strand, and it never creates a mismatch,
**including at linked mirror copies**: the repeat-group sync copies a source's
new bases into every mirror at the end of the `tx`, so each copy must still
pair with whatever sits opposite it.

So the fill works on pairing components, not single bps: from each empty
target nucleotide it walks to the nucleotide opposite it and opposite each of
its copies (`bp + instance.bpOffset`), resolving a mirror to the source
nucleotide it copies, and repeats from there. The component is two-coloured
(base / complement): an assigned base anywhere fixes it (counted as `copied`),
otherwise the free choice is drawn from a GC-balanced pool, or is `base` on the
first target `'N'` reached (its partners take the complement, so two paired
targets cannot both get `base`). Disagreeing assigned
bases, or an odd cycle, leave the component `'N'` (`conflicts`) rather than
pick a side.

Writes go only to real strands: target nucleotides, plus the `'N'` directly
opposite a target. Never into a mirror, never through a mirror into its source,
and never into a scaffold strand that is not in `segments` (a staple fill must
not invent "scaffold" bases that are not the real scaffold). Insertion slots
pair antiparallel (`i` ↔ `len-1-i`); a one-sided insertion (lengths differ) is
filled unpaired. It walks `segments` directly, not the 5′→3′ chain, so
circular oligos fill too. The returned `cells` include the mirror copies'
positions so the strand-view highlight shows them.

### Oligo name

`Oligo.name` is an **optional, free-form label** for the user's convenience and for
downstream tools (the sequence CSV `Name` column, the oligo report, plugins). It is
`''` for most oligos. Nothing in the model reads it for identity or behavior, with one
exception: it is part of the repeat-group fingerprint, so a mirror copies its source's
name like it copies its color.

Names are **not unique** and are deliberately not checked: mirrors copy their source's
name, breaking an oligo copies the name onto every piece (`Part` split path), joining
keeps the 3'-side oligo's name, and plugins may set anything. Enforcing uniqueness
would make all of those ops fail or silently rename. Use `oligo.id` for identity and
OligoKey for cross-design matching; never key anything on the name.

Edits go through `renameOligoCmd` (trims surrounding whitespace; empty clears) or the
`set_oligo_name` plugin op.

### OligoID vs OligoKey

An `Oligo` has two identifiers with different stability guarantees:

|                                          | `oligo.id` (OligoID)                                                                                                           | OligoKey                          |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | --------------------------------- |
| **Format**                               | UUID v4 string                                                                                                                 | `oligo-<8 hex chars>`             |
| **Stable within a session**              | Yes                                                                                                                            | Yes, unless structure changes     |
| **Stable across re-import of same file** | Only for `.fn.json` (serialized and restored); regenerated when importing from formats that don't carry it (e.g. cadnano JSON) | Yes — derived from structure      |
| **Stable across edits**                  | Yes — survives end moves, recoloring                                                                                           | No — any endpoint move changes it |
| **Source**                               | `Oligo.svelte.ts`                                                                                                              | `src/lib/model/Oligo/oligoKey.ts` |

**OligoID** is the runtime identity token. All internal code — commands, hit system, undo/redo, plugin ops — uses OligoID. Use `part.getOligoById(id)` to look up an oligo. This is the right identifier for anything that must survive editing.

**OligoKey** is a content-addressed hash of the oligo's structural signature: the ordered list of `vhIdx[bpIdx]>vhIdx[bpIdx]` segment spans. It is stable across different imports of the same design file, which makes it useful for cross-import comparison (oligo report diff page). It changes whenever segment endpoints move, so it is unsuitable as a user-visible or persistent reference in the live editor.

The key is computed via `buildOligoSignature(oligo)` + `formatOligoKey(signature)` from `oligoKey.ts`. `oligoReport.ts` imports from there; no other runtime path should need it.

---

## Spatial Index

**Files:** `Part/SpatialIndexService.ts`, `Part/Part.svelte.ts`

The spatial index no longer keys on `(listRow, strandIdx, bpIdx)`. It now keys
on VH identity plus strand/bp:

```text
vhId -> Map(strand/bp packed key -> segment)
vhId -> Map(strand/bp packed key -> SegmentEnd[])
segmentId -> oligo
```

Important consequence:

- reordering visible strand rows or collapsing regions no longer invalidates the
  topology cache
- view layout and topology are now decoupled

`Part` exposes both:

- `getEntitiesAt(vhRow, strandIdx, bpIdx)` for row-based view code
- `getEntitiesAtVh(vhId, strandIdx, bpIdx)` for identity-based lookups

See `docs/spatial-index.md` for more detail.

---

## Part Is A Single Class

There is no `LatticedPart`/`HoneycombPart`/`SquarePart`/`FreeformPart` class hierarchy — `Part` (`Part.svelte.ts`) is the only concrete `Part` class. Lattice vs. freeform behavior lives entirely on the region (`DesignRegion` / `LatticedDesignRegion` / `HoneycombRegion` / `SquareRegion` / `FreeformRegion`, see above), so a single part can hold both kinds of region at once.

`Part.autoStaple()` iterates `part.regions` and calls `region.autoStaple()` on each `LatticedDesignRegion`; `Part.autoStapleRegion(regionId)` targets one region and throws if it isn't a lattice region. Freeform placement is expressed through `vh.localFrame`, not lattice coords.

---

## Serialization And Migration

### Document format version

**File:** `src/lib/model/documentFormat.ts`

The public contract for the file (field meanings, units, compatibility promise) is the doc-site
page `src/content/contributors/09-file-format.md`, backed by the JSON Schema
`static/schemas/foldnano-v<N>.schema.json`. `DocumentSchema.spec.ts` validates the fixtures and
a document exercising every optional field against it; the schema rejects unknown fields, so any
new `toJSON()` field fails the test until the schema, page and version move together. Don't
restate field lists here; this section covers the mechanics.

Every saved document starts with a header written by `FoldnanoDocument.toJSON()`:

- `format: 'foldnano'`: a fixed tag, so file-open can tell Foldnano JSON from other formats
- `formatVersion`: an integer, `CURRENT_FORMAT_VERSION`; the only field load logic reads
- `savedWith: { app, commit }`: provenance for bug reports and papers' supplementary data;
  never branch on it

`FoldnanoDocument.fromJSON()` accepts `unknown` and runs `migrateDocumentJson()` first, so
every load path (IndexedDB, GitHub open/pull, file import, undo restore) is checked. It:

1. treats a missing `formatVersion` as version 1 (files saved before versioning)
2. refuses a version newer than `CURRENT_FORMAT_VERSION` with a `DocumentFormatError`
   (`reason: 'too-new'`) whose message is safe to show the user as-is
3. refuses malformed input (wrong `format` tag, non-integer version, no `parts`) with
   `reason: 'malformed'`
4. runs `MIGRATIONS[n]` (version n → n + 1) in order up to the current version

`migrateDocumentJson()` also drops the optional `exported` stamp that downloads carry
(`src/lib/model/exportStamp.ts`; see `docs/storage-architecture.md` § Download stamps): it
describes one downloaded file, so it stays out of the model, IndexedDB and commits, and adding it
needed no version bump.

Paths that write raw JSON to IndexedDB before calling `fromJSON` (GitHub open in
`EditorDocumentSession.loadDocumentFromGitHub`, `GitHubStorageProvider.pullDocument`) call
`migrateDocumentJson()` themselves first, so a too-new file never overwrites the local copy.

Why an integer, not a timestamp or commit hash: the version must be ordered (to detect
"newer than this app"), key the migration registry, and change only when the format does.
A hash has no order; a save timestamp or build hash would change on every save or deploy and
add noise to users' git diffs.

**Bumping the version.** Bump when an older app would misread the JSON _or silently drop
part of it on re-save_, which includes adding new fields: the too-new refusal is what stops an
old tab from erasing data it doesn't know about. Then:

1. increment `CURRENT_FORMAT_VERSION`
2. add `MIGRATIONS[old]` (pure JSON → JSON; don't touch model classes)
3. save a fixture `test_files/fixtures/document_format/v<new>.fn.json`; keep the older
   fixtures, they are the proof old files still load (`DocumentFormat.spec.ts` enforces one
   fixture per version and one migration per step)
4. add `static/schemas/foldnano-v<new>.schema.json` (keep the old ones) and update the contract
   page, including its schema table

The `??` backfills inside `Part.fromJSON()` / `Oligo.fromJSON()` / `DesignRegion.fromJSON()`
predate versioning. Leave them in place for version 1; new format changes go in `MIGRATIONS`.

### Assembly

**Files:** `src/lib/model/Assembly/` (`Assembly`, `Occurrence`), commands in
`src/lib/commands/assembly.ts`.

A Part is a definition in its own coordinates. `FoldnanoDocument.assembly.occurrences`
places them: each `Occurrence` is `{ id, partId, name, transform, visible }`, where
`transform` (position in nm + quaternion `[x, y, z, w]`, the same shape as an overlay
placement) maps the Part's lab frame (`part.getVirtualHelixFrame`) into the assembly.
Several occurrences may share a Part (instancing: edit once, every copy changes).
The 3D view draws every visible occurrence (the active Part's other instances as
copies of its build, other Parts see-through). oxDNA/mrDNA export can write every
visible one (`buildAssemblyNtModel`, each Part relaxed where it has a result), and
the all-Parts oligo CSV counts every instance, hidden ones included, as a quantity.
See `docs/editor-3d-view.md`, `docs/oxdna-export.md` and
`docs/sequence-csv-export.md`.
`migrateDocumentJson` refuses a file whose occurrence list holds something that isn't
a well-formed occurrence (ids, name, visibility, finite transform, nonzero rotation);
`Occurrence.fromJSON` scales a rotation that isn't unit length (`normalizedTransform`), so a
placement can only move and turn a Part, never scale it.

Invariants:

- **Every Part is placed at least once.** `doc.addPart(part)` / `addNewPart` place
  a new Part once, at the origin, and `doc.removePart(id)` drops its occurrences.
  App code adds Parts only through them. `deleteOccurrenceCmd` refuses a Part's last
  occurrence (delete the Part instead). On load, `repairDocumentJson` places any
  Part a file leaves without an occurrence, at the origin.
- **An occurrence whose Part is missing is kept, not repaired away.** It is the
  user's placement (name, transform); the Assembly panel lists it under
  "Instances with a missing Part", where **Link to…** places one of the design's
  Parts there (`relinkOccurrenceCmd`). The `occurrence-part` integrity rule reports
  it on every load until then.
  Anything that walks occurrences (3D, exports) must skip one whose `partId` isn't
  in `doc.parts`.
- A Part keeps its id for life. Plugin `replacePart*` results take the replaced
  Part's id (`keepPartIdentity` in `ResultApplicator.ts`), so occurrences and the
  active Part still find it.
- `partSnapshotTx` must not change the assembly (checked under the history
  verifier); occurrence edits are their own targeted commands.

`Part.source` (`PartSource`) marks a Part linked from another design; its content
is then a read-only cached copy (`docs/linked-parts.md`).

`remapPartIds(json, newId?)` (`Part/remapPartIds.ts`) copies Part JSON with every entity id
replaced and every reference following, for `duplicatePartCmd` and linked copies. It rewrites
only id fields (`id`, the `…Id` references, `vhOrder`, `segmentIds`, `vhMap`), never content
such as sequences or names, which may equal an id in a file with short ids; a new id or
reference field must be added to its lists. `stableIdsFor(copyPartId)` derives the ids of a
linked copy, so an update keeps them.

### Part JSON

Current persisted part JSON includes:

- `planes`
- `regions`
- `virtualHelices`
- `oligos` (with optional `repeatGroupId` / `mirrorOf`, written only when set)
- optional `customModifications`
- optional `repeatGroups`
- optional `source` (linked Parts only)

There is no backward-compat loader for pre-region documents: `Part.fromJSON()` throws (`'Document predates region schema; not supported'`) if `planes`, `regions`, or `virtualHelices` is missing from the JSON. Every `.fn.json` document on disk is expected to already carry the plane/region schema.

`Part.fromJSON()` does still backfill a couple of older-but-still-region-schema fields for forward compatibility within the current schema:

- `customModifications` entries saved before modifications had colors (only `.symbol`) get a deterministic `.color` backfilled via `hashNameToColor()`
- `overlayPlacements` saved before duplicate-file support get `sourceKey` defaulted to `id`

---

## Boundaries / Don'ts

- **Keep the design checks in step with the model.** A new field, region kind or newly allowed / forbidden state usually changes an integrity, simulation or cadnano rule; see `design-guards.md` § Changing the checks.

- **Don't name exported files after `Part.name`.** Use `exportBaseName(doc.name, …)`; the part name is not shown anywhere and goes stale.
- **Don't strip extensions with ad hoc regexes or at the first dot.** Use the `designFileName.ts` helpers.

- **Don't change the saved JSON shape without bumping `formatVersion`** and adding a migration and fixture (see "Document format version"). New fields count: an older app drops them on re-save.
- **Don't branch on `savedWith`.** It is provenance only; `formatVersion` is the sole compatibility signal.

- **Don't derive helices from `referenceGeometry` in the model, or keep the two in sync.** It's reference material; a router decides the helices.
- **Don't mutate the model outside a command.** Wrap every mutation in `historyStack.tx(...)` (targeted patches), `historyStack.partSnapshotTx(...)` (one Part's snapshot) or `historyStack.snapshotTx(...)` (whole-doc snapshot, for edits that add or remove Parts). Direct mutations are reactive but won't undo.
- **Don't bypass `Part`.** All segment create/connect/break/move/remove operations go through `Part` methods so `segmentsLookup` and `SpatialIndexService` stay in sync.
- **Don't write to `vh.listRow` directly** — change region order or `vhOrder`, then `Part.syncListRows()` propagates.
- **Don't write to `vh.latticeCoords` directly** — go through region helpers (`addVhAtCoords`, `moveLatticeVirtualHelicesCmd`). Lattice geometry is owned by `LatticedDesignRegion`.
- **Don't store segment references in `StrandSet`.** It stores `segmentIds: SvelteSet<string>`; resolve through `part.segmentsLookup`.
- **Don't read parity helpers (`isEvenParity`, `scaffoldStrandIndex`) on freeform VHs** — they require `latticeCoords` and will throw.
- **Don't bypass `part.getVirtualHelixFrame(vh)`** for lab-frame placement. It is the only entry point that handles both lattice and freeform regions correctly (also used by 3D, RBS, oxDNA export).
- **Use `SvelteSet`/`SvelteMap`** for any model-side collection that participates in reactivity. Plain `Set`/`Map` is fine only inside non-reactive caches (e.g. some inner `SpatialIndexService` maps — see `spatial-index.md`).
- **Class files using `$state` / `$derived` must use `.svelte.ts`.** Otherwise the runes compile to plain function calls and explode at runtime.
- **Don't call `translateOligoSegments` with one segment at a time.** Pass the whole moving batch in a single call — see "Moving a segment: resize vs translate" above and `commands-and-history.md`'s Boundaries section.
- **Don't treat `Oligo.name` as an identifier or enforce its uniqueness.** It is an optional label (see "Oligo name"); use `oligo.id` / OligoKey.
- **Don't create or allow a 1-bp segment.** Its strand can't be derived (see "Oligo And OligoSegment"). New end-move or segment-creating paths must reject 5' = 3', e.g. via `keepsSegmentDirection`; don't loosen that check to `<=`.
- **Don't set `SegmentEnd.index` directly inside a routine that moves more than one end before resyncing slots.** The setter schedules `OligoSegment.updateSlotsAfterEndMove()` as a side effect and will run against a half-updated segment. Use `moveIndexWithoutSlotSync` and resync explicitly once every end has settled.

## Related

- `spatial-index.md` — the O(1) hit-test cache keyed by `vhId`
- `reactivity-patterns.md` — runes inside classes, snapshot semantics
- `commands-and-history.md` — how mutations get into the model
- `cadnano-import.md` — the lattice-only import path
- `sticky-ends.md` — single-stranded runs and complementary matches, derived from the sequences
