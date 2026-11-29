---
covers:
  - src/lib/components/help/**
  - src/lib/components/Editor/StrandView/strandCanvasHelp*.ts
  - src/lib/server/workspaceHelp.ts
  - src/lib/remote/workspaceHelp.remote.ts
---

# Workspace Help (`?` overlay)

Pressing `?` in the editor toggles the workspace help (**Workspace help** in the top toolbar's Help
menu, which also links to the docs site, opens it): key badges on controls, pinned captions on
panes and panels, a hover card with a short explanation for any registered control, and the
keyboard-shortcut reference card. It is the app's main onboarding surface (the plane view's gesture
hint is the other); there is no step-by-step tour, because most users are repeat professionals and
a layer they open themselves never has to be skipped.

## How it works

- **Components declare their own help.** A control or panel adds `{@attach help({...})}` (entry
  point `help()` in `src/lib/components/help/help.ts`). The attachment only registers the element
  and its `HelpSpec` in the module-level `helpRegistry`, and unregisters on unmount. It renders
  nothing and does not read `showShortcuts`, so it can stay on every control permanently.
- **One layer renders everything.** `WorkspaceHelp.svelte` is mounted by `Editor.svelte` while
  `editorViewContext.showShortcuts` is true. It measures registered elements every animation frame
  (panes resize, panels fly in, toolbars scroll) and only reassigns state when a box moved.
- **What is on screen decides what is explained.** Because registration follows mount/unmount, the
  start screen shows start-screen help, clicking a region kind makes the New Region panel's help
  appear while the overlay stays open, and so on. The overlay's dim layer is `pointer-events-none`,
  so users can keep working with it open.
- **Areas vs controls.** `area: true` entries (panes, panels, the start-screen groups) get a pinned
  caption and a dashed outline of the area; everything else gets a key badge (if `key`) and a hover
  card. The hover card picks the smallest registered control under the pointer. Titles fall back
  to the element's `title` / `aria-label`.
- **Notes never overlap.** `placeNotes()` (`helpLayout.ts`, pure and unit-tested) lays out every
  caption after its size is measured: it starts at the preferred `placement`, slides along that
  side or tries another until clear of earlier notes, the pinned cards (shortcut card,
  exit pill) and every visible hoverable control, so a caption never hides the buttons under it
  (the sidebar's "Side panels" caption used to cover the Script Lab toolbar). The hover card is placed last so hovering never moves captions. A note that
  ends up away from its target gets a dashed leader line (`leaderLine()`) back to it.
- **Shortcut card** (`ShortcutCard.svelte`) is collapsed by default to leave room for notes; its
  expanded state is remembered for the session. Its Strand View (arrow-key pan), Strand View
  Mouse and Selection Filters sections show only while the strand pane is active, matching where
  those keys work. The Mouse rows also follow the editor mode (Shift+click and header
  double-click in Select, double-click to remove in Skip/Insert), because canvas gestures have no
  control to hang a hover card on. A Plane View Mouse section does the same in Draw and Select
  while the plane pane is active, and the Plane view caption names the region kind's creation
  gesture. For a region with `supportsPlaneViewEditing` false (wireframes) both switch to the
  select-only behaviour: the caption and the toolbar note share `VIEW_ONLY_PLANE_HELP`
  (`HelixView/utils.ts`), and the Mouse section lists only the Select gestures. Outside this overlay, `PlaneViewer` shows its own hint for those gestures
  (`editor-helix-viewer.md` § Gesture hint).
- **Visibility.** Non-area controls are shown only if `elementFromPoint` at their centre lands
  inside them, which hides controls clipped by scrolling toolbars or covered by floating panels.
  A disabled control is `pointer-events: none`, so for it a hit on its direct parent also counts;
  otherwise buttons like **Stop** before a run would have no hover card.
  The hit test skips the overlay's own notes (`elementsFromPoint`, first hit outside the layer).
  Counting them makes visibility depend on note placement, which depends on visibility: captions
  snapped back over toolbars and the hover card flickered on and off over its own control.
  Hover tooltips (`data-slot="tooltip-content"` and their bits-ui floating wrapper) are skipped
  for the same reason; menus and popovers still count, since they really cover controls.
- **Root filter.** The registry is module-level because attachments run after component init, where
  `getContext` is unavailable. `WorkspaceHelp` only shows entries inside its `root` element, so
  editor components reused elsewhere (docs tutorial) never leak into the editor's overlay.
- **Side panels.** Source Control and Plugins each have one area caption on their body and hover
  cards on their controls. The sidebar strip itself is a plain hover card, not an area caption:
  as a caption it sat on top of whichever panel was open, and the panel contents matter more.
- **Code-editor panels** (Script Lab and other `codeEditor` plugins) register their panes and
  toolbar in `PluginCodeEditorShell`; the shortcut card adds a Script Editor section while such a
  panel is open and docked. A popped-out editor window gets no overlay.
- **Mode descriptions** reuse `MODE_TUTORIAL_INFO` from the docs tutorial data, so the mode buttons
  and the docs describe modes with the same text.

## Canvas anchors

Konva and Three.js objects are not DOM, so `help()` cannot attach to them. A canvas registers
`CanvasHelpAnchor`s instead (`registerCanvasHelp()` in `help.ts`): a host element plus a
`getRect()` that returns the object's viewport box. `WorkspaceHelp` measures them in the same
frame loop and always shows them as pinned captions (`below` by default, never `inside`, since the
object is an obstacle other captions keep off). An anchor is shown only when its box is inside the
host and the hit test at its centre lands in the host, so a floating panel over the canvas hides it.

The strand viewer (`registerStrandCanvasHelp()`) registers exactly three: the first region header
in view, its plane icon and the first helix tag. It does so from an `$effect` only while help is
open and the mode is Select (the only mode those gestures work in).

Help is optional, so canvas anchors are built never to cost the editor anything on large designs:

- Nothing registers while help is closed.
- A canvas registers a fixed number of anchors (one per kind of object), never one per helix or
  region; the overlay also caps canvas notes at `MAX_CANVAS_HELP_NOTES`.
- `getRect()` runs every frame, so it must be constant-time: the strand viewer finds the row at
  the viewport top by arithmetic (`getRowIdxByY`) and scans at most `MAX_SCANNED_ROWS` rows
  from there. `strandCanvasHelp.spec.ts` checks this on a 10,000-helix layout.
- An anchor whose `getRect()` throws is logged and dropped, not rethrown into the frame loop.

## Exit pill

Clicks pass through the overlay to the editor, so clicking never closes it. The pill with a
**Close (Esc)** button is the overlay's only close control besides `?` / `Esc`, so it is always
shown: at the top as the welcome on the first visit, otherwise compact at the bottom center,
clear of the top toolbar. Don't remove it or make it conditional.

## First visit

`+layout.server.ts` exposes `workspaceHelpSeen` (cookie `foldnano_workspace_help`, versioned by
`WORKSPACE_HELP_VERSION`). When it is false, `Editor.svelte` opens the help once the document has
loaded, in a first-visit variant with a
lighter dim and the exit pill at the top as a "Welcome" message. Closing it by any means calls the
`markWorkspaceHelpSeen` remote command. Bump `WORKSPACE_HELP_VERSION` only when the content changes
enough that returning users should see it open once more. Closing the first-visit help also marks
every announcement and What's New entry as seen (`whats-new.md` § Announcements), since a new
user never knew the old behaviour.

## Writing help text

- A title and at most two short sentences; link the guide page with `doc` (a `GuideSlug`) for
  anything longer.
- Set `newVsCadnano` where Foldnano behaves differently from cadnano (regions, movable planes,
  linked mirror copies); it renders a badge.
- Canvas contents (Konva strand view, Three.js scene) are not DOM: give the pane an area caption,
  list gestures that work anywhere in the shortcut card, and use a canvas anchor only for a
  visible landmark whose gesture can't be guessed (see Canvas anchors).

## Support pill

A small pill links `/support` ("Using Foldnano in your research? Support Foldnano", styled like the exit pill), on every open,
the first-visit welcome included. It is its own pinned element, kept out of the exit pill so that
one stays short: bottom centre while the welcome sits at the top, bottom right otherwise (the
exit pill takes the centre; the corner is where the privacy notice sits on a first visit). Like
the other pinned cards it is a `fixedObstacles` entry, so notes flow around it. See
`support-and-reach.md`.

## Boundaries / Don'ts

- **Don't render from the attachment.** Keep `help()` registration-only; all drawing belongs in
  `WorkspaceHelp.svelte`.
- **Don't gate the first-visit help on other notices.** It used to wait for the privacy notice,
  which tied the two together; the privacy notice now sits bottom-right above the overlay
  (`z-[999]`) so both can show at once.
- **Don't add a second first-visit flag** (IndexedDB, `localStorage`). The cookie is server-read so
  the decision is known before the editor mounts, and it is listed on `/privacy`.
- **Don't register a canvas anchor per object** (every helix, every region) or one whose
  `getRect()` walks the design. One anchor per kind of object, constant-time measurement.
- **Don't fold the support link back into the exit pill.** The pill is the way out and must stay
  short; the ask has its own pinned element.
- **Don't wrap controls in a help component.** Wrappers break toggle groups, button groups and
  pane layouts; the attachment adds no DOM.
