# Retrofit Commons

Shared hardware, electronics and modification knowledge for vehicles, appliances and other equipment, starting with Mercedes and BMW cars. The repository holds JSON records and Markdown guides about any kind of equipment, and builds them into the site at [retrofit-commons.github.io](https://retrofit-commons.github.io), a statically exported Next.js site written in TypeScript.

To see what fits, start with [Items](https://retrofit-commons.github.io/items) or [Compatibility](https://retrofit-commons.github.io/compatibility).

## Contributing

Open an issue with the ["Report a fitment"](https://github.com/retrofit-commons/retrofit-commons.github.io/issues/new?template=report-a-fitment.yml), ["Add a part"](https://github.com/retrofit-commons/retrofit-commons.github.io/issues/new?template=add-a-part.yml) or ["Correct or add information"](https://github.com/retrofit-commons/retrofit-commons.github.io/issues/new?template=correct-or-add.yml) form, or send a pull request. Read [CONTRIBUTING.md](CONTRIBUTING.md) first: it covers evidence, privacy, copyright, safety, records and guides.

## Getting started

You need Node.js 26.13 or later and pnpm, at the version that `packageManager` in `package.json` names. No environment variables are necessary.

```sh
git clone https://github.com/retrofit-commons/retrofit-commons.github.io.git
cd retrofit-commons.github.io
pnpm install
pnpm dev
```

`pnpm dev` prints the address it serves, `http://localhost:3000` unless that port is in use. The first page takes a while to compile. If `pnpm install` reports agent skills that await approval, the site does not need them.

## Build, test and lint

| Command | Does |
| --- | --- |
| `pnpm check` | All that CI runs: type check, lint, unused-code check, tests, record and privacy checks, site build, browser check of the built site |
| `pnpm test` | All tests |
| `node --test src/model.unit.test.ts` | One test file |
| `pnpm lint:fix` | Lint and fix |
| `pnpm validate` | Record and privacy checks only |
| `pnpm build` | Site build, search index and offline worker, into `out/` |

## Architecture

- `data/` is one tree of JSON and Markdown. A folder, a file and a key inside a file mean the same thing, `index.json` is its folder, and a value defined in two places fails. A record's path under `data/` is its id and its address.
- There are six record types: items, claims, issues, resources, organisations and notes. `data/kinds/` declares the kinds of item and `data/relations/` the types of relationship. Both are data, so a new one needs no code.
- `src/definitions.ts` declares, with Zod, what each record, kind and relationship may hold. `src/json-schema.ts` emits the published JSON Schemas from the same declarations.
- `src/tree.ts` reads the files, `src/model.ts` turns them into records and statements, and `src/constraints.ts` enforces what the relationships declare.
- `src/when.ts` decides whether a condition holds for a thing, using [trilean](https://github.com/ExaDev/trilean), so that what is not known stays unknown.
- `src/configurations.ts` reports the things that no recorded configuration can have; `pnpm validate` prints them.
- `src/exclusion.ts` derives what cannot be had together from positions and from the relationships' effects, and `src/contradictions.ts` rejects records that contradict it.
- `src/fits.ts` words where a record applies. `src/unit.ts` narrows a host's pages by what has been chosen, and `src/host-data.ts` cuts the model down to what those pages need, which the build writes to `/units/` and the browser works the tables out from.
- A chosen unit is kept in the page address, and saved units are addresses kept in the browser. An address holds only choices, never a VIN, registration or serial number.
- `src/derive.ts` derives page models, lists and navigation. `src/site.ts` gives every page its address. None of `src/` depends on the site generator; `app/` only displays what it returns.
- `app/[[...slug]]/page.tsx` renders every address, with one component for each type of record. A guide is its own page, with what is recorded about it around its text.
- The interface is [Mantine](https://mantine.dev), and `app/_theme/theme.ts` holds what differs from its defaults. Use a component prop or the theme first; `.css.ts` files (vanilla-extract) hold only what neither can say. `app/layout.tsx` imports the styles of the components in use, so a new component needs its stylesheet there.
- A page carries only its own branch of the sidebar, and a table draws a fixed number of rows at a time, so that a page's size does not grow with the number of records; `app/navigation.json/` holds the whole tree.
- `scripts/finish-export.ts` indexes the export with Pagefind and writes the service worker.
- `scripts/check-responsive.ts` reads one page of each sort from the export in the installed Google Chrome, at phone to desktop widths in both colour schemes, and fails on a page wider than the screen, a small or unreachable control or a serious accessibility violation.
- `systems/` holds pages that span hosts. `hardware/` and `software/` hold projects.
- `public/files/` holds the documents that may be redistributed.
- The built site is an installable web app. The app and the list pages read offline from the first visit, and any other page once it has been opened. `src/pwa.ts` holds its manifest, icon and favicon, and the build draws the icon images and each page's link preview image.
- `src/headline.ts` shortens long page titles for search results and link previews, keeping different titles different; the page itself shows the full title. The build fails if `src/head-check.ts` finds a long title or a missing favicon in an exported page.
- `.github/workflows/ci.yml` checks pull requests. On each push to `main` it releases, then deploys to GitHub Pages, so the site links to the release it was built from.

## Conventions

- Commits follow [Conventional Commits](https://www.conventionalcommits.org), with the types in `commit-types.ts`. A commit that changes content releases, whatever its type.
- State a fact once, at the most general thing it is true of. What follows from it is derived.
- Data is JSON, not YAML. YAML is only for the files where GitHub requires it.
- Do not commit build output or generated schemas. CI builds them.
- Record text is from contributors. A page must show it through React, which escapes it, never as raw HTML; guides are rendered by `react-markdown`, which shows HTML as text.
- Links between pages are plain `a` elements, not `next/link`: the export's files for client-side navigation are deleted.

## Non-obvious behaviour

- Git hooks run the linter and privacy check before a commit, and `pnpm check` before a push. If `pnpm install` does not set them up, run `pnpm prepare`.
- The privacy check reads untracked files too, so a local scratch file can make `pnpm validate` fail.
- The privacy check does not read PDFs or photos. A person must check them.
- A guide with no `# ` heading fails the check, because it is the record's name.
- This file is also the home page of the site, so a link to a path that is not a page fails the build, as it does in any Markdown page.
- Search reads an index written after the export, so it does not work under `pnpm dev`.

## Licences

- Text and data: [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), in `LICENSES/CC-BY-SA-4.0.txt`.
- Hardware designs under `hardware/`: CERN-OHL-W-2.0, in `LICENSES/CERN-OHL-W-2.0.txt`.
- Code: MIT, in `LICENSES/MIT.txt`.
- Files in `public/files/` keep their own terms.
- Recall records taken from official registers keep those registers' terms, named in each record's source.
