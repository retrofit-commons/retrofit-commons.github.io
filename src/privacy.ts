const vin = /\b(?=[A-HJ-NPR-Z0-9]*[0-9])(?=[A-HJ-NPR-Z0-9]*[A-HJ-NPR-Z])[A-HJ-NPR-Z0-9]{17}\b/i

/* Current UK format only: the older prefix format is indistinguishable from model names such as "E320 CDI".
   The excluded endings keep model names such as "SL55 AMG" from matching. */
const ukRegistration = /\b[A-HJ-PR-Y]{2}[0-9]{2} ?(?!(?:AMG|CDI|CGI|CAN|LED|USB)\b)[A-HJ-PR-Z]{3}\b/

/**
 * Returns one description per reason the file must not be published; empty when there is none.
 * A PDF is accepted only under `public/files/`; its contents are not read.
 */
export function privacyProblems(path: string, content: string): string[] {
  if (/\.pdf$/i.test(path)) {
    return path.startsWith("public/files/") ? [] : [`${path}: a PDF belongs in public/files/`]
  }

  return content.split("\n").flatMap((line, index) => {
    const where = `${path}:${String(index + 1)}`
    const problems: string[] = []
    if (vin.test(line)) problems.push(`${where}: looks like a VIN`)
    if (ukRegistration.test(line)) problems.push(`${where}: looks like a UK registration`)

    return problems
  })
}
