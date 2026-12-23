/** Reading a page of the archive: its title, where it sits, and each labelled fact on it. */

export interface Property {
  /** The archive's own name for the field, such as `PKW_TECH_DATA_PKW_GROUP3_PKW_KUPPLUNG`, without the block's number. */
  code: string
  /** The name of the block the field repeats in, such as one gearbox of several; empty when the field does not repeat. */
  block: string
  label: string
  value: string
}
export interface Crumb { oid: string, name: string }

const entities: Readonly<Record<string, string>> = { amp: "&", apos: "'", gt: ">", lt: "<", nbsp: " ", quot: "\"" }
const hexadecimal = 16
const decimal = 10

/** The text of a piece of HTML: tags removed, character references read. */
export const textOf = (html: string): string => html
  .replace(/<[^>]*>/gu, " ")
  .replace(/&(#x?)?([0-9a-z]+);/giu, (whole, number: string | undefined, name: string) => {
    if (number === undefined) return entities[name] ?? whole

    return String.fromCodePoint(Number.parseInt(name, number.endsWith("x") ? hexadecimal : decimal))
  })
  .replace(/\s+/gu, " ")
  .trim()

export const titleOf = (html: string): string | undefined => {
  const heading = /<h1[^>]*>([\s\S]*?)<\/h1>/u.exec(html)?.[1]

  return heading === undefined ? undefined : textOf(heading)
}

/** The pages above this one and this one, outermost first. */
export const crumbsOf = (html: string): Crumb[] => [...html.matchAll(/<li class="breadcrumb-item[^"]*"><a href="[^"]*[?&]oid=(\d+)[^"]*">([\s\S]*?)<\/a>/gu)]
  .map(([, oid = "", name = ""]) => ({ oid, name: textOf(name) }))

/** The names of the tabs that hold repeated blocks, by group and number: `PKW-GROUP31` is the first block of group 3. */
const blockNames = (html: string): Map<string, string> => new Map([...html.matchAll(/href="#INFOTYPE-[A-Z]+-TECH-DATA([A-Z]+-GROUP\d+)"[^>]*>([\s\S]*?)<\/a>/gu)]
  .map(([, id = "", name = ""]) => [id.replaceAll("-", "_"), textOf(name)]))

export const propertiesOf = (html: string): Property[] => {
  const names = blockNames(html)

  return [...html.matchAll(/<li class="property ([^"]+)"><span class="property-label">([\s\S]*?)<span class="hidden">[^<]*<\/span><\/span><div class="property-value">([\s\S]*?)<\/div><\/li>/gu)].map(([, name = "", label = "", value = ""]) => {
    const [, group = "", number = ""] = /(GROUP\d+)\[(\d+)\]/u.exec(name) ?? []
    const prefix = /^([A-Z]+)_TECH_DATA/u.exec(name)?.[1] ?? ""
    const block = number === "" ? "" : names.get(`${prefix}_${group}${number}`) ?? number

    return { code: name.replace(/\[\d+\]/u, ""), block, label: textOf(label), value: textOf(value) }
  })
}
