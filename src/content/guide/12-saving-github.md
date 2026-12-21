---
title: Saving And GitHub
description: IndexedDB, autosave, saved documents, GitHub connection, files, branches, staging, commits, conflicts, and backups
category: guide
order: 12
slug: saving-github
---

<script>
	import GitHubLocalFirstDiagram from '$lib/components/docs/tutorial/GitHubLocalFirstDiagram.svelte';
	import Callout from '$lib/components/docs/Callout.svelte';
</script>

# Saving And GitHub

Foldnano is **local-first**. Every edit lands in the browser working copy first. Only *you*, explicitly, move a design to a file or to GitHub; nothing is published automatically. Understanding this flow is the difference between never losing work and being surprised by a cleared cache.

<GitHubLocalFirstDiagram />

Export fallback: edit commands update the browser working copy; autosave writes IndexedDB; GitHub changes happen only after explicit stage and commit actions.

## The Three Durability Levels

| Level | Where it lives | Survives… | Created by |
| --- | --- | --- | --- |
| Working copy | Browser IndexedDB | Reloads, restarts | Autosave + manual Save |
| File backup | Your disk | Browser data being cleared | **Download as Foldnano JSON** (`.fn.json`) |
| GitHub commit | Remote repo | Anything local | Stage, Commit |

<Callout type="warning">

For anything you care about, keep it at **at least level 2** (a downloaded `.fn.json`), because level 1 alone can be wiped by clearing browser data.

</Callout>

## Browser Storage

Local documents are stored in **IndexedDB** (not `localStorage`). This is what makes the editor work with no backend server, but it also means **clearing browser data can delete your local documents.** See the [privacy page](/privacy) for everything Foldnano stores and which services your browser contacts.

Backups for important work:

- download a **`.fn.json`** (the download arrow next to Save, or Save menu → *Download as Foldnano JSON*), or every saved design at once with **Download All** on the Saved Documents page,
- connect GitHub and commit the file,
- keep a copy of any exported simulation files you'll need.

Opening a `.fn.json` that is already saved in this browser (for example one you downloaded earlier) lets you choose **Open as copy** or **Replace**. Replace keeps the saved version in **Backups**. The dialog also compares the file with the saved design:

- **Same content**: the file matches what is saved in your browser.
- **Older** or **newer**: a file downloaded from Foldnano records when it was downloaded, so Foldnano can tell which version came later. If the file is older, Replace reads **Replace newer browser version**, since replacing would undo the later work. Offline, the times come from your computer's clock and the dialog says the file *seems* older or newer.
- **Changed outside Foldnano**: the file was edited after it was downloaded, so its download time no longer says how old its content is. If the dialog adds that Foldnano ignores those changes, the edits don't reach the design when it opens. For example, a segment stores its bases twice, in `slots` and in `sequence`, and when the two disagree Foldnano uses `sequence` (see [File Format](/docs/contributors/file-format)), so a base changed only in `slots` is dropped.
- **Matches your backup from …**: the file has the same content as one of the design's backups.

Files from older releases, from other tools, or saved from GitHub only say whether the content differs. If the name of an opened file is already taken, the design opens as `Name (2)` and a message says so.

To get back to a design you worked on in this browser, click the **⌄** next to **Open**: it lists your five most recently changed designs, and **All Saved Documents…** opens the full list. **View Saved Documents** in the Save menu goes to the same page.

![Save menu with 'View Saved Documents' highlighted](/screenshots/guide/saving-and-github/01-where-is-saved-documents.webp)

*Save menu with 'View Saved Documents' highlighted.*

![Saved Documents panel listing local IndexedDB documents](/screenshots/guide/saving-and-github/02-save-documents-panel.webp)

*Saved Documents panel listing local IndexedDB documents.*

A design has a single name: the document name in the toolbar. For a design saved as a file (on GitHub or as a local-only file in a repository), it is the file name without `.fn.json`, and renaming one renames the other. A name can use letters, numbers, spaces, hyphens, underscores, dots, and parentheses, up to 100 characters. Leave out the extension: typing `box.fn.json` gives the name `box`, and a name ending in `.fn` is refused, since the file would be saved as `box.fn.fn.json`. Two files in one folder can't share a name, even with different capitals, and Foldnano tells you when another saved design already has the name you picked.

**Untitled Document** is the name of the empty workspace that **New** gives you, so you can drop in a design file or a plugin there without saving anything. Once you start building (add a region, load a cadnano file as a region, or run a plugin that creates one), Foldnano asks you to name the design, and saves it from then on. A design saved as **Untitled Document** by an older version asks for a name when you open it. Every export is named after it too, for example `My design.cadnano.json`, `My design_route.svg`, or the oxDNA and CSV files.

The **Saved Documents** page (`/toc`) lists every document in this browser. Each card has **Open**, **View Oligos** (the [Oligo Report](/docs/guide/oligo-report)), and **Delete**; **New Document** starts a fresh one. **Download All** saves every design in this browser as one `.zip` with a `.fn.json` file per design, which you can unzip and open one at a time. A separate **Download Saved Designs** page (`/toc/download`) shows the same list with only download buttons, one per design plus **Download All**. It holds what is saved, so give an open editor tab a moment to save its latest edits first. Above the list you can sort by last modified or by name, show only **Local** or **GitHub** documents, and switch to a compact table view. Your choice is saved in the page address, so it survives a reload or a bookmark. The editor's save status next to the document name shows whether the latest edits are stored (see [Interface Reference](/docs/guide/interface-reference#save-status)).

### How Foldnano tells designs apart

A design is named after its file, so the name isn't stored inside the `.fn.json`: rename the file and the design opens under the new name.

What stays the same is the **design ID**, stored inside the `.fn.json`. The toolbar shows its first eight characters next to the document name, for example `#3f9a1c2e`, and so do the Saved Documents page and the dialogs that ask about a design you already have. Hover over it for an explanation, or click it to copy the full ID. The ID, not the name, is how Foldnano knows two files are the same design: a downloaded file keeps the ID, so renaming the file on your disk doesn't make it a separate design, and opening it again asks whether to open it as a copy or replace the saved one.

To start a separate design from this one, use **Save as a copy**, either from the Save menu or with the button that appears while you edit the document name. The copy gets its own ID and the name you give it, and the original stays as it is. For a design in a repository, the copy is a new uncommitted file in the same folder.

## Autosave

Autosave writes the current working copy to IndexedDB **when you pause after an edit** (about two seconds with no editing, dragging, scrolling or typing). While you keep working without a pause, it still saves at least once a minute. It does **not** download a file, push to GitHub, or create a commit. It only refreshes the level-1 working copy.

Foldnano also saves when you switch to another tab or window. If you try to close the tab while edits are still unsaved, the browser asks you to confirm.

### When saving fails

If the browser refuses to store the design (for example because storage is full or blocked in a private window), the save status turns red and a banner appears at the top of the editor:

- **Retry** tries to save again.
- **Download .json** downloads the current design as a `.fn.json` file, so your work is safe even if browser storage keeps failing.

Foldnano retries once on its own after a few seconds and keeps retrying while you edit, but download a copy if the banner stays.

### Persistent storage

Browsers may clear a site's storage when disk space runs low. After your first save, Foldnano asks the browser to keep its storage persistent. Some browsers (Firefox) show a permission prompt for this; allowing it protects your local designs. The storage-info icon next to the save status tells you whether the browser has agreed.

## GitHub Connection

Use the GitHub panel to connect an account and choose a repository. **All GitHub API calls go through Foldnano's own server routes**, and the OAuth token stays in an httpOnly cookie, so browser/client code never reads it directly.

Common workflow:

1. **Connect** to GitHub (top toolbar **GitHub** button, or **Connect to GitHub** in the Source Control panel).
2. **Set up a repository**: choose the repository and branch.
3. **Create or open** a design file in the **Files** tab, or publish the open design with **Save to GitHub Repo**.
4. Edit. Changed files show up in the **Changes** tab.
5. **Stage** the files and **Commit** with a clear message. The commit is written straight to the branch on GitHub; there's no separate push step.

The Source Control panel opens from the icon rail on the left (pull-request icon), from your avatar in the top toolbar, or from the **Commit** button that appears in the top toolbar for GitHub files.

### When your GitHub session expires

GitHub sign-ins don't last forever. Foldnano renews yours in the background when it can. When it can't, a banner says *Your GitHub session has expired*; your design is still saved in this browser, and nothing is lost. Click **Sign in again**: after signing in you come back to the same design, and anything you hadn't committed yet is still marked as uncommitted, ready to commit.

<Callout type="tip">

New to Git? Read GitHub's [Git Handbook](https://guides.github.com/introduction/git-handbook/) before using branches and commits in shared repositories.

</Callout>

![GitHub panel, Files tab, showing the connected account and selected repo/folder](/screenshots/guide/saving-and-github/03-github-selected-repo.webp)

*GitHub panel, Files tab, showing the connected account and selected repo/folder.*

![GitHub panel with the repository connected and the branch selector dropdown open](/screenshots/guide/saving-and-github/04-github-branch-selector.webp)

*GitHub panel with the repository connected and the branch selector open.*

![GitHub panel, Changes tab, showing the stage/commit controls](/screenshots/guide/saving-and-github/06-github-stage-changes-commit-controlpanel.webp)

*GitHub panel, Changes tab, showing the stage/commit controls.*

### Setting up a repository

After connecting, **Setup Repository** opens **Connect a GitHub Repository**. Search your repositories, pick a **Branch**, and click **Connect**. If a private repository is missing from the list, use **Install or configure app access →** to grant Foldnano access to it.

The panel header then shows three buttons: **Pull latest from GitHub** (for the open file), **Refresh file tree**, and **Disconnect repository**.

### Files tab

The Files tab shows the repository's design files (`.json`). Click a file to open it. A file marked as cached locally has no unsaved changes. Foldnano recognises a design by an ID stored inside the file, not by its name, and a file in the repository always keeps its ID, because other people's browsers know it by that ID. Opening a file can therefore ask first:

- **Same design as one saved only in this browser** (for example one you downloaded and later uploaded to the repository yourself): **Open as copy** keeps both, and the design in your browser moves to a new ID; **Replace** puts the file's content in it, and the replaced version stays in **Backups**.
- **Same design ID as another file in the repository** (for example a file someone copied outside Foldnano): you can only **Save as a copy** with a new name. The copy is a new, uncommitted file in the same folder with its own ID, and both files on GitHub stay as they are for anyone else using them.

If someone gave a file a new ID on GitHub, your copy in this browser follows it the next time you pull, so it stays linked to the file.

- **New design file** (file-plus icon) opens **New Design File**: choose a **Folder**, enter a **File name** (`.fn.json` is added), and click **Create & Open**. The file exists only in this browser until you commit it.
- Opening a cadnano `.json` asks **Open as Foldnano document?**: a new `.fn.json` is created in the same folder for your edits, and the original stays unchanged.
- **Right-click** for more actions:

| On | Actions |
| --- | --- |
| A file | **Open**, **Rename**, **Copy path**, **Download**, **Delete** |
| A folder | **New design here**, **New folder**, **Delete folder** |
| Empty space | **New design**, **New folder** |

**Delete** doesn't remove the file from GitHub immediately. It is **staged for deletion** and removed when you commit. If the file has uncommitted local changes, you're first offered to commit them so they stay in the history.

A banner at the top of the tab warns when the open file is out of sync:

| Banner | Options |
| --- | --- |
| `GitHub has newer changes.` | **Pull** |
| `Diverged — local and remote have both changed.` | **Review changes** (open the diff), **Commit local**, or **Discard & pull** |

### Saving an existing design to GitHub

Save menu → **Save to GitHub Repo** opens **Save to GitHub** for a design that isn't on GitHub yet: choose a **Folder**, **File name**, and **Commit message**, then **Publish**. Check whether the repository is private or public before publishing sensitive designs. For a design that's already on GitHub, the same menu item opens the Changes tab instead.

### Creating a design outside the repository

With a repository connected, **New** in the top toolbar offers two choices. **New File in** *your repository* opens the **New Design File** dialog described above. **Local-Only Design** creates a design that stays out of the repository's Files and Changes tabs and is listed on the Saved Documents page. You can still publish it later with **Save to GitHub Repo**.

Renaming a GitHub file with the document name field asks you to confirm **Rename & Commit**, since the rename is committed right away. Commit or discard pending changes first; a file with uncommitted changes can't be renamed, from the toolbar or the Files tab.

### Changes tab

The Changes tab (with a count badge) lists modified, new, and deleted files in two groups:

- **Changes**: click **+** to stage a file, or **Stage all**.
- **Staged**: click **−** to unstage, or **Unstage all**.

Click a file to see its diff. Right-click a file for **Discard changes** (your local version becomes a [backup](#backups), but only the last 5 are kept, so download it if you may need it) or, for a staged deletion, **Undo staged deletion**. Discarding a new, never-committed file deletes it permanently.

Below the lists, enter a **Commit message** and click **Commit**. Each staged file becomes its own commit, so if some files can't be committed (for example because they changed on GitHub), the rest still go through; a message lists which files were left and why, and they stay in **Changes** with your message kept for another try. The current **Branch** is shown; when you're committing straight to `main` or `master` a warning appears, with **New branch** to create and switch to a branch first.

### Assemblies with linked Parts

An assembly saves a copy of each [linked Part](/docs/guide/assemblies#linked-parts), so it opens anywhere. Others can follow its links only when the source designs are files in the same repository, since a design from the repository is linked by its path. When you commit or publish an assembly with sources kept only in this browser, or from another repository, a warning lists them. Either publish those sources to this repository and choose **Update from source** in the Assembly panel (the link then uses the repository path), or click **Embed copies (break links)**.

Links never read files from GitHub; they follow the source as it is in this browser. To bring in a newer version of a source, open it and pull it first, then update the link.

### Graph tab

The Graph tab shows the commit history as a graph, with uncommitted local changes at the top. Click a branch label to switch to that branch, **+** to create a new branch, **Load more** for older commits, and **Refresh** to update.

![GitHub panel Graph tab showing 14 commits as a branch graph, with colored branch labels such as main, docs/update-readme and experiment/higher-density-lattice](/screenshots/guide/saving-and-github/05-github-commit-control-graph.webp)

*The Graph tab: branch labels on the commit graph; click one to switch to that branch.*

## Branches, Stage, Commit

- A **branch** is a line of work.
- **Staging** prepares the current file content to be committed.
- A **commit** records an explicit, message-tagged snapshot.

<Callout type="note">

**Autosave never means auto-commit.** Foldnano will not silently publish local browser changes to GitHub; the stage and commit steps are always explicit.

</Callout>

## Pull, Overwrite, And Conflicts

When the file on GitHub changed since you last synced, committing stops with **Conflict detected** and offers:

| Option | Effect |
| --- | --- |
| **View diff** | Compare your local version with GitHub's |
| **Pull latest first** | Replace your local copy with GitHub's (asks first if you have local changes) |
| **Force overwrite** | Commit your version over GitHub's |
| **Create new branch** | Commit your changes to a new branch instead |

The **diff dialog** shows the two versions side by side (*Local (your changes)* and GitHub's). From there:

- **Keep local** writes your version to GitHub,
- **Accept remote** replaces your local copy with GitHub's,
- **Edit & resolve** opens the merged file with conflict markers so you can edit it by hand, then **Apply resolved JSON** (or **Back to diff**).

Actions that overwrite your local copy keep it as a [backup](#backups) first. Even with those safeguards, keep your own `.fn.json` backups for important designs before resolving a conflict.

![Pull/overwrite conflict prompt, a native browser confirm dialog warning that pulling will overwrite uncommitted local changes](/screenshots/guide/saving-and-github/07-conflict-prompt.webp)

*Pull/overwrite conflict prompt, a native browser confirm dialog warning that pulling will overwrite uncommitted local changes.*

Pulling overwrites your local working copy with the GitHub version, so commit or discard local changes first if you want to keep them.

## Backups

Foldnano keeps the last 5 versions of each design in this browser. It saves one about every 10 minutes while you work, and one right before anything replaces your copy: pulling from GitHub, accepting the GitHub version, switching branch, resolving a conflict, discarding local changes, or restoring a backup. When a sixth is added, the oldest is removed.

Open **Backups** from the Save menu (or from the status bar for GitHub files). Each backup shows when it was kept and why, for example *Automatic backup* or *Before pulling from GitHub* with the branch and file. Select one to see how it differs from your current design, then:

- **Download .fn.json** saves that version as a file, without changing your design.
- **Restore this backup** replaces your design with it. Your current version, including edits that weren't saved yet, becomes a backup too.

Backups are a short-term safety net, not storage. Only the last 5 are kept and older ones are removed automatically, and they stay in this browser: they are not synced to GitHub or to other devices, and clearing browser data deletes them. If you want to keep a version, download it.

### When a design can't be opened

If a saved design is damaged, or was saved by a newer version of Foldnano, the editor shows a recovery page instead of the design:

- **Download saved data (.json)** downloads the stored data exactly as it is, so nothing is lost.
- **Backups** lists earlier versions, newest first. **Download .fn.json** saves one as a file. **Restore** replaces the unreadable copy with that version and opens it; the unreadable copy becomes a backup (only the last 5 are kept, so download the saved data first if you may need it). Backups that can't be opened either are marked and can't be restored, but can still be downloaded.
- **Reload page** appears when the design is from a newer Foldnano: reloading gets the latest version of the app.
- **Open another design** goes to your saved designs.

For GitHub files, the status bar at the bottom of the editor also shows the current **branch**, the repository and file path, the short commit ID, and *Saved in browser · not committed* or *↓ Newer version on GitHub* (see [Status Bar](/docs/guide/interface-reference#status-bar)).

## Multi-Tab Protection

Only the **owning tab** writes a document's working copy. If you open the same document in several tabs, Foldnano gates saves so two tabs can't race to persist incompatible states. A non-owner tab can still view the design but won't write over the owner's saves. When the owning tab closes, another tab with the same document takes over automatically and first reloads the latest saved version, so it never works from an outdated copy.

![Non-owner-tab notice: 'This file is open in another tab. Editing is disabled.' with a 'Take back control' button](/screenshots/guide/saving-and-github/08-tab-owner-notice.webp)

*Non-owner-tab notice: 'This file is open in another tab. Editing is disabled.' with a 'Take back control' button.*
