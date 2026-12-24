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

/** The names of the characters from no-break space onwards, in the order of their code points. */
const latin1 = "nbsp iexcl cent pound curren yen brvbar sect uml copy ordf laquo not shy reg macr deg plusmn sup2 sup3 acute micro para middot cedil sup1 ordm raquo frac14 frac12 frac34 iquest Agrave Aacute Acirc Atilde Auml Aring AElig Ccedil Egrave Eacute Ecirc Euml Igrave Iacute Icirc Iuml ETH Ntilde Ograve Oacute Ocirc Otilde Ouml times Oslash Ugrave Uacute Ucirc Uuml Yacute THORN szlig agrave aacute acirc atilde auml aring aelig ccedil egrave eacute ecirc euml igrave iacute icirc iuml eth ntilde ograve oacute ocirc otilde ouml divide oslash ugrave uacute ucirc uuml yacute thorn yuml".split(" ")
const firstLatin1 = 160

const entities: Readonly<Record<string, string>> = {
  ...Object.fromEntries(latin1.map((name, index) => [name, String.fromCodePoint(firstLatin1 + index)])),
  amp: "&", apos: "'", gt: ">", lt: "<", nbsp: " ", quot: "\"", ndash: "–", mdash: "—", lsquo: "‘", rsquo: "’", sbquo: "‚", ldquo: "“", rdquo: "”", bdquo: "„", hellip: "…", bull: "•", prime: "′", Prime: "″", trade: "™", euro: "€", minus: "−", le: "≤", ge: "≥", rarr: "→", larr: "←", Scaron: "Š", scaron: "š", OElig: "Œ", oelig: "œ",
}
const hexadecimal = 16
const decimal = 10

/** The text of a piece of HTML: tags removed, character references read. */
export const textOf = (html: string): string => html
  .replace(/<[^>]*>/gu, " ")
  .replace(/&(#x?)?([0-9a-z]+);/giu, (whole, number: string | undefined, name: string) => {
    if (number === undefined) {
      const character = entities[name]
      if (character === undefined) throw new Error(`unknown character reference ${whole}`)

      return character
    }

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

  const labelled = [...html.matchAll(/<li class="property ([^"]+)"><span class="property-label">([\s\S]*?)<span class="hidden">[^<]*<\/span><\/span><div class="property-value">([\s\S]*?)<\/div><\/li>/gu)].map(([, name = "", label = "", value = ""]) => {
    const [, group = "", number = ""] = /(GROUP\d+)\[(\d+)\]/u.exec(name) ?? []
    const prefix = /^([A-Z]+)_TECH_DATA/u.exec(name)?.[1] ?? ""
    const block = number === "" ? "" : names.get(`${prefix}_${group}${number}`) ?? number

    return { code: name.replace(/\[\d+\]/u, ""), block, label: textOf(label), value: textOf(value) }
  })
  // A list of events writes each fact without a label.
  const listed = [...html.matchAll(/<li class="property[^"]*">\s*<div class="value property-value (\w+)[^"]*">([\s\S]*?)<\/div>\s*<\/li>/gu)].map(([, code = "", value = ""]) => ({ code, block: "", label: "", value: textOf(value) }))

  return [...labelled, ...listed]
}
