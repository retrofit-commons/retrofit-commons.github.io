# Retrofit Commons

Shared hardware, electronics and modification knowledge for vehicles, appliances and other equipment, starting with Mercedes and BMW cars.

## Layout

- [`hosts/`](hosts/): guides for one make and model of host, such as a car, motorcycle, boat or appliance.
- [`systems/`](systems/): knowledge that applies across hosts: MOST fibre, CAN, K-line, audio, power supplies and diagnostics.
- [`hardware/`](hardware/): open hardware projects.
- [`software/`](software/): code for those projects.
- `data/parts/` and `data/fitments/`: one JSON file per part, and one per "I tried X on host Y".
- `data/documents/`: an index of manuals, wiring diagrams and guides. `public/files/` holds the copies that may be redistributed.
- `src/`: the schemas and checks that CI runs.

## Contributing

Open an issue with the "Report a fitment" or "Add a part" form, or send a pull request. Read [CONTRIBUTING.md](CONTRIBUTING.md) first: it covers evidence, privacy and safety.

## Development

`pnpm install`, then `pnpm check` runs the type check, tests, data and privacy checks and the site build. `pnpm dev` serves the site locally.

## Licences

- Text and data: [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), in `LICENSES/CC-BY-SA-4.0.txt`.
- Hardware designs under `hardware/`: CERN-OHL-W-2.0, in `LICENSES/CERN-OHL-W-2.0.txt`.
- Code: MIT, in `LICENSES/MIT.txt`.
- Files in `public/files/` keep their own terms.
