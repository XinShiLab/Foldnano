---
covers:
  - src/lib/support/**
  - src/routes/support/**
  - src/lib/components/support/**
  - scripts/usage-countries.ts
---

# Support and reach (who uses Foldnano)

Foldnano needs no account, but grant reports need evidence of who uses it. Three sources work
together: anonymous Vercel Web Analytics (counts and countries, see `routes-guide.md`), citations
of the bioRxiv preprint, and an **opt-in lab registration** that names institutions. This doc covers
the registration side and where Foldnano asks for support.

## Pieces

- **Config and data** (`src/lib/support/support.ts`): `REGISTER_LAB_URL` (the Microsoft Forms
  link, hosted on a KU Leuven account), `CITATION_URL` (see § Citation), `REPO_URL`, and `USING_INSTITUTIONS`,
  the public list of institutions that agreed to be listed. Entries follow their ROR record
  (official name, `rorId`, coordinates) so duplicates merge and a map can place them;
  `countryOrRegion` is the display label (the form asks for "country or region").
- **`/support` page** (`src/routes/support/+page.svelte`): the three asks as cards (citing gets a
  full-width one, since it holds the reference), then "Used
  at": a count of institutions and countries/regions, the world map (`UsersMap.svelte`) and the
  list. The map is an inline SVG built at render time with `d3-geo` (Equal Earth) from the
  bundled `world-atlas` country outlines, so the page contacts no map service. Land is a dot-pattern fill;
  each institution pops in, then breathes and ripples with a golden-ratio phase offset so
  overlapping neighbours take turns glowing (all motion off under `prefers-reduced-motion`).
  Hovering a dot names every institution within `NEARBY_RADIUS`. Linked from the
  landing header nav, the landing closing CTA and footer, the doc-site footer, and the About
  Support tab.
- **Funding acknowledgement** (`FundingAcknowledgement.svelte`, text in `FUNDING_STATEMENT`):
  the ERC/EU and KU Leuven logos (`src/lib/assets/funders/`, the official artwork, cropped and
  converted to WebP) on a white tile in dark mode only, so they stay legible there, plus the grant statement.
  Shown on the About dialog's Project tab and in the landing footer.
- **Workspace help (`?`)**: a small pinned pill links `/support` on every open, first
  visit included (see `workspace-help.md` § Support pill).
- **Support tab** in the About dialog (`AboutDialog.svelte`): Add your lab, Cite Foldnano, Star
  on GitHub, and a link to the map on `/support`. The institutions themselves are listed only on
  `/support`, so the list has one home. Always available, never interrupts.
- **Fitted view** (`fitMapView` in `src/lib/support/mapView.ts`): the map opens framed on every
  lab dot and lit country's centroid, padded, never narrower than `MIN_FIT_WIDTH` (about the
  Atlantic to Ukraine around Benelux), and falls back to the world once that frame would cover
  `WORLD_FRACTION` of it. So the map widens on its own as users spread. A toggle offers the other view (the world from a zoomed
  default, or the labs alone once lit countries spread the default over the world) and tweens
  the viewBox; under reduced motion it jumps. Dot radii and the land
  pattern are divided by the zoom so they keep their screen size.
- **Country shading** (`src/lib/support/usage-countries.json`, produced by
  `pnpm usage:countries`): lit countries draw a primary-coloured dot pattern on the same grid as
  the grey land, in three brightness bands (`USAGE_BAND_THRESHOLDS` visitors in a run). The
  atlas is `world-atlas` countries-110m (Natural Earth), matched by ISO numeric id; codes with no
  atlas shape (e.g. Kosovo) still count on the page but are not drawn. No borders are drawn.

## Citation

People cite the bioRxiv preprint, not the software record. `support.ts` holds its DOI link
(`CITATION_URL`), reference (`CITATION_REFERENCE`) and `CITATION_BIBTEX`. `CitationBlock.svelte` shows
the reference with copy buttons on `/support` and the About Support tab; the landing page only links
the DOI. `CITATION.cff` describes the software and
names the preprint as `preferred-citation`, which is what GitHub's "Cite this repository" button shows;
`README.md` § Citing Foldnano carries the same reference and its BibTeX. When the journal article is
out, change all three together (`support.spec.ts` checks that they agree).

## Updating the visitor countries

`scripts/usage-countries.ts` queries the Vercel Web Analytics API
(`/v1/query/web-analytics/visits/aggregate`, `by=country`, production only) with
`VERCEL_TOKEN`, `VERCEL_PROJECT_ID` and optional `VERCEL_TEAM_ID` from `.env.local`. The Hobby plan
keeps about a month of analytics, so run it monthly; `mergeUsageCountries` accumulates (a
country never goes dark, keeps its highest band and `firstSeen` month). Exact visitor counts are
printed for grant reports and, with `--history <csv>`, appended to a file you keep outside the
repo; they are never committed.

## Updating the "Used at" list

Form responses live in the form owner's OneDrive (Excel), never in this repo. Periodically
export them, keep only rows that consented to public listing, match each institution to its ROR
record, and add or update `USING_INSTITUTIONS`. The list is public: only institution-level data.

## Boundaries / Don'ts

- **Never commit form responses, people's names or emails.** Only consented institutions go into
  `USING_INSTITUTIONS`.
- **Don't load map tiles or a map service.** The outline is bundled; a third-party map would
  send every visitor's IP there and need a privacy-page entry.
- **Don't commit visitor counts.** `usage-countries.json` holds only codes, bands and months; a
  country lights up only from `USAGE_BAND_THRESHOLDS[0]` visitors, so one visit never shows.
- **Don't fetch analytics at build time.** It would put a token in every build, make deploys
  depend on the API, and skip the review of the diff.
- **Don't make registration a gate.** No feature may depend on registering.
- **No in-app prompts.** Asks live only where people look for them (the Support tab, the `?` help
  pill, `/support`, page links); nothing pops up, and nothing is counted or stored to decide when to ask. A
  counting cookie would not be strictly necessary and would need consent under ePrivacy.
- **Keep the privacy page in step** with the form's fields
  (`src/routes/privacy/+page.svelte`, "Registering your lab").
