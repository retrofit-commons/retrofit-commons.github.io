# Contributing

By contributing you agree that your work is published under the [licence](./#licences) for its kind: CC BY-SA 4.0 for text and data, CERN-OHL-W-2.0 for hardware, MIT for code.

## Evidence

Say how you know. Every fitment is marked as one of:

- `fitted`: you or someone you name a source for tried it in the car.
- `documented`: a manual or written account says so. Give the source.
- `vendor-claim`: only the seller says so. Give the source.

## Privacy

This repository is public and its history is permanent. Do not add VINs, registration numbers, names or addresses of other people, MOT, insurance or purchase records, or raw diagnostic scan reports. Check photos for number plates and VIN labels.

CI rejects PDF files and text shaped like a VIN or a current-format UK registration. It cannot read photos or recognise other plate formats, so check those yourself. Issue text is not scanned at all.

## Copyright

Do not copy manufacturer manuals, wiring diagrams or parts catalogues. Cite them and describe what they say in your own words.

## Safety and scope

- Warn clearly before any step that touches airbags or other restraint systems, or that writes to the CAN bus or a control unit.
- Immobiliser bypass, key programming and mileage tools are not accepted.

## Adding data

Part files are `data/parts/<slug>.json`. Fitment files are `data/fitments/<slug>.json` and name a part by its slug. Start each with a `$schema` line so your editor can check it:

- `https://retrofit-commons.github.io/schema/part.schema.json`
- `https://retrofit-commons.github.io/schema/fitment.schema.json`

The definitions are in [`src/schema.ts`](https://github.com/retrofit-commons/retrofit-commons.github.io/blob/main/src/schema.ts).
