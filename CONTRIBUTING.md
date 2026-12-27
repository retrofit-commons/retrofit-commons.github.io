# Contributing

By contributing you agree that your work is published under the [licence](./#licences) for its kind: CC BY-SA 4.0 for text and data, CERN-OHL-W-2.0 for hardware, MIT for code.

## Evidence

Say how you know. Every claim that something fits is marked as one of:

- `fitted`: you or someone you name a source for tried it on the host.
- `documented`: a manual or written account says so. Give the source.
- `vendor-claim`: only the seller says so. Give the source.

An item of a kind marked `sourced`, such as a part, needs its own source or a claim that records a unit it was tried on, so a home-made part with nothing to link to is added together with its `fitted` claim.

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

A whole PDF is accepted only in `public/files/`, and only if its licence or publisher allows redistribution. Say in the pull request where it came from and why it may be shared. A resource record indexes a document and never holds a copy.

## Safety and scope

- Warn clearly before any step that touches airbags or other restraint systems, or that writes to a control unit or bus.
- Immobiliser bypass, key programming and mileage tools are not accepted.

## Adding data

Everything under `data/` is one tree. A folder, a file and a key inside a file mean the same thing, so split records between files as you like: `data/items/acme/skiff.json`, `data/items/acme/skiff/index.json` and a key `skiff` in `data/items/acme.json` all say the same. Only objects may be split, and saying one value twice fails. Names of files, folders and keys that form a path are lower-case words joined by hyphens. Records may sit in the folder of the thing they are about.

A record's path is its id and its address, and another record names it by writing the whole path, such as `items/acme/roadster`. There are no other marks: a path in a field that a relationship declares is a link.

| `type` | Is | Holds |
| --- | --- | --- |
| `item` | a thing: a host, an engine, a factory option, a part | `kind`, `name`, `sources`, and whatever its kind declares |
| `claim` | a statement relating things | `relation`, `roles`, and usually `sources` and `when` |
| `issue` | a fault, recall or other problem | `name`, `code`, `category`, `symptoms`, `remedy`, `checks`, `warning`, `when` |
| `resource` | a manual, diagram, CAD drawing or model, or guide | `name`, `resourceType`, `url`, `when` |
| `organisation` | a maker, publisher or supplier | `name`, `url`, `activity`, `location` |
| `note` | something research did not settle | `name`, `noteType`, `text`, `when` |

A report that a part fits is a claim of `relations/fits`:

```json
{
  "$schema": "https://retrofit-commons.github.io/schema/relations/fits.schema.json",
  "type": "claim",
  "relation": "relations/fits",
  "roles": { "part": "items/acme/adapter", "host": "items/acme/roadster" },
  "when": ["items/acme/roadster/body/coupe"],
  "result": "works",
  "evidence": "documented",
  "date": "2030-01-15",
  "sources": ["https://example.com/catalogue"]
}
```

A host lists its dimensions (such as bodies, phases and variants) and `configurations`, each naming in `of` what occurs together, engines included. Set `configurationsPartial` when the list is not every configuration made. Then state things about the most general thing they are true of: a fault of an engine is a fault of the engine, and shows on every configuration that includes it.

Every JSON file in the repository names its schema in `$schema`, and CI rejects one that has no such line, names a schema that does not exist or does not validate against it. A record file names `https://retrofit-commons.github.io/schema/<type>.schema.json`, or `kinds/<kind>` for an item and `relations/<relation>` for a claim. A file holding one part of an item names `kinds/<kind>/<dimension>` or `kinds/<kind>/configurations`, with `/value` added when it holds a single value, and a file holding several records under their keys names `records`. Tool configuration names its upstream schema, whose copy is in `schemas/upstream/`. Sources are `http` or `https` addresses, alone or with their detail.

### Kinds and relationships

A new kind of item is a file in `data/kinds/` naming its fields, dimensions, measures of one unit, a host's `positions` (each with a `name` and how many it `holds`), the positions its items take (`occupies`), and whether it is a `host` or needs to be `sourced`. A new relationship is a file in `data/relations/` naming its roles and what each allows, and whichever of these it needs: `field` (stated by a field instead of a claim), `count` and `per` (how many; `per.of` limits a least number to some kinds), `unique`, `distinct`, `symmetric`, `transitive`, `acyclic`, `inherited`, `conditional`, `effect` (what it means for what can be had together: `requires`, `excludes`, `only`, or `places` with the role that names what it `replaces` and the attribute values `where` it does place), `attributes`, `evidence`, `scope` and `requires`, a [trilean](https://github.com/ExaDev/trilean) predicate over other relationships. CI enforces each of them, and no code changes.

CI also rejects, ignoring case, spaces and hyphens in names: two things of one kind from one maker with the same name, alias or code, unless they are recorded on or apply to wholly different things; two parts from one maker with the same part number; two organisations with the same name or address; two resources with the same title and address, or one publisher's reference; two values of one dimension that say the same; two configurations that say the same; a claim made twice; and a repeated entry in a list.

## Authoring guide for loading research

Every file below is one record, and each block here is loaded by a test. Replace the invented maker `acme` and car `roadster`. Keep every fact the research holds: put it in a field, a claim, a note or, when sources disagree, in a disputed value. Never write a VIN of a vehicle someone owns; publish a maker's range as its last characters only.

### A source

`sources` is a list on any record, dimension value and configuration. An entry is an address, or an object with `url` and any of `title`, `retrieved` (a date) and `archive` (the snapshot address).

`data/organisations/acme.json`

```json
{ "$schema": "https://retrofit-commons.github.io/schema/organisation.schema.json", "type": "organisation", "name": "Acme", "sources": [{ "url": "https://example.com/acme", "title": "About Acme", "retrieved": "2030-01-15", "archive": "https://web.archive.org/web/2030/https://example.com/acme" }] }
```

### Sources that disagree

Any field a kind or relationship declares, and an issue's `symptoms`, `causes`, `remedy`, `consequence`, `severity`, `evidence`, `affected` and `date`, takes `{ "disputed": [{ "value": ..., "sources": [...] }, ...] }` with two or more values instead of one. Do not pick. For a disagreement about something no field holds (including which of two relationships is true), write a `conflict` note.

### An engine and a gearbox

`data/items/acme/p18.json`

```json
{
  "$schema": "https://retrofit-commons.github.io/schema/kinds/engine.schema.json",
  "type": "item",
  "kind": "kinds/engine",
  "maker": "organisations/acme",
  "code": "P18",
  "name": "P18 petrol",
  "cylinders": 4,
  "displacementCc": 1800,
  "powerKw": { "disputed": [{ "value": 90, "sources": ["https://example.com/one"] }, { "value": 92, "sources": ["https://example.com/two"] }] },
  "sources": ["https://example.com/engines"]
}
```

`data/items/acme/g6.json`

```json
{ "$schema": "https://retrofit-commons.github.io/schema/kinds/transmission.schema.json", "type": "item", "kind": "kinds/transmission", "maker": "organisations/acme", "code": "G6", "name": "G6 manual", "speeds": 6, "sources": ["https://example.com/gearboxes"] }
```

### A variant

A car's bodies, phases and variants are dimension values inside the car, and each `configurations` entry names in `of` what occurs together, engine and gearbox included. Set `configurationsPartial` when the list is not complete. `from` and `to` are a year, `YYYY-MM` or `YYYY-MM-DD`; leave them out when no source gives them. Two variants may share a name when another field tells them apart.

`data/items/acme/roadster.json`

```json
{
  "$schema": "https://retrofit-commons.github.io/schema/kinds/car.schema.json",
  "type": "item",
  "kind": "kinds/car",
  "maker": "organisations/acme",
  "name": "Roadster",
  "configurationsPartial": true,
  "sources": ["https://example.com/roadster"],
  "body": { "coupe": { "name": "Coupe", "code": "R1" } },
  "phase": { "first": { "name": "First", "from": "2010-03", "to": "2013-07" } },
  "variant": { "r20": { "name": "R 20", "from": "2010", "code": "R120", "powerKw": 90, "sources": ["https://example.com/variants"] } },
  "configurations": {
    "r20-manual": { "of": ["items/acme/roadster/body/coupe", "items/acme/roadster/variant/r20", "items/acme/p18", "items/acme/g6"], "sources": ["https://example.com/variants"] }
  }
}
```

A type code is its own item, and `identifies` names what it stands for.

`data/items/acme/type-codes/rc11.json`

```json
{ "$schema": "https://retrofit-commons.github.io/schema/kinds/type-code.schema.json", "type": "item", "kind": "kinds/type-code", "maker": "organisations/acme", "code": "RC11", "name": "RC11", "steering": "right", "identifies": "items/acme/roadster/configurations/r20-manual", "sources": ["https://example.com/type-codes"] }
```

### Options, modules and buses

An option names the cars it has been recorded on. A `when` that requires an option is rejected for a car it is not recorded on. The same code on another car is a separate item. Modules (control units) and buses are items; `connected-to`, `contains`, `requires` and `factory-fitted` are claims with evidence.

`data/items/acme/options/500.json`

```json
{ "$schema": "https://retrofit-commons.github.io/schema/kinds/option.schema.json", "type": "item", "kind": "kinds/option", "maker": "organisations/acme", "code": "500", "name": "Tow bar preparation", "recordedFor": "items/acme/roadster", "sources": ["https://example.com/options"] }
```

`data/items/acme/wiper-module.json`

```json
{ "$schema": "https://retrofit-commons.github.io/schema/kinds/module.schema.json", "type": "item", "kind": "kinds/module", "maker": "organisations/acme", "name": "Wiper controller", "partNumbers": ["AC-100"], "sources": ["https://example.com/wiper-module"] }
```

`data/items/acme/body-bus.json`

```json
{ "$schema": "https://retrofit-commons.github.io/schema/kinds/bus.schema.json", "type": "item", "kind": "kinds/bus", "name": "Body bus", "sources": ["https://example.com/buses"] }
```

`data/items/acme/wiper-module/on-body-bus.json`

```json
{ "$schema": "https://retrofit-commons.github.io/schema/relations/connected-to.schema.json", "type": "claim", "relation": "relations/connected-to", "roles": { "device": "items/acme/wiper-module", "bus": "items/acme/body-bus" }, "evidence": "documented", "sources": ["https://example.com/buses"] }
```

`data/items/acme/wiper-module/factory.json`

```json
{ "$schema": "https://retrofit-commons.github.io/schema/relations/factory-fitted.schema.json", "type": "claim", "relation": "relations/factory-fitted", "roles": { "equipment": "items/acme/wiper-module", "host": "items/acme/roadster" }, "when": ["items/acme/options/500"], "evidence": "documented", "sources": ["https://example.com/options"] }
```

### Where a thing goes, and what that rules out

A host kind in `data/kinds/` declares its positions and how many things each takes at once. A kind's `occupies` names the positions its items take, an item's `occupies` overrides it (`[]` for none), and a `fits` claim's `occupies` overrides both on that host, naming every position it takes. The claim's `replaces` role names the factory items that come out for it. Kinds that take no position may be had together in any number.

`data/items/acme/disc-changer.json`

```json
{ "$schema": "https://retrofit-commons.github.io/schema/kinds/module.schema.json", "type": "item", "kind": "kinds/module", "maker": "organisations/acme", "name": "Disc changer", "occupies": ["cd-changer"], "sources": ["https://example.com/changer"] }
```

`data/items/acme/media-box.json`

```json
{ "$schema": "https://retrofit-commons.github.io/schema/kinds/part.schema.json", "type": "item", "kind": "kinds/part", "maker": "organisations/acme", "name": "Media box", "sources": ["https://example.com/media-box"] }
```

`data/items/acme/media-box/fits-roadster.json`

```json
{ "$schema": "https://retrofit-commons.github.io/schema/relations/fits.schema.json", "type": "claim", "relation": "relations/fits", "roles": { "part": "items/acme/media-box", "host": "items/acme/roadster", "replaces": "items/acme/disc-changer" }, "occupies": ["cd-changer"], "result": "works", "evidence": "vendor-claim", "sources": ["https://example.com/media-box"] }
```

Where something can be had only with something else, say so with `relations/available-only-with` and a `when`, such as a lever for the manual gearbox only. Several such claims are alternatives. A `fits` claim's `when` says only where fitting was recorded and rules nothing out, so use this when the source says "only". Use `relations/requires` or `relations/contains` when one thing needs another, and `relations/incompatible-with` when two cannot be had together. Where one project's code comes from another's, use `relations/derived-from`; where a program installs another, use `relations/installs`.

`data/items/acme/shift-light.json`

```json
{ "$schema": "https://retrofit-commons.github.io/schema/kinds/part.schema.json", "type": "item", "kind": "kinds/part", "maker": "organisations/acme", "name": "Shift light", "sources": ["https://example.com/shift-light"] }
```

`data/items/acme/shift-light/manual-only.json`

```json
{ "$schema": "https://retrofit-commons.github.io/schema/relations/available-only-with.schema.json", "type": "claim", "relation": "relations/available-only-with", "roles": { "thing": "items/acme/shift-light", "host": "items/acme/roadster" }, "when": ["items/acme/g6"], "evidence": "documented", "sources": ["https://example.com/options"] }
```

CI derives the rest, through any number of steps, and the site shows on each page what it rules out and why. It rejects a thing that requires what cannot be had with it, a configuration that overfills a position or lists things that exclude each other, and a record whose `when` can never hold. Where a host was sold either way, such as with either gearbox, the site states the condition, such as which gearbox it needs, and says yes or no only once the unit is narrowed.

### A part claim

The part is one item; each statement that it fits (`works`, `partial` or `fails`) is one claim. `evidence` is `fitted` (then `tested` records the unit), `documented`, `vendor-claim`, `owner-report` or `forum-claim`.

`data/items/acme/adapter.json`

```json
{ "$schema": "https://retrofit-commons.github.io/schema/kinds/interface.schema.json", "type": "item", "kind": "kinds/interface", "maker": "organisations/acme", "name": "Tow bar wiring interface", "partNumbers": ["AC-200"], "sources": ["https://example.com/interface"] }
```

`data/items/acme/adapter/fits-roadster.json`

```json
{ "$schema": "https://retrofit-commons.github.io/schema/relations/fits.schema.json", "type": "claim", "relation": "relations/fits", "roles": { "part": "items/acme/adapter", "host": "items/acme/roadster" }, "when": ["items/acme/roadster/body/coupe"], "result": "works", "evidence": "vendor-claim", "sources": ["https://example.com/interface"] }
```

### Who sells it, and for how much

An offer is a claim: the seller is an organisation, `date` is when the price was seen, and `price`, `currency` and `availability` are optional.

`data/organisations/parts-shop.json`

```json
{ "$schema": "https://retrofit-commons.github.io/schema/organisation.schema.json", "type": "organisation", "name": "Parts Shop", "activity": "retailer", "location": "GB" }
```

`data/items/acme/adapter/sold-by-parts-shop.json`

```json
{ "$schema": "https://retrofit-commons.github.io/schema/relations/offers.schema.json", "type": "claim", "relation": "relations/offers", "roles": { "seller": "organisations/parts-shop", "goods": "items/acme/adapter" }, "price": 25, "currency": "GBP", "availability": "In stock", "date": "2030-01-15", "evidence": "vendor-claim", "sources": ["https://example.com/shop"] }
```

### A fault

`when` says what it applies to, and `affects` the part concerned.

`data/items/acme/roadster/faults/wipers-stop.json`

```json
{
  "$schema": "https://retrofit-commons.github.io/schema/issue.schema.json",
  "type": "issue",
  "category": "fault",
  "name": "Wipers stop part way",
  "symptoms": ["The wipers stop in the middle of the screen"],
  "causes": ["A corroded plug"],
  "remedy": "Clean the plug",
  "severity": "Low",
  "evidence": "owner-report",
  "affects": "items/acme/wiper-module",
  "when": ["items/acme/roadster"],
  "sources": ["https://example.com/forum"]
}
```

### A recall

The reference is the `code`, and `authority` is an organisation. A window of build dates or serials is a range of one of the car's measures (`built`, `chassis-number`, `engine-number`, `model-year`): `of`, with `from`, `to` or both, inclusive. A serial is up to ten capitals and digits, and both ends have one length. What is not known about a unit leaves the answer open, and the page states the condition.

`data/organisations/road-agency.json`

```json
{ "$schema": "https://retrofit-commons.github.io/schema/organisation.schema.json", "type": "organisation", "name": "Road Agency", "activity": "publisher" }
```

`data/items/acme/roadster/recalls/ex-2012-001.json`

```json
{
  "$schema": "https://retrofit-commons.github.io/schema/issue.schema.json",
  "type": "issue",
  "category": "recall",
  "code": "EX/2012/001",
  "name": "Seat bracket may crack",
  "authority": "organisations/road-agency",
  "consequence": "Injury",
  "remedy": "Replace the bracket",
  "affected": 500,
  "date": "2012-04",
  "when": [
    { "of": "items/acme/roadster/built", "from": "2010-03-01", "to": "2011-08-31" },
    { "of": "items/acme/roadster/chassis-number", "from": "A100000", "to": "A101999" }
  ],
  "sources": ["https://example.com/recall"]
}
```

Ranges of one measure are alternatives, and ranges of different measures must all hold. Name only the ranges the authority states.

### Notes: what research did not settle

`noteType` is `gap`, `unread-source`, `owner-report`, `empty-search` or `conflict`. `when` puts the note on the pages it is about. Leave out anything that identifies an owner.

`data/items/acme/roadster/notes/wiper-years.json`

```json
{
  "$schema": "https://retrofit-commons.github.io/schema/note.schema.json",
  "type": "note",
  "noteType": "conflict",
  "name": "When the wiper controller changed",
  "text": "Two sources give different years for the change.",
  "values": { "disputed": [{ "value": "2011", "sources": ["https://example.com/one"] }, { "value": "2012", "sources": ["https://example.com/two"] }] },
  "when": ["items/acme/roadster"]
}
```

`data/items/acme/roadster/notes/no-recall-list.json`

```json
{ "$schema": "https://retrofit-commons.github.io/schema/note.schema.json", "type": "note", "noteType": "empty-search", "name": "No roof seal recall found", "text": "Searched the agency's list for roof seal recalls.", "date": "2030-01-15", "when": ["items/acme/roadster"], "sources": ["https://example.com/search"] }
```

## Commits

Start each commit message with a type, such as `feat: add a tow bar fitting guide`. `feat` is for something new, records included, and `fix` or `docs` for a correction. Add `!` after the type when a change breaks existing records.

## Labelling parts, and parts that options change

A kind may give a `label` built from its items' fields, such as a gearbox's speeds and type, which names a configuration's parts. An item lacking one of those fields is shown by its name, and `pnpm validate` lists it. Where an option changes what a part is, give the item `variations`: each with `when`, the things that must also be had, the `fields` that then differ and its `sources`.

## Saying whether an option was offered

A claim of `relations/availability` says whether a thing was `standard`, `optional` or `not-offered` on a host, in which `market` and by which `edition` of the source, such as one brochure or price guide. Narrow it with `when` to the bodies, phases and variants the source covers. A thing the source does not mention is left out, not recorded as `not-offered`: the site then says it is not established.

`data/items/acme/options/500/availability-2030.json`

```json
{
  "$schema": "https://retrofit-commons.github.io/schema/relations/availability.schema.json",
  "type": "claim",
  "relation": "relations/availability",
  "roles": { "thing": "items/acme/options/500", "host": "items/acme/roadster" },
  "status": "optional",
  "market": "United Kingdom",
  "edition": "Price list of January 2030",
  "evidence": "documented",
  "sources": ["https://example.com/price-list"]
}
```

An option names in `checkedWith` the resource that says how to tell whether a unit has it, such as the maker's data card.

## Saying what something applies to

A claim, issue, resource or note narrows what it covers with `when`. A list of paths is any of within one dimension, or among items that take the same positions or are of one kind that takes none, and all of across them: two bodies and one variant means either body, with that variant. Where that cannot say it, write a trilean predicate instead, whose leaves are paths:

```json
{ "kind": "not", "operand": { "kind": "compare", "op": "eq", "left": { "kind": "reference", "key": "items/acme/options/500" }, "right": { "kind": "booleanLiteral", "value": true } } }
```

Name only what your source says. A dimension you leave out is shown as not stated, never as "fits all": the Fits column says "All variants" only to mean that nothing recorded limits the record, so name every limit your source states. If you fitted something yourself, mark it `fitted` and record the unit in `tested`: its paths in `of`, and the year.

## Links between records

Every link on the site comes from a record naming another, so there is nothing to wire up: name a thing and both pages list each other.

## Adding a guide

A guide for one host is a Markdown file in its folder, such as `data/items/acme/roadster/guides/<topic>.md`, starting with a `# ` heading. Front matter between `---json` and `---` says what it applies to (`when`) and which parts it involves (`involves`). A page about a subject that spans hosts is `systems/<topic>.md`. Both appear in the sidebar by themselves.
