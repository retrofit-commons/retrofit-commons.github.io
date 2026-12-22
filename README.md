# Retrofit Commons

Shared hardware, electronics and modification knowledge for vehicles, appliances and other equipment, starting with Mercedes and BMW cars. The repository holds JSON records and Markdown guides, and builds them into the site at [retrofit-commons.github.io](https://retrofit-commons.github.io) with VitePress and TypeScript.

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
| `node --test src/data.unit.test.ts` | One test file |
| `pnpm lint:fix` | Lint and fix |
| `pnpm validate` | Record and privacy checks only |
| `pnpm build` | Site build, into `.vitepress/dist/` |

## Architecture

- `data/<hosts|parts|fitments|documents>/` holds one record per JSON file. The file name is the key that other records use.
- `src/schema.ts` defines each record once, with Zod. The TypeScript types, the validation and the published JSON Schemas all come from it.
- `src/data.ts` loads the records and rejects broken references, duplicates and anything unexpected under `data/`. The checks and the site both read through it.
- `src/pages.ts` turns records and guide files into page models and the sidebar.
- `hosts/[host].md` and `hosts/[host].paths.ts` generate one page for each host record.
- `hosts/<slug>/` holds the guides for one host. `systems/` holds pages that span hosts. `hardware/` and `software/` hold projects.
- `public/files/` holds the documents that may be redistributed.
- The built site is an installable web app that reads offline. `src/pwa.ts` holds its manifest and icon, and the build draws the icon images.
- `.github/workflows/ci.yml` checks pull requests. On each push to `main` it releases, then deploys to GitHub Pages, so the site links to the release it was built from.

## Conventions

- Commits follow [Conventional Commits](https://www.conventionalcommits.org), with the types in `commit-types.ts`. A commit that changes content releases, whatever its type.
- Data is JSON, not YAML. YAML is only for the files where GitHub requires it.
- Do not commit build output or generated schemas. CI builds them.
- Record text is from contributors. A page must show it through Vue interpolation, never as generated Markdown or HTML.

## Non-obvious behaviour

- Git hooks run the linter and privacy check before a commit, and `pnpm check` before a push. If `pnpm install` does not set them up, run `pnpm prepare`.
- The privacy check reads untracked files too, so a local scratch file can make `pnpm validate` fail.
- The privacy check does not read PDFs or photos. A person must check them.
- A folder in `hosts/` with no record of the same name in `data/hosts/` fails the check.
- A guide with no `# ` heading fails the build, because the sidebar takes its title from it.
- This file is also the home page of the site, so a link to a path that is not a page fails the build.

## Licences

- Text and data: [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), in `LICENSES/CC-BY-SA-4.0.txt`.
- Hardware designs under `hardware/`: CERN-OHL-W-2.0, in `LICENSES/CERN-OHL-W-2.0.txt`.
- Code: MIT, in `LICENSES/MIT.txt`.
- Files in `public/files/` keep their own terms.
