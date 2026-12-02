---
covers:
  - src/lib/model/overlaps/**
  - src/lib/services/overlaps/**
  - src/lib/components/Editor/ToolPanel/OverlapsPanel.svelte
  - src/lib/components/Editor/View3D/overlapOverlay.ts
  - src/lib/components/Editor/View3D/overlapShading.ts
  - src/lib/model/checks/overlaps.ts
---

# Helix Overlaps

When regions or instances are moved close in 3D, the line model tangles and the user can't tell
whether they overlap, whether only ssDNA is involved, or how badly. This feature answers those
three questions with a measurement, and shows it by **subtracting** (dimming what isn't involved,
drawing the overlap as hard-edged marks) rather than adding glow to the busiest part of the view.

## Detection (`src/lib/model/overlaps/helixOverlaps.ts`)

- **Capsules split by pairing.** `partCapsules(part)` cuts each helix at its strand sets'
  `mergedIntervals`: where both strands are present it is a **duplex** capsule
  (`DS_RADIUS_NM`, B-DNA radius 1 nm); where one is, a **single-stranded** one (`SS_RADIUS_NM`, the
  radius the line view draws the backbone at), on that strand set. Positions come from
  `part.getVirtualHelixFrame(vh)`, i.e. the line view's design positions.
- **Why not the RBS capsules.** `buildCollisionCapsules` (`rbs/buildBlocks.ts`) merges every
  segment span on a helix at duplex radius, so ssDNA at a block's edge gets duplex volume. That
  is right for the rigid-body solver (edge ssDNA moves with its block) and wrong here, where
  ss-versus-ds is one of the questions. The two builders share nothing but the idea.
- **Core segments.** A capsule's segment runs from bp `lo − 0.5` to `hi + 0.5` along the axis,
  **inset by its radius** at both ends, so helices stacked end to end (a split region, blunt-end
  stacking) touch without overlapping. Shorter than its diameter, it collapses to a sphere at
  its midpoint.
- **Which pairs.** `findHelixOverlaps(scene)` places every capsule in lab space (an instance's
  transform, or none) and sweeps along x (sort and prune), then tests:
  - capsules of **different instances**, any region (copies colliding);
  - capsules of **different regions** within one instance. Helices of one region sit where its
    lattice or layout puts them and are never compared;
  - except where two regions are joined by a crossover: a contact whose closest points are within
    `CROSSOVER_GRACE_BP` of a crossover between those two helices is meant to touch.
- **Kinds.** Penetration `rA + rB − distance` above `OVERLAP_TOLERANCE_NM` is an overlap: a
  **clash** when both capsules are duplex, **soft** when either is single-stranded (a single
  strand's drawn path is not where it sits).
- **Extent.** For each side, the bps whose axis point lies within reach of the other's core
  segment (one run, since distance along a line to a segment is convex) become an
  `OverlapStretch` with its lab-space axis ends.
- **Report.** Contacts are grouped per unordered pair of places (Part, instance, region) into an
  `OverlapGroup` with a `clash` and a `soft` `OverlapTally` (contacts, helices, bases, max
  depth) and lab bounds for framing. Clash bases count duplex bp on both sides; soft bases count
  only the single-stranded nt. Groups with a clash come first, deepest first.

`documentOverlapScene(doc, parts?)` places each Part at its visible occurrences (once, untransformed,
if it has none), like the sticky-end overlay.

## Checker (`OverlapChecker`)

`EditorViewContext.overlaps` owns one checker. `report` is a `$derived` over the document,
computed only while `show3D && showOverlaps`, so it follows plane drags, instance moves and
topology edits with no extra wiring and costs nothing otherwise. `hoveredKey` is the panel row
under the pointer. `lensSegments(part, includeSoft)` returns the active Part's segments the 3D
view marks (both sides of a clash; with `includeSoft`, the single strand of a soft overlap) and
hands back **the same Set** while its members don't change: the 3D scene rebuilds whenever its
focus set's identity changes.

View state on `EditorViewContext`, not saved: `showOverlaps` (marks, badge, computation),
`overlapLens` and `overlapShading` (both default on), `overlapShowSoft` (default off).

## Display

- **3D overlay** (`overlapOverlay.ts`, lab space, outside `partFrame`): **one mark per thing.**
  A clash is its shaded volume (below), or with shading off a solid red core line along each
  clashing stretch. A soft overlap is a thin amber dashed line on the **single-stranded side
  only** (its duplex partner is not uncertain, so it keeps its own colour), drawn only with
  `overlapShowSoft` or while its group is hovered: ssDNA contacts are many and mostly harmless,
  and marking them all buried the clashes. No per-contact markers or sticks: depth and counts are
  in the panel and badge. Lines draw with no depth test so they stay readable inside a tangle; a
  hovered group fades the others. (A first version drew a depth-sized dot and a stick per contact
  and amber lines on both sides; with shading on top it was too busy.)
- **Interference shading** (`overlapShading.ts`, while `overlapShading` is on; duplex clashes
  only). `interferenceCylinders(report)` plans one open cylinder per clashing capsule and overlap
  group, at the capsule's radius, over its stretches padded by a radius (clamped to the capsule)
  so the patch's edge shows. Each stretch carries what this needs: `capsuleKey`, its lab `axis`
  with the capsule's bp range, and its `volume` (core segment + radius, exactly what detection
  tested). The shader (`createInterferenceMesh`) tests each fragment's world position against up
  to `MAX_VOLUMES` of the other side's volumes: inside is flat red with a little facing shade,
  outside a faint rim-weighted shell. The two cylinders' patches together bound the shared volume.
  Depth-tested, no depth write, drawn before the lines; with shading on, a clash's core lines are
  left out (they would only cut through the solids). Soft overlaps are never shaded: an ssDNA
  solid would claim a position the strand doesn't have.
- **Lens.** `HelixViewer` passes `lensSegments(part, overlapShowSoft)` to `View3D` as `focusedSegments` instead of the
  selection focus while the lens is on and something overlaps, reusing the scene's existing
  dimming. Other Parts are already see-through ghosts.
- **Badge.** A pill at the bottom centre of the 3D view while overlaps show: clash count with the
  deepest depth, and the ssDNA count (muted, "not shown", while those aren't marked); clicking
  opens the panel.
- **Toggle.** `showOverlaps` is an icon-only item of the 3D toolbar's View group (`View3DTools`),
  like the other show/hide toggles; turning it off also leaves the Overlaps panel. It used to be a
  labelled panel button next to 3D Overlay / Replay oxDNA, but it switches marks on and off, and
  the badge already opens the list.
- **Panel** (`OverlapsPanel`, `toolPanelMode: 'overlaps'`, opened from the badge): the switches and one row per group, soft groups
  included whether or not they are marked. Hover fades the others and marks a soft group; click frames the group's bounds with `onFrameBounds` (`View3D`'s
  `frameKeepingView`, which keeps the camera's direction).

## Export guard (`checks/overlaps.ts`)

`checkHelixOverlaps(doc, scene)` returns one `helix-overlap` **warning** per group with a clash
(soft overlaps never), anchored on the deepest contact. `simulationOverlapScene(doc, parts,
wholeAssembly)` matches what the export places: every visible instance for an assembly export,
each Part once in its own frame for a single-Part export. `View3D`'s oxDNA and mrDNA export ask
through `designCheckPrompt` ("Export anyway") before anything else. It is skipped when exporting a
relaxed RBS layout, whose block positions are no longer the design's. It is not part of
`collectDesignIssues`: the strand view's overlay would pay for a 3D placement test on every edit.

## Boundaries / Don'ts

- Don't persist overlaps or the lens: they are recomputed from placement, like sticky-end matches.
- Don't block an edit or a move because it overlaps; placement overlap is not a model invariant.
  Only the export asks, and it can always go ahead.
- Don't reuse RBS collision capsules for this; they give edge ssDNA duplex volume (above).
- Don't compare helices of one region, and keep the inset ends; both rules keep designed contacts
  (lattice neighbours, stacked ends) from reading as overlaps.
- Don't make `lensSegments` return a new Set when nothing changed; each new one rebuilds the scene.
- Don't add glow to the overlay. Marks are flat, hard-edged and fade the rest instead.
- Don't shade with a different volume than detection used: the patch must appear exactly when a
  clash is reported. Pass `stretch.volume`, never a re-derived capsule.
- Don't shade soft overlaps; ssDNA has no reliable solid.
- Don't add per-contact marks back to the scene, or mark a duplex in the soft colour. Keep one
  mark per thing; numbers go in the panel.
