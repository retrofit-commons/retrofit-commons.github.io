/** Adding what the archive says about a variant to what is already recorded, without choosing between sources that disagree. */
import { z } from "zod"
import type { Fields } from "./fields.ts"

const source = z.union([z.string(), z.looseObject({ url: z.string() })])
type Source = z.infer<typeof source>
const disputed = z.object({ disputed: z.array(z.strictObject({ value: z.unknown(), sources: z.array(source) })) })
const variantRecord = z.looseObject({ name: z.string(), code: z.string().optional(), sources: z.array(source).optional() })
const carRecord = z.looseObject({ variant: z.record(z.string(), variantRecord).optional() })
/** A car's file, checked but returned as it was read, so that its keys stay in their order. */
export const isCar = (json: unknown): json is z.infer<typeof carRecord> => carRecord.safeParse(json).success
export type Variant = z.infer<typeof variantRecord>

const urlOf = (entry: Source): string => typeof entry === "string" ? entry : entry.url

/** A name with what the archive's German pages leave untranslated put as its English pages say it. */
const english = (name: string): string => name.replaceAll("Sonderschutz-Ausführung", "special protection model")

/** The level of special protection a name states, such as "B6", when it states one. */
const protection = (name: string): string | undefined => /\(special protection models? ([^)]*)\)/u.exec(english(name))?.[1]

/** Whether two names can be the same car's as far as protection goes: they differ only where both state a level. */
const protectedAlike = (first: string, second: string): boolean => [protection(first), protection(second)].includes(undefined) || protection(first) === protection(second)

/** Lower case without accents, since the archive writes both "Coupé" and "Coupe". */
const unaccented = (name: string): string => name.toLowerCase().normalize("NFKD").replace(/\p{M}/gu, "")

/** Names that differ only in spelling or in how the special protection models are described are one name. */
const normalisedName = (name: string): string => unaccented(english(name))
  // The "Stroke Eight" cars are named with or without their suffix.
  .replace(/\/8(?![0-9])/u, "")
  .replace(/\bconvertible\b/u, "cabriolet")
  // The body the archive leaves unsaid for the four-door car.
  .replace(/\b(?:sedan|saloon|limousine)\b/u, "")
  // The saloons and roadsters renamed in 1993, from "600 SL" to "SL 600".
  .replace(/^(\d{3}) (sl|sel|sec|se)\b/u, "$2 $1")
  // AMG models sold both with and without the word for their supercharger.
  .replace(/\b(\d\d amg) (?:kompressor|compressor)\b/u, "$1")
  .replace(/\(special protection models?[^)]*\)/u, "")
  .replaceAll("compressor", "kompressor")
  .replace(/\b(?:long wheelbase|lang)\b/u, "lwb")
  .replace(/[^a-z0-9]/gu, "")

/** The key for a variant that is not recorded yet: its name and type code as lower-case words joined by hyphens. */
export const newKey = (name: string, code: string | number | undefined): string => unaccented(`${name} ${String(code ?? "")}`)
  .replace(/[^a-z0-9]+/gu, "-")
  .replace(/^-|-$/gu, "")

/** A later name a title gives the same car, such as "(from approx. 04.2013: R 20)" or "; from 06.1993: R 20". */
const renamed = /\s*(?:\((?:from|ab) [^():]*:|[;,]\s*(?:from|ab) \d\d\.\d{4}:) ([^()]*[^()\s])\)?/u
/** A note on where a car was sold. */
const sold = /\s*\((?:only (?:for|as) export|export model only|for export only)[^()]*\)/u
/** The years a title ends with, which say when and not what. */
const years = /,\s*(?:approx\. )?\d{4}(?:\s*-\s*\d{4})?/u

/** The name a page's title gives the car, without its years or later name. */
export const titleName = (title: string): string => title.replace(renamed, "").replace(sold, "").replace(years, "").trim()

/** A body or partner a title names, which the type code already says. */
const bodyWord = /\s+(?:Coupé|Roadster|Cabriolet|station wagon|Wagon|Estate|[35]-door|McLaren)(?![\p{L}])/u

/** The names a title gives, the one it was first sold under before any later one. */
const titleNames = (title: string): string[] => [titleName(title), ...[renamed.exec(title)?.[1]].flatMap((later) => (later === undefined ? [] : [titleName(later)]))]

/** A name without the body word it gives, nor then the engine's size, which the car's own facts say. Without a body word the size stays, since it may be all that tells two cars apart. */
const bare = (name: string): string => bodyWord.test(name) ? name.replace(bodyWord, "").replace(/\s*\(\d\.\d-liter engine\)/u, "") : name

/**
 * A name with every word dropped or respelt that a type code shared with the recorded car already accounts for: the body, the engine family, the wheelbase, the economy label and the German or older spelling. Only for the last attempt, since it folds more than the others.
 */
const loose = (name: string): string => normalisedName(unaccented(english(name))
  .replace(/fahrgestell mit verlangertem radstand/u, "lwb chassis")
  .replace(/special version with long wheelbase/u, "special lwb")
  .replace(/long[ -]wheelbase/u, "lwb")
  .replace(/\blong$/u, "lwb")
  .replace(/\brolling chassis\b/u, "chassis")
  .replace(/\s*\((?:m \d{3}|v\d) engine\)|\s*\((?:ece version|production in [^()]*)\)/u, "")
  .replace(/\((\d\.\d)-liter engine\)/u, "$1")
  .replace(/\bblueefficiency\b/u, "")
  .replace(/\bklasse\b/u, "class")
  .replace(/\bturbodiesel\b/u, "turbo")
  .replace(/\bdiesel\b/u, "d")
  .replace(/\b(cabriolet|convertible) [a-f]$/u, "$1")
  .replace(/\s+(?:coupe|roadster|cabriolet|convertible|station wagon|wagon|estate|t|[35]-door)(?![a-z])/gu, "")
  // A chassis keeps its wheelbase, which tells it from the finished car of the same code.
  .replace(/\blwb\b(?!.*chassis)/u, ""))

/**
 * The key of the variant a page is about, among those recorded; undefined when none is. Several variants share a type code, so a name has to agree too. A recorded name may give two, separated by a slash.
 */
export const matchVariant = (variants: Readonly<Record<string, Variant>>, title: string, code: string | number | undefined): string | undefined => {
  const coded = Object.entries(variants).filter(([, variant]) => variant.code === code)
  const found = (name: string, recorded: (variant: Readonly<Variant>) => readonly string[]): string | undefined => {
    const wanted = normalisedName(name)
    const matches = coded.filter(([, variant]) => recorded(variant).some((each) => normalisedName(each) === wanted) && protectedAlike(name, variant.name))
    if (matches.length > 1) throw new Error(`${title} (${String(code)}) matches ${matches.map(([key]) => key).join(" and ")}`)

    return matches[0]?.[0]
  }
  const names = titleNames(title)

  // Without its body word a name is matched only against a record of one name, so that two cars are never folded into it.
  const attempts = [
    ...names.map((name) => () => found(name, (variant) => [variant.name])),
    ...names.map((name) => () => found(name, (variant) => [variant.name, ...variant.name.split(" / ")])),
    ...names.map((name) => () => found(bare(name), (variant) => (variant.name.includes(" / ") ? [] : [bare(variant.name)]))),
  ]

  // Each is tried only where those before it found nothing.
  const strict = attempts.reduce<string | undefined>((key, attempt) => key ?? attempt(), undefined)
  if (strict !== undefined) return strict

  // Where the loose form fits several records it says nothing about which, so none is chosen.
  const wanted = new Set(names.map(loose))
  const fitting = coded.filter(([, variant]) => !variant.name.includes(" / ") && wanted.has(loose(variant.name)) && protectedAlike(title, variant.name))

  return fitting.length === 1 ? fitting[0]?.[0] : undefined
}

export type PageSource = Exclude<Source, string>

/**
 * The variant with what the archive's pages say and those pages as sources. A fact that differs from what another source says becomes disputed; one that only the archive says is replaced.
 */
export const mergeVariant = (variant: Readonly<Variant>, fields: Readonly<Fields>, pages: readonly PageSource[]): Variant => {
  const urls = new Set(pages.map(({ url }) => url))
  const fromArchive = (entry: Source): boolean => urls.has(urlOf(entry))
  const others = (variant.sources ?? []).filter((entry) => !fromArchive(entry))
  const onlyArchive = others.length === 0
  const merged: Variant = { ...variant, sources: [...others, ...pages] }
  for (const [field, value] of Object.entries(fields)) {
    const current = merged[field]
    const split = disputed.safeParse(current)
    if (split.success) {
      const rest = split.data.disputed.map((said) => ({ value: said.value, sources: said.sources.filter((entry) => !fromArchive(entry)) })).filter((said) => said.sources.length > 0)
      const agreed = rest.some((said) => said.value === value)
      const next = agreed ? rest.map((said) => said.value === value ? { value, sources: [...said.sources, ...pages] } : said) : [...rest, { value, sources: [...pages] }]
      const [only] = next
      merged[field] = next.length === 1 && only !== undefined ? only.value : { disputed: next }
    }
    else if (current === undefined || current === value || onlyArchive) merged[field] = value
    // The name and the code identify the variant, so matching has already settled them.
    else if (field !== "code") merged[field] = { disputed: [{ value: current, sources: others }, { value, sources: [...pages] }] }
  }

  return merged
}

/** Whether a record states a value, on its own or as one side of a dispute. */
export const states = (recorded: unknown, value: string | number): boolean => {
  if (recorded === value) return true
  const split = disputed.safeParse(recorded)

  return split.success && split.data.disputed.some((said) => said.value === value)
}
