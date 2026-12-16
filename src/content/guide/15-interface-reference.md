---
title: Interface Reference
description: Every toolbar button, menu, panel, and status indicator in the Foldnano editor, area by area
category: guide
order: 15
slug: interface-reference
covers:
  - src/lib/components/Editor/Editor.svelte
  - src/lib/components/Editor/StatusBar.svelte
  - src/lib/components/Editor/Toolbar/Toolbar.svelte
  - src/lib/components/Editor/EmptyEditorState.svelte
  - src/lib/components/Editor/Toolbar/ActiveViewerToolbar.svelte
  - src/lib/components/Editor/Toolbar/AboutDialog.svelte
  - src/lib/components/Editor/Toolbar/SaveAsCopyDialog.svelte
  - src/lib/components/Editor/DesignIdChip.svelte
  - src/lib/components/Editor/Toolbar/utils.ts
  - src/lib/components/Editor/ToolPanel/ToolPanel.svelte
  - src/lib/components/Editor/ToolPanel/index.ts
  - src/lib/components/Editor/StrandView/ContextMenu.svelte
---

<script>
	import Callout from '$lib/components/docs/Callout.svelte';
</script>

# Interface Reference

This page lists every control in the editor, area by area. Use it to look up a button you don't recognize. The task-oriented pages explain the workflows; they're linked from each section.

Hover over any icon button in the app to see its name in a tooltip, and press `?` to show the keyboard shortcut for each control (see [Keyboard Shortcuts](/docs/guide/keyboard-shortcuts)).

## Start Screen

A new, empty document shows **Start a new design** with **Honeycomb**, **Square** and **Freeform** buttons. Each opens the **New Region** panel for that type, where you choose its base plane (see [Adding a region](#adding-a-region)). The **Wireframe** card, marked **Experimental**, starts a [wireframe region](/docs/guide/wireframe), and hovering it links to the current status of wireframe support. The **Assembly** card below them starts a design with no Part of its own: it opens **Link Part from…** to link designs saved in this browser (see [Assemblies And Parts](/docs/guide/assemblies#starting-an-assembly)).

Below it, **or load an existing design** lists the files you can drop anywhere on the start screen or pick with **Open file…**:

- a Foldnano design (`.fn.json`), which opens as it is
- a cadnano design (`.json` / `.cadnano.json`), which opens as a region in a new design
- an ASCII PLY mesh (`.ply`), which starts a [wireframe region](/docs/guide/wireframe#create-a-wireframe-region)
- a plugin (`.zip`), which is offered for install

Every file except a mesh opens the [Open dialog](#open-dialog) first. Drop one file at a time: dropping several opens none of them.

## Top Toolbar

On narrower screens (such as an iPad), the toolbar buttons show only their icons. Hover over one, or press `?`, to see its name.

| Control | What it does |
| --- | --- |
| **Foldnano** (with *beta* badge) | Opens the **About** dialog: the version and build, **What's New** (the last 3 months of changes, some with a **Learn more** link to the guide, and **Show earlier updates** for older ones), **Support** (add your lab to the list of institutions using Foldnano, how to cite it, star it on GitHub), the project and its funding, the licenses (MIT for the code, CC BY 4.0 for this documentation), and third-party licenses. A small blue dot before the name means What's New has entries you haven't opened yet, and inside What's New those entries carry the same dot and darker text until you next reload; some major changes are also announced once in a card at the bottom right |
| **New** | Creates a new, empty document. With a GitHub repository connected, it asks whether to create a **New File** in that repository or a **Local-Only Design** kept in this browser |
| **Open** | Opens the **Open file** dialog (see [Open dialog](#open-dialog)) |
| Documents icon next to Open | Saves, then opens the Saved Documents page (`/toc`): every design saved in this browser |
| **⌄** next to Open | **Open File…** (the same dialog), your five most recently changed designs saved in this browser (click one to open it), and **All Saved Documents…** (the Saved Documents page). The design you have open saves first |
| **Save** | Saves the working copy to browser storage now |
| Download arrow next to Save | Downloads the whole design as a `.fn.json` file, same as **Download as Foldnano JSON** in the Save menu |
| **⌄** next to Save | Save menu (see below) |
| **Add Region** | Starts adding a **honeycomb** region (see [Adding a region](#adding-a-region)). Hidden while the active Part is linked from another design, since it is read-only |
| **⌄** next to Add Region | **Add Honeycomb Region**, **Add Square Region**, **Add Freeform Region**, **Load Cadnano Design as a Region**, **Duplicate *region*** (the active region) |
| `Auto Staple — [region]` | Generates staples for the active lattice region. Shown only when the active region is a lattice region of a Part you can edit (not a linked one). See [Creating A Design](/docs/guide/creating-a-design#auto-staple). |
| Document name | Click to edit the name. Two buttons appear: **Rename** (or `Enter`) renames this design, and **Save as a copy** keeps this design as it is and saves a new one under the typed name. `Escape` cancels. Clicking elsewhere keeps what you typed and highlights **Rename**, and Save, Download, the Save menu and Commit wait until you choose. A name already used in the same folder is refused; one used by another saved design asks **Rename Anyway**. For a file already committed to GitHub, a **Rename and Commit** dialog asks for confirmation; commit or discard pending changes first. |
| **Assembly** | Shown before the name when every Part in the design is linked from another design: an assembly file, which only places them. Click it to open the **Assembly** panel. It is saved in the same format as any design; see [What An Assembly File Is](/docs/guide/assemblies#what-an-assembly-file-is). |
| Design ID | The short `#3f9a1c2e` after the name: the first characters of the design ID, which Foldnano uses to recognise the same design across this browser, files and GitHub. Click to copy the full ID. Hidden while you edit the name, on narrow windows, and for an unnamed design. See [How Foldnano tells designs apart](/docs/guide/saving-github#how-foldnano-tells-designs-apart). |
| Save status | See [Save status](#save-status) |
| Agent runs badge | Shown while a coding agent may run Python from a linked plugin folder: which folder is connected to which design, the running script, or why runs are paused. **×** stops agent runs. See [Agent Runs](/docs/plugin-development/agent-runs). |
| **Undo** / **Redo** arrows | Same as `Ctrl/Cmd + Z` / `Ctrl/Cmd + Shift + Z` |
| **Commit** | Shown for GitHub files. Opens the Source Control **Changes** tab; an amber dot means uncommitted changes. |
| **GitHub** / your avatar | Not connected: **Connect to GitHub**. Connected: toggles the Source Control panel. See [Saving And GitHub](/docs/guide/saving-github). |
| Sun / moon | Toggle dark mode |
| **?** (circle) | Help menu: **Workspace help** (the `?` overlay) and the **Error log** (see [Error log](#error-log)), plus the **User guide**, **Keyboard shortcuts** and **Plugin development** docs, each opening in a new tab |

### Save menu

| Item | What it does |
| --- | --- |
| **View Saved Documents** | Saves, then opens the Saved Documents page (`/toc`) |
| **View Oligos** | Saves, then opens this design's [Oligo Report](/docs/guide/oligo-report) |
| **Backups…** | Lists this design's last 5 backups; compare one with your design, download it as `.fn.json`, or restore it (see [Backups](/docs/guide/saving-github#backups)) |
| **Save as a Copy…** | Asks for a name, then saves this design as a new one with its own design ID and opens it; this design stays as it is. In a repository, the copy is a new uncommitted file in the same folder (see [Saving And GitHub](/docs/guide/saving-github#saved-documents)) |
| **Save to GitHub Repo** | Publishes this design to your connected repository (see [Saving And GitHub](/docs/guide/saving-github)) |
| `Export as cadnano JSON — [region]` | Downloads the active lattice region as cadnano JSON (shown only for lattice regions), after listing anything cadnano can't hold. See [Exporting cadnano JSON](/docs/guide/simulation-export#exporting-cadnano-json) |
| **Download as Foldnano JSON** | Downloads the full design as `.fn.json`, marked with the download time and a fingerprint of its content so that opening it again can compare it with your browser copy (see [Saving and GitHub](/docs/guide/saving-github)) |
| **Export Oligos of this Part as CSV** | Downloads the oligo/sequence CSV |
| **Export Oligos of all Parts as CSV, with quantities** | Shown when the design has several Parts or places one more than once: every Part's oligos with `Part` and `Quantity` columns (see [Assemblies And Parts](/docs/guide/assemblies#exporting-an-assembly)) |
| **Other Save Options** | Placeholder, currently disabled |

### Save status

Next to the document name, a colored dot and label show the state of the browser working copy:

| Indicator | Meaning |
| --- | --- |
| Green dot, time (for example *2 min ago*) | All changes saved locally |
| Pulsing amber dot, *N unsaved edits* | Autosave pending; click to save now |
| Red dot, *Save failed* | The last save failed; click to retry |
| Pulsing blue dot, *Click to Save Locally* | The design was loaded from a URL and isn't stored yet (see [Loading from a URL](#loading-from-a-url)) |

The **ⓘ** next to it (*Storage info*) explains that designs are saved in this browser, not on a server, and whether the browser has granted persistent storage (see [Persistent storage](/docs/guide/saving-github#persistent-storage)). When a save fails, a banner with **Retry** and **Download .json** also appears (see [When saving fails](/docs/guide/saving-github#when-saving-fails)).

### Adding a region

**Add Region** (or one of its menu items) opens the **New Region** tool panel:

1. The panel shows the region type.
2. Choose its **Base Plane**: **Top (XY)** (normal points up, Z), **Front (XZ)** (normal points forward, Y), or **Side (YZ)** (normal points right, X).
3. Click **Create *type* Region Here**, or **Cancel**.

**Add Region** also offers **Add Wireframe Region** (experimental). See [Wireframe Designs](/docs/guide/wireframe).

**Load Cadnano Design as a Region** opens a dialog where you drop a cadnano `.json` / `.cadnano.json`, choose the same **Base Plane** options, and click **Load**. The file becomes a new region in the current part.

**Duplicate *region*** copies the active region, with its helices and strands, into a new region on its own plane, placed beside the original in 3D. The copy is independent: editing it never changes the original region. Linked mirror copies inside the region come along as a new repeat group of their own (shown as a separate group in the Repeat panel); if a repeat group reaches outside the region, its strands are copied as ordinary strands. A strand that crosses into another region is copied only up to the region's edge, so the copied crossover ends become free ends.

### Open dialog

**Open** accepts the same files as the start screen, except a `.ply` mesh. Each dropped file is listed with an action:

- **Foldnano `.fn.json`**: a one-line summary (regions, helices, scaffold length, staples), then **Load** opens it, named after the file. If this browser already has the same design (for example one you exported and kept editing), a note says when it was last saved and you choose: **Open as copy** opens the file as a separate design and leaves the saved one as it is; **Replace** puts the file's content in the saved design, and the replaced version stays in **Backups**.
- **cadnano `.json`**: **Open** creates a **new `.fn.json` document** from it; the original `.json` isn't changed. When a GitHub repository is connected, **Add original to current repo folder** also stores the original file there. If the file could be either lattice, you're asked whether it is honeycomb or square.
- **Local plugin `.zip`**: shows the plugin's details and an **Install** button (see [Plugins For Users](/docs/guide/plugins-for-users)). A plugin manifest on its own (`fplugin.json`) is refused; install the plugin's `.zip` instead.

Designs you already worked on in this browser aren't files: open them from the **Saved Documents** link at the bottom of the dialog, the documents icon next to Open, or the **⌄** beside it.

### Loading from a URL

Opening the editor with `?url=<link to a design file>` loads that design directly. A cadnano file doesn't record its lattice; when its helix length fits both honeycomb and square and its crossovers don't settle it, the editor asks. Add `&lattice=honeycomb` or `&lattice=square` to the link to answer in advance. It isn't stored in the browser until you click **Click to Save Locally** in the save status and confirm **Save to Browser** in *Save this design to your browser?*. To download a copy instead, use the Save menu exports.

## Icon Rail

The narrow column on the far left opens side panels:

| Icon | Panel |
| --- | --- |
| Pull-request arrow | **Source Control** (GitHub files, changes, and history; see [Saving And GitHub](/docs/guide/saving-github)) |
| Blocks | **Plugins** (see [Plugins For Users](/docs/guide/plugins-for-users)) |
| Stacked boxes | **Assembly**: the Parts in the design and their instances (see [Several Parts](#several-parts)) |
| Plugin icons | Panels added by enabled plugins, such as [Script Lab](/docs/guide/script-lab) |

Click an active icon again to close its panel.

### Several Parts

A design can hold several **Parts**, each designed and folded on its own. The **Assembly** panel lists them with their instances (placements in 3D): click a Part to edit it, start a new assembly file with **New assembly** (it offers to link the current design first), link a read-only Part from another design with **Link Part**, or add an editable Part with **New Part in this design**. The button at the top shows whichever of the first two fits the design; the arrow next to it holds the rest. With more than one Part, a bar above the strand view shows the design, the active Part and the active region; click the Part name to switch Parts. See [Assemblies And Parts](/docs/guide/assemblies) for the whole story: instances, placing them in 3D, linked Parts and exports.

## Viewer Toolbar

The toolbar row below the top toolbar belongs to whichever viewer you last worked in. A badge on its left names that viewer. When the left pane is active, a **Plane / 3D** toggle switches it between the plane view and the 3D view. If a toolbar is too wide for its pane, its edge fades where buttons are cut off; scroll it sideways with the mouse wheel or a trackpad.

### Strand view toolbar

**Reset view** (arrows pointing inward) returns the strand view to its default zoom, scrolled to the top of the active region. **Fit** (a framed square) brings the selection into view, zooming out only if it does not fit at the current zoom; with nothing selected, it zooms out to show every helix.

**Mode** holds the tools: **Pan**, **Select**, **Draw strands**, **Break strand**, **Skip bases**, **Insert bases**, **Paint oligo**, **Apply modification**, **Assign sequence**, and **Split region**. See [Editing Tools](/docs/guide/editing-tools).

**View:**

| Control | What it does |
| --- | --- |
| **S** badge | Scaffold sequence indicator: green when every scaffold's sequence is applied and current, red when it needs re-applying. Click it to toggle the **scaffold** highlight. See [Editing Tools](/docs/guide/editing-tools#scaffold-sequence-indicator). |
| **Highlight strands** (highlighter) | Highlight and Warnings menu (see [Selection](/docs/guide/selection#highlighting-and-hiding)) |
| **Hide strands** (crossed eye) | Hide all crossovers, only unconstrained crossovers, or sequence. Hidden crossovers leave [labeled marks](/docs/guide/selection#highlighting-and-hiding) |
| **Circular Scaffold Map** | Opens the [Circular Scaffold Map](#circular-scaffold-map) panel. Disabled until an oligo is marked as scaffold. |
| **Sticky Ends** (magnet) | Opens the [Sticky Ends](#sticky-ends) panel and turns on the **sticky end matches** highlight |
| **Show / Hide RBS blocks** | Shades the rigid blocks that [rigid-body simulation](/docs/guide/simulation-export) treats as single bodies |
| **PNG** | Downloads the strand view as a PNG image |
| **SVG** | Downloads the strand view as an SVG, including sequences |

**Edit**. The first group acts on the current strand selection:

| Control | What it does |
| --- | --- |
| **Align free ends left** | Moves the selected free ends to the leftmost selected position |
| **Justify selected segment ends** | Aligns the left ends of two or more selected segments to the leftmost one and their right ends to the rightmost one |
| **Align free ends right** | Moves the selected free ends to the rightmost selected position |
| **Delete selection** (trash) | Same as `Delete` / `Backspace` |
| **Duplicate selected oligos** | See [Duplicates And Repeat Groups](/docs/guide/duplicates-repeat-groups) |
| **Duplicate as linked mirror copies** | See [Duplicates And Repeat Groups](/docs/guide/duplicates-repeat-groups#mirror-copies) |

The align buttons work in the **Select** tool and move **free ends only** (never ends joined to a crossover). They're enabled only when the move is possible for every selected end at once, and the whole alignment is one undo step. See [Aligning ends](/docs/guide/selection#aligning-ends) for which ends move and a worked example.

The second **Edit** group sets the helix length of the active region (its name shows in each button's tooltip):

| Control | What it does |
| --- | --- |
| **Trim unused length** | Shortens the active region to the smallest length that still fits its strands, rounded up to the lattice step (21 bp honeycomb, 32 bp square), and never below two steps |
| **# bps** field | Number of base pairs to add (steps by the lattice step) |
| **Extend region length** | Adds that many base pairs to every helix in the active region |

On the right, *press ? for help* is a reminder of the workspace help (shortcuts plus an explanation of each control).

### Plane view toolbar

| Control | What it does |
| --- | --- |
| **Reset view** | Fits the plane view back to its default zoom |
| **Fit to helices** | Freeform only: zooms and pans so every helix of the region is in view. Zoomed far out, helix numbers and strand end markers are hidden; zoom in to drag ends |
| **Mode** | **Pan**, **Select**, **Draw** (see [Views And Regions](/docs/guide/views)). **Draw** is disabled in wireframe regions |
| **Delete selected helices** | Deletes the selected helices; in lattice regions only empty ones are removed. In wireframe regions the plane view only selects, so the Edit buttons are replaced by a note pointing to the Select panel |
| **Distribute in a circle** | Freeform only: spaces three or more selected perpendicular helices evenly on a circle around their centre, keeping their order and roll |
| **Distribute in a circle, facing the centre** | Same, and rolls each helix so roll 0 points at the centre |
| **Export as image** | Downloads the plane view as a PNG image |

### 3D view toolbar

| Control | What it does |
| --- | --- |
| **Reset camera to default 3D view** | Resets the 3D camera |
| **3D Overlay** | Switches the tool panel between **3D View Inspector** and **3D Overlays** (see [3D Overlays](/docs/guide/3d-overlays)) |
| **Replay oxDNA** | Switches the tool panel to **oxDNA Replay**, which plays back a trajectory simulated from this design's oxDNA export (see [Simulation And Export](/docs/guide/simulation-export#replaying-an-oxdna-trajectory)) |
| **Mesh** | Wireframe regions only: switches the tool panel to **Reference Mesh** (see [Wireframe Designs](/docs/guide/wireframe#manage-the-mesh)) |
| **Mode** | **Pan**, **Select**, **Draw**. In the 3D view, **Select** lets a click on a strand, crossover or oligo select it in the strand viewer, which scrolls to it, and Shift-drag adds everything in a box; dragging still rotates. See [Select in 3D](/docs/guide/views#select-in-3d) |
| **View** toggles | **Helix grid** (`g`), **NT model** (`e`), **Cross-section cursor** (`c`, unavailable while the NT model is shown), **Coordinate axis**, **Base planes** (`f`), **Overlaps** (marks where regions or instances run into each other; click the summary at the bottom of the view for the **Overlaps** panel, see [Checking Overlaps in 3D](/docs/guide/views#checking-overlaps-in-3d)), **Other Parts solid** (assemblies only; other Parts are see-through otherwise) |
| **Selection: show only selected strands** | Limits the 3D view to the strands selected in the strand viewer |
| **Lock current selection** | Freezes that filter on the current selection, so you can keep selecting in the strand viewer without changing the 3D view |
| **Relax** / **Re-relax** / **Stop** | Runs, re-runs (after topology changes), or stops the rigid-body simulation (RBS) that relaxes the design |
| **Relaxed layout** toggle | Switches between the lattice layout and the relaxed (simulated) layout |
| **Crossover stress** toggle | Colors crossovers by strain |
| **Clear relaxed layout** | Discards the simulation result |
| **Params** | Simulation settings: **Spring k**, **Repulsion C**, **Friction**, **Steps**, **Collisions** |
| **Export** | **Image**, **GLB**, **oxDNA**, **mrDNA**, plus **Include mirror copies** for oxDNA / mrDNA |
| **Performance stats** (bar chart) | Shows rendering statistics |

Status chips at the right edge show *Simulation running*, *Relaxed layout stale*, *Plane selected*, and, after a run, the block count and RMS error.

When a design has **no assigned sequence**, oxDNA export first opens **No Sequence Data**: unassigned double-stranded positions are filled with random complementary bases, and you choose the base for single-stranded positions (**T** by default, or **A**, **C**, **G**, **Random**), then click **Export**.

See [Simulation And Export](/docs/guide/simulation-export) for the workflows.

The **view cube** in the top-right corner of the 3D view (not on the toolbar) turns the camera to a face, edge or corner when clicked. See [Views](/docs/guide/views).

## Tool Panel

A floating panel on the right shows the options of the current tool or view. Its heading names it: **Selection Tool**, **Paint Tool**, **Modification Tool**, **Sequence Tool**, **Skip Tool**, **Insert Tool**, **New Region**, **Circular Scaffold Map**, **Sticky Ends**, **3D View Inspector**, **3D Overlays**, **Overlaps**, **oxDNA Replay**, or **Reference Mesh**.

- **Drag** the heading to move the panel between the top and bottom of the window, or **double-click** it to flip position.
- The **›** button collapses it to a small tab; **‹** expands it again.

The per-tool panels are described on [Editing Tools](/docs/guide/editing-tools) and [Selection](/docs/guide/selection). The view panels are below.

### Circular Scaffold Map

A QC view of how staples bind the scaffold (explained in [Selection And Highlighting](/docs/guide/selection#circular-scaffold-map)). Draws each scaffold as a circle, with every staple as an arc or chord between the scaffold positions it binds, a radial bar per double-stranded segment (height = segment length), and histograms of **segment length** and **crossover span**.

| Control | What it does |
| --- | --- |
| **Zoom out** / **Zoom in** / **Reset zoom** | Zoom the map (or `Ctrl/Cmd` + scroll wheel) |
| Click a staple | Selects that oligo in the strand viewer; hovering emphasizes it on the map |
| **Render as a full circle** | For a linear or broken scaffold, draws it as a closed circle (click again to revert) |
| Histogram **bin size (nt)** | Groups lengths into bins |
| Histogram **max count shown** | Caps the y-axis so small bars stay visible; reset returns to auto-scale |
| **Download SVG** | Downloads the map |
| **Copy histogram data** | Copies the histogram values as tab-separated text, ready to paste into a spreadsheet |

### Sticky Ends

Complementary single-stranded stretches, in this Part or between Parts (explained in [Assemblies](/docs/guide/assemblies#sticky-ends)). It stays open over the 3D panels; close it with **×** in its heading.

| Control | What it does |
| --- | --- |
| **Shortest match** | The fewest bases a match needs, 5 to 40 nt |
| **Show in the views** | Colors the matches in the strand and 3D views (the **sticky end matches** highlight) |
| **One line per instance** | Shown when a Part is placed more than once. Off (default): a 3D line between every pair of instances that could bind. On: one line from each instance to the nearest instance of its partner |
| **New** | Matches not yet paired or ignored. Hover to emphasize one in both views; click to show it in the strand view, switching Part if needed |
| **Pair** (chain link) / **Ignore** (crossed eye) | Saves a new match as paired (checked by the design checks) or ignored (hidden from the views). Undoable |
| **Paired** | Saved pairs with how they stand now; **Unpair** returns one to **New**. A linked Part's own pairs show a link icon instead: change them in the source design |
| **Ignored** | Ignored matches; **Stop ignoring** returns one to **New** |

### 3D View Inspector

| Section | Controls |
| --- | --- |
| **Select in 3D** | Shown in Select mode: the scaffold / staple and crossover / segment / oligo filters a click uses, and **Select all with** (same color or length). Shared with the strand viewer's Select panel; ends are greyed out |
| **Regions** | Each region's plane color, name, and helix count; the eye button [hides or shows it in 3D](/docs/guide/views#hiding-regions-in-3d) |
| **Planes** | **Show / Hide** the design planes in 3D. While shown: name and ID of the plane you clicked; **Rotate** / **Move** gizmo mode; origin and normal; **Add Plane**; **Remove Plane** (only for a plane no region uses, and never the last plane) |
| **Simulation Diagnostics** | After a run: blocks, constraints, RMS error, and max overlap |

See [Views And Regions](/docs/guide/views#plane-gizmo) for plane editing.

## Strand View: Rows And Context Menu

- **Region header**: click to make the region active; double-click to collapse or expand it. The **plane icon** on the header switches the left pane to 3D, shows the planes, and frames that region's plane. The active header's **up / down arrows** move the region one place in the strand view's region order.
- **VH tag** (left edge of each row): drag to reorder helices within the region.
- **Cross-region arrows** mark connections that continue in another region.
- The **status bar** at the bottom right shows details of whatever is under the pointer.

**Right-click** in the strand view opens a context menu:

| On | Items |
| --- | --- |
| An oligo or segment | **Set as Scaffold** / **Set as Staple**, **Delete Oligo** |
| A segment | also **Delete Segment**, **Copy Segment Sequence** |
| An oligo | also **Copy Oligo Sequence** |

The copy items are disabled when there's no sequence. **Set as Scaffold** is how you mark the scaffold explicitly (see [Mental Model](/docs/guide/mental-model#explicit-scaffold)).

![Strand view context menu with Set as Scaffold, Delete Oligo, Delete Segment, Copy Segment Sequence and Properties](/screenshots/guide/mental-model/02-scaffold-context-menu.webp)

*The context menu on a segment.*

<Callout type="limit">

The **Properties** item, and the **Paste** and **Export as SVG** items on empty space, are placeholders and don't do anything yet. Use the toolbar **SVG** button to export.

</Callout>

## Status Bar

The strip along the bottom of the editor. It is blue, or teal for an assembly file (every Part linked from another design), which then reads **Assembly file** first; click that to open the Assembly panel. On the left, where the design is kept and how it stands:

- For a GitHub file: the **branch**, the **repository and file path**, and the short **commit ID**. Then its sync state:
  - *Saved in browser · not committed* (amber dot): your changes are safe in this browser but not on GitHub yet. Commit to save them there. While a browser save is still pending it reads *Not committed*.
  - *↓ Newer version on GitHub*: GitHub has commits newer than your copy.
  - *? GitHub not checked*: Foldnano couldn't check GitHub for newer changes (for example while offline). It checks again by itself when you're back online or return to the tab, or click it to try now. Committing still checks, and shows the conflict options if the file changed.
- For any other design (made here or opened from a file): *Saved in this browser*.
- **Backups**, with how many this design has. Click it to open them (see [Saving And GitHub](/docs/guide/saving-github#backups)).
- With a repository connected and a design that isn't in it, the repository and branch, dimmed, marked *(not in repo)*.

On the right, the **active region** marked "(active)" (it changes when you click in another region), then what is under the pointer in the strand view (helix, base pair, oligo).

At the far right, the **bell** lists recent notifications from this tab, newest first, so a message that disappeared can be read again. It keeps errors, warnings and the results of operations such as commits, pulls and plugin installs; repeated messages are merged into one entry. An amber dot means a warning or error arrived since you last looked. **Error Log** in its header opens the saved error log, and error entries have a **Details** link to their entry in it. The list is cleared when you reload the page.

## Read-Only Tabs

If the same document is open in another tab, this tab shows *This file is open in another tab. Editing is disabled.* with a **Take back control** button. Only **Pan** stays available until you take control; plugins can still run, but their results can't be applied (see [Saving And GitHub](/docs/guide/saving-github#multi-tab-protection)).

## Error Log

**Error Log** in the header of the notifications list (the bell in the status bar), or in the **?** Help menu, opens the error log: errors from this browser kept locally for troubleshooting. It holds up to 50 entries from the last 30 days; older ones are removed automatically. Each entry can be copied as JSON, or use **Copy all as JSON** to include them in a bug report. Errors nobody expected, such as a crash in a canvas tool, are recorded automatically. When the same error happens again, its entry shows a count (×3) instead of filling the log. Errors from a plugin's own code appear on that plugin's row in the Plugin panel, not here. **Clear** empties the log. Error notifications also offer a **View Details** link that jumps to the entry. Actions the editor refuses on purpose, such as a crossover from a segment onto itself, show only a warning and are not logged here.
