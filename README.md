# Retrofit Commons

Shared hardware, electronics and modification knowledge for vehicles, appliances and other equipment, starting with Mercedes and BMW cars. The repository holds JSON records and Markdown guides about any kind of equipment, and builds them into the site at [retrofit-commons.github.io](https://retrofit-commons.github.io) with VitePress and TypeScript.

## Contributing

Open an issue with the "Report a fitment" or "Add a part" form, or send a pull request. Read [CONTRIBUTING.md](CONTRIBUTING.md) first: it covers evidence, privacy, copyright, safety, records and guides.

## Getting started

You need Node.js 26.13 or later and pnpm, at the version that `packageManager` in `package.json` names. No environment variables are necessary.

```sh
pnpm install
pnpm dev
```

## Build, test and lint

| Command | Does |
| --- | --- |
| `pnpm check` | All that CI runs: type check, lint, unused-code check, tests, record and privacy checks, site build |
| `pnpm test` | All tests |
| `node --test src/model.unit.test.ts` | One test file |
| `pnpm lint:fix` | Lint and fix |
| `pnpm validate` | Record and privacy checks only |
| `pnpm build` | Site build, into `.vitepress/dist/` |

## Architecture

- `data/` is one tree of JSON and Markdown. A folder, a file and a key inside a file mean the same thing, `index.json` is its folder, and a value defined in two places fails. A record's path under `data/` is its id and its address.
- There are six record types: items, claims, issues, resources, organisations and notes. `data/kinds/` declares the kinds of item and `data/relations/` the types of relationship. Both are data, so a new one needs no code.
- `src/definitions.ts` declares, with Zod, what each record, kind and relationship may hold. `src/json-schema.ts` emits the published JSON Schemas from the same declarations.
- `src/tree.ts` reads the files, `src/model.ts` turns them into records and statements, and `src/constraints.ts` enforces what the relationships declare.
- `src/when.ts` decides whether a condition holds for a thing, using [trilean](https://github.com/ExaDev/trilean), so that what is not known stays unknown.
- `src/derive.ts` derives page models, lists and navigation. None of `src/` depends on the site generator; `.vitepress/` only displays what it returns.
- `[record].md` gives every record, dimension value and configuration a page. A guide is its own page, with what is recorded about it around its text.
- `systems/` holds pages that span hosts. `hardware/` and `software/` hold projects.
- `public/files/` holds the documents that may be redistributed.
- The built site is an installable web app that reads offline. `src/pwa.ts` holds its manifest and icon, and the build draws the icon images.
- `.github/workflows/ci.yml` checks pull requests. On each push to `main` it releases, then deploys to GitHub Pages, so the site links to the release it was built from.

## Conventions

- Commits follow [Conventional Commits](https://www.conventionalcommits.org), with the types in `commit-types.ts`. A commit that changes content releases, whatever its type.
- State a fact once, at the most general thing it is true of. What follows from it is derived.
- Data is JSON, not YAML. YAML is only for the files where GitHub requires it.
- Do not commit build output or generated schemas. CI builds them.
- Record text is from contributors. A page must show it through Vue interpolation, never as generated Markdown or HTML.

## Non-obvious behaviour

- Git hooks run the linter and privacy check before a commit, and `pnpm check` before a push. If `pnpm install` does not set them up, run `pnpm prepare`.
- The privacy check reads untracked files too, so a local scratch file can make `pnpm validate` fail.
- The privacy check does not read PDFs or photos. A person must check them.
- A guide with no `# ` heading fails the check, because it is the record's name.
- This file is also the home page of the site, so a link to a path that is not a page fails the build.

## Licences

- Text and data: [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), in `LICENSES/CC-BY-SA-4.0.txt`.
- Hardware designs under `hardware/`: CERN-OHL-W-2.0, in `LICENSES/CERN-OHL-W-2.0.txt`.
- Code: MIT, in `LICENSES/MIT.txt`.
- Files in `public/files/` keep their own terms.
