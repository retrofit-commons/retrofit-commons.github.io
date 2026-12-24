/** The rows of comma-separated text, where a field in double quotes may hold commas, line breaks and doubled quotes. */
export const rowsOf = (text: string): string[][] => {
  const rows: string[][] = []
  let row: string[] = []
  for (const [, quoted, plain = "", end = ""] of text.matchAll(/(?:"((?:[^"]|"")*)"|([^,\r\n]*))(,|\r?\n|$)/gu)) {
    row.push(quoted === undefined ? plain : quoted.replaceAll("\"\"", "\""))
    if (end !== ",") {
      if (row.length > 1 || row[0] !== "") rows.push(row)
      row = []
    }
  }

  return rows
}
