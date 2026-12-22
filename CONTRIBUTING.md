# Contributing

By contributing you agree that your work is published under the [licence](./#licences) for its kind: CC BY-SA 4.0 for text and data, CERN-OHL-W-2.0 for hardware, MIT for code.

## Evidence

Say how you know. Every fitment is marked as one of:

- `fitted`: you or someone you name a source for tried it on the host.
- `documented`: a manual or written account says so. Give the source.
- `vendor-claim`: only the seller says so. Give the source.

A part record needs its own source, or a `fitted` fitment that uses it, so a home-made part with nothing to link to is added together with its fitment.

## Privacy

This repository is public and its history is permanent. Do not add VINs or registration numbers, serial numbers that identify one person's equipment, names or addresses of other people, MOT, insurance or purchase records, or raw diagnostic scan reports. Check photos for number plates, VIN labels and serial plates.

CI rejects text shaped like a VIN or a current-format UK registration, and any PDF outside `public/files/`. It cannot read PDFs or photos or recognise other plate formats, so check those yourself. Issue text is not scanned at all.

## Copyright

Manufacturer manuals, wiring diagrams and parts catalogues may be linked, or excerpted where fair use (in the UK, [fair dealing for quotation, criticism or review](https://www.legislation.gov.uk/ukpga/1988/48/section/30)) allows it:

- Include only the part needed to explain your point, alongside your own explanation, and name the source.
- Do not upload a whole manual, chapter or set of diagrams. Crediting the source does not make that fair use.
- Link to the manufacturer or another lawful publisher, not to an unauthorised copy.
- Add excerpts as images, and crop out VINs and registrations first.

A diagram you have redrawn yourself from what you traced on the host is welcome without limit. Material taken from others stays their copyright and is not covered by this repository's licences.

A whole PDF is accepted only in `public/files/`, and only if its licence or publisher allows redistribution. Say in the pull request where it came from and why it may be shared. A document record in `data/documents/` indexes a document and never holds a copy.

## Safety and scope

- Warn clearly before any step that touches airbags or other restraint systems, or that writes to a control unit or bus.
- Immobiliser bypass, key programming and mileage tools are not accepted.

## Adding data

Each record is one JSON file named `<slug>.json`, where a slug is lower-case words joined by hyphens. Nothing else goes under `data/`.

| Folder | Holds | Refers to |
| --- | --- | --- |
| `data/hosts/` | one make and model: `kind`, `make`, `model`, `aliases` | |
| `data/parts/` | one part | |
| `data/fitments/` | one "I tried this part on this host" report, with the year, variant and options of that unit | a part and a host, by slug |
| `data/documents/` | one manual, wiring diagram or guide | hosts, by slug |

Add the host record before anything that refers to it. Start each record with a `$schema` line so your editor can check it: `https://retrofit-commons.github.io/schema/<host|part|fitment|document>.schema.json`, naming the record's own type. Sources are `http` or `https` addresses.

Record each thing once. CI rejects the following, ignoring case, spaces and hyphens in names:

- two hosts that share a model or alias under one make;
- two parts from one manufacturer with the same name or part number;
- two fitments that are the same in every field;
- two documents with the same title and source, or the same publisher and reference;
- an entry repeated within a list.

 The definitions are in [`src/schema.ts`](https://github.com/retrofit-commons/retrofit-commons.github.io/blob/main/src/schema.ts).

## Commits

Start each commit message with a type, such as `feat: add the W211 audio guide`. `feat` is for something new, records included, and `fix` or `docs` for a correction. Add `!` after the type when a change breaks existing records.

## Adding a guide

A guide for one host is `hosts/<host slug>/<topic>.md`, starting with a `# ` heading. A page about a subject that spans hosts is `systems/<topic>.md`. Both appear in the sidebar by themselves.
