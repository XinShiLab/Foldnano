---
title: Views And Regions
description: Plane, helix/freeform, strand, and 3D views, including multi-region workflows
category: guide
order: 6
slug: views
covers:
  - src/lib/components/Editor/ToolPanel/View3DPanel.svelte
  - src/lib/components/Editor/ToolPanel/OverlapsPanel.svelte
---

<script>
	import Callout from '$lib/components/docs/Callout.svelte';
</script>

# Views And Regions

Foldnano shows the same design through three coordinated views. They never disagree: an edit in one updates the others live.

| View | Pane | Best for |
| --- | --- | --- |
| **Strand view** | Right | Routing scaffold/staples, sequence, selection, annotation |
| **Plane view** (lattice or freeform) | Left → `Plane` | Placing and moving virtual helices |
| **3D view** | Left → `3D` | Inspecting lab-frame geometry, plane editing, simulation, export |

The left pane switches between Plane and 3D with the `Plane / 3D` toggle in its toolbar. The right pane is always the strand viewer.

The toolbar and keyboard shortcuts follow the **active pane**. Clicking the inactive pane only makes it active: that first click doesn't select, deselect or draw anything, so a selection you made in the other pane survives. Click again to work in it. Scrolling to zoom (and right-dragging to pan in 3D) works straight away, without activating first.

![Editor with the left-pane Plane / 3D toggle highlighted, Plane active on the left and the strand viewer on the right](/screenshots/guide/views-and-regions/01-plane-3d-toggle.webp)

*Editor with the left-pane Plane / 3D toggle highlighted, Plane active on the left and the strand viewer on the right.*

## Strand View

The strand view is the routing canvas. Rows are grouped by **design region**, and each region gets a collapsible **header row**. Each visible virtual helix has a draggable **VH tag** at its left edge.

To move around, use the **arrow keys** to pan (hold `Shift` for bigger steps), the **mouse wheel** to zoom (a horizontal wheel, a sideways trackpad swipe, or `Shift` + wheel pans sideways), or hold `Option` / `Alt` and drag. In **Pan** mode, or while holding `Option` / `Alt`, the wheel scrolls the canvas instead; `Ctrl/Cmd` + wheel or a trackpad pinch zooms in any mode. **Reset view** in the strand-view toolbar returns to the default zoom, scrolled to the top of the active region, and **Fit** next to it brings the selection (or, with nothing selected, every helix) into view. Arrow keys pan only while the strand view is the active pane (click it first).

- **Click a region header** (Select mode) makes that region the **active region** and moves the cross-section cursor to it; **double-click** it to collapse or expand its rows.
- **Move a region up or down** with the arrow buttons on the active region's header (next to the plane icon). This only changes the order of regions in the strand view (and the `R2`-style numbers on cross-region crossover labels); helices, strands and the 3D layout are unchanged. Undo reverts it.
- **Drag a VH tag** (Select mode) reorders that VH within its region. This changes only the *display* row; identity and crossovers are unaffected.
- **Click a VH grid cell** moves the **cross-section cursor** to that region.
- **Drag the vertical cursor bar** changes the current base (bp) index.
- **Click the plane icon** on a region header to jump to that region's plane in 3D: the left pane switches to **3D**, planes are shown, and the camera frames the plane.
- **Cross-region arrows** mark strands that continue into another region.

The cross-section cursor is a shared position that drives **lattice helix-circle scaffold indicators** and **3D cursor markers**, so you can line up the same base index across all three views. The 3D view rings that base on each helix of the region holding the cursor, along each helix's own direction: a flat slice in a lattice region, and scattered rings in freeform or wireframe regions, where helices point different ways.

## Lattice Plane View

Used for honeycomb and square regions. Helices appear as circles on a snapped grid.

- **Click empty lattice cells** (Draw mode) adds VHs.
- **Double-click an existing helix circle** fills its default strand set if empty (does **not** create a circular scaffold).
- **Click or marquee-select** helix circles (Select mode).
- **Drag selected helices** moves the whole selected group on the lattice.
- Invalid moves (occupied or parity-violating destinations) leave the model unchanged.
- **Delete selected helices** (toolbar) or `Delete` / `Backspace` removes selected helices that carry no strands.
- **Export as image** (toolbar) downloads the plane view.

Lattice movement stays snapped to cells and preserves the region's lattice constraints (spacing and parity). For the full selection behavior, see [Selection](/docs/guide/selection#lattice-helix-selection).

![Honeycomb lattice plane with a few helix circles, one selected group highlighted in blue, and scaffold indicator lines driven by the cross-section cursor](/screenshots/guide/views-and-regions/02-honeycomb-lattice.webp)

*Honeycomb lattice plane with a few helix circles, one selected group highlighted in blue, and scaffold indicator lines driven by the cross-section cursor.*

## Freeform Plane View

Used when helix positions should **not** snap to a lattice. The 2D editor draws on the region plane's own (local) surface; like any region, that plane can be repositioned and reoriented in 3D with the [plane gizmo](#plane-gizmo).

- **Double-click** empty space (Draw mode) adds a *perpendicular* VH.
- **Drag** in empty space (Draw mode) creates an *in-plane* VH.
- **Click a perpendicular VH** (Draw mode) fills it with a strand.
- **Click a free 3′ end, then a free 5′ end** (Draw mode) connects them.
- **Drag selected VHs** moves them.
- **Opacity shows depth.** The view looks along +W, so VHs at more negative W are nearer and more solid, and VHs at more positive W are fainter. Where VHs overlap, the nearer one is on top and takes the click. Selected and hovered VHs stay solid.
- **Drag a rotate handle** rotates one in-plane VH.
- **Drag a free endpoint** (Select mode) resizes that segment.
- **Distribute in a circle** (plane view toolbar) spaces three or more selected perpendicular VHs evenly on a circle around their centre, keeping their order. Its sibling, **Distribute in a circle, facing the centre**, also rolls each VH so roll 0 points at the centre.

Freeform edits update each helix's explicit local frame, which is preserved in `.fn.json` but **not** in cadnano JSON.

![Freeform plane showing a perpendicular VH (circle) and an in-plane VH (line) with its rotate handle visible](/screenshots/guide/views-and-regions/03-freeform-plane.webp)

*Freeform plane showing a perpendicular VH (circle) and an in-plane VH (line) with its rotate handle visible.*

## Multiple Regions

A design can contain more than one region, for example a lattice bundle connected to a freeform extension. Each region has its own plane, its own placement rules, and its own grouped block of rows in the strand viewer.

<Callout type="note">

**DNA can continue from one region into another** whenever the ends are compatible. Region boundaries affect *placement rules* and *UI grouping*, not whether a strand can physically cross between regions. Keep an eye on cross-region crossovers when you later run auto-staple, simulation, or export.

</Callout>

## 3D View

The 3D view shows the current design in **lab coordinates**. It can display:

- helix cylinders and labels
- strand and crossover geometry
- cross-section cursor markers
- a coordinate axis
- persisted plane overlays
- the rigid-body simulation preview

The 3D toolbar controls what's shown and what runs:

- **View** toggles: helix grid (`g`), NT model (`e`), cross-section cursor (`c`), coordinate axis, base planes (`f`), and [overlaps](#checking-overlaps-in-3d). The keys work while the 3D view is the active viewer.
- **Mode**: **Select** lets clicks in the 3D view [select strands](#select-in-3d); **Pan** keeps it view-only.
- **Selection**: show only the strands selected in the strand viewer, and **lock** that filter so further selection changes don't affect the 3D view.
- **RBS** (rigid-body simulation): **Relax**, relaxed layout, crossover stress, clear relaxed layout, and **Params**.
- **Export**: image (PNG), **GLB**, **oxDNA**, and **mrDNA**.
- **Reset camera** and **performance stats**.
- **3D Overlay**, which switches the tool panel to [3D Overlays](/docs/guide/3d-overlays) for loading mrDNA or PDB structures.
- **Mesh**, shown for a wireframe region, which switches the tool panel to [Reference Mesh](/docs/guide/wireframe#manage-the-mesh).

Every button is listed in the [Interface Reference](/docs/guide/interface-reference#3d-view-toolbar).

The **view cube** in the top-right corner of the 3D view turns with the camera. Click a face to look at the design from that side, an edge or a corner to look from between them. The camera turns there smoothly and fits the design in view. Z points up: **Front** looks from -Y, **Right** from +X, and **Top** looks down from +Z, onto the cross-section of helices on the default plane. The red, green and blue lines on the cube's edges are the X, Y and Z axes, and each tooltip names the direction it looks from. When you look straight at a face, two curved arrows at the cube's top-right corner rotate the view 90° clockwise or counterclockwise.

### Select in 3D

In **Select** mode (the toolbar's Mode group), you can pick in the 3D line view. Switch to **Pan** when you only want to look around.

- **Click** a strand or crossover to select it in the strand viewer, which scrolls to it if it's off screen (and expands its region if collapsed).
- **Shift-click** adds to the selection, or removes what is already selected.
- **Click empty space** (or press `Esc`) to clear the selection. Dragging to rotate or right-dragging to pan never changes the selection.
- **Shift-drag** a box to add everything it touches to the selection, including strands hidden behind others. With oligos on, each touched oligo is selected whole.
- **Hover** to see what a click would select: it glows (the whole oligo when oligos are on), and the status bar shows its helix, base and oligo, as in the strand viewer.

What a click picks follows the filters shown in the 3D View Inspector in Select mode. They are the same filters as the strand viewer's Select panel: scaffold (off by default) or staples, and crossovers, segments or whole oligos, plus **Select all with** to grow an oligo pick to every oligo of the same color or length. Ends aren't drawn in 3D, so they can't be picked there. Picking works in the line view only, not with the NT model or during an oxDNA replay.

Next to the 3D view, the **3D View Inspector** panel offers [region visibility](#hiding-regions-in-3d), plane visibility with **Add Plane**, the selected plane's details, and simulation diagnostics.

See [Simulation And Export](/docs/guide/simulation-export) for the simulation and export workflows.

![3D view of a routed design with the 3D toolbar visible, showing the RBS relax, relaxed-positions, stress, and export controls](/screenshots/guide/views-and-regions/04-3d-toolbar.webp)

*3D view of a routed design with the 3D toolbar visible, showing the RBS relax, relaxed-positions, stress, and export controls.*

## Hiding Regions in 3D

The **Regions** list at the top of the **3D View Inspector** has an eye button for each region. Hiding a region removes its helices, strands, and reference mesh from the 3D view, along with any crossover that connects to it. A GLB export or screenshot leaves it out too.

Hiding is only a view setting. It isn't saved with the design, can't be undone with `Ctrl/Cmd + Z`, and doesn't affect the strand view, relaxation, or oxDNA and mrDNA exports. Its plane still follows the plane visibility toggle, so you can keep repositioning it.

## Checking Overlaps in 3D

When you move regions or instances close to each other, their strands tangle in the 3D view and it gets hard to tell whether they actually overlap. Turn on **Overlaps** (the overlapping-squares icon) in the toolbar's **View** group to have Foldnano work it out for you.

Each helix is treated as a solid rod: 2 nm across where both strands are present (a duplex), and about as wide as its drawn backbone where only one strand is. Foldnano compares helices of **different regions** of a Part, and the helices of **different instances** in an assembly. Helices of the same region sit where the lattice or your layout puts them, so they are never compared, and the touch where a crossover joins two regions is left out.

- **Red** marks a clash: two duplexes take up the same space.
- **Amber** marks an overlap involving single-stranded DNA. It is only a warning, since a single strand's drawn path is not where it really sits.

Each clashing duplex is drawn as the solid it stands for, a 2 nm cylinder shown as a faint outline. Only the part of its surface that lies inside the other duplex is painted red, so the red patches are the overlap itself: the bigger they are, the deeper the clash, and they disappear as soon as you move the helices apart. Turn off **Shade clashing volumes** to see a plain red line along each clashing stretch instead.

Overlaps involving single-stranded DNA are listed in the panel but not marked in 3D, since there are usually many and most are harmless. Hover one in the list to see it, or turn on **Mark ssDNA overlaps in 3D** to see them all: a thin amber dashed line along the single strand.

With **Dim strands not in an overlap** on (the default), the rest of the active Part fades, so only the strands involved keep their colour.

A summary at the bottom of the 3D view counts the clashes, with the deepest one in nm; click it to open the list in the **Overlaps** panel. The panel lists each pair of regions (or instances) that overlap, with how many helices and bases are involved and how deep it goes. Hover a row to fade the others; click it to move the camera onto it. Everything updates while you drag a plane or an instance.

**Show in 3D** in the panel does the same as the View toggle. Closing the panel leaves the marks on, so you can keep them while you edit plane positions in the 3D View Inspector; turning the toggle off closes the panel. Overlaps are measured from the design positions (the line view), not from a relaxed RBS layout or an oxDNA replay.

Before an oxDNA or mrDNA export, Foldnano also warns when duplexes clash (see [Design Checks](/docs/guide/design-checks#simulation-export)).

## Plane Gizmo

Plane editing happens from the 3D view:

1. Switch the left pane to **3D**.
2. Enable **plane visibility**.
3. **Click a visible plane** to select it.
4. Choose **translate** or **rotate** mode.
5. **Drag the gizmo.**

The model updates live during the drag and records a **single undoable history entry** when the drag ends, so a whole reposition is one `Ctrl/Cmd + Z`.

The **3D View Inspector** panel shows the selected plane's name, **origin**, and **normal**, and has its own rotate / move toggle. **Add Plane** creates a new plane based on the selected one. **Remove Plane** appears for a plane that no region uses (the last plane can't be removed).

![Plane gizmo active in the 3D view, showing the rotate handles (red, green, blue rings) on a selected plane](/screenshots/guide/views-and-regions/05-plane-gizmo.webp)

*Plane gizmo active in the 3D view, showing the rotate handles (red, green, blue rings) on a selected plane.*
