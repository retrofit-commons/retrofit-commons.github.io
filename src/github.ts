import { siteUrl } from "./social.ts"

/* Addresses on GitHub of where the data is kept and where a change to it is asked for. */

export const repository = "https://github.com/retrofit-commons/retrofit-commons.github.io"

/** The longest value put into an issue's address, so that the whole address stays within what GitHub accepts. */
const longest = 600

/** A file of the repository as GitHub shows it. */
export const sourceUrl = (file: string): string => `${repository}/blob/main/${file}`

/** The folder a file is in, as GitHub lists it: where a new file about the same thing goes. */
export const folderUrl = (file: string): string => `${repository}/tree/main/${file.slice(0, file.lastIndexOf("/"))}`

/** A folder of the repository as GitHub lists it. */
export const directoryUrl = (directory: string): string => `${repository}/tree/main/${directory}`

/** The issue forms, by the name of their file under `.github/ISSUE_TEMPLATE/`. */
export type Form = "correct-or-add" | "add-a-part" | "report-a-fitment"

/** A new issue on a form, with the fields named by their ids already filled in. */
export function issueUrl(form: Form, title: string, fields: Readonly<Record<string, string>> = {}): string {
  const values = Object.entries(fields).map(([id, value]): [string, string] => [id, value.length > longest ? `${value.slice(0, longest)}...` : value])

  return `${repository}/issues/new?${new URLSearchParams([["template", `${form}.yml`], ["title", title], ...values]).toString()}`
}

/** What an issue about something on the site starts with: the page's own address, which holds none of the reader's choices, and the files that say it. */
export function about(path: string, files: readonly string[]): Record<string, string> {
  return { record: `${siteUrl}${path}`, file: files.join("\n") }
}

/** An issue offering a part, with what is already known of it and the page it was offered from. */
export function partUrl(path: string, known: Readonly<{ category?: string; manufacturer?: string }> = {}): string {
  return issueUrl("add-a-part", "Part: ", { ...known, notes: `Offered from ${siteUrl}${path}` })
}

/** An issue reporting a fitment from a page that names neither the host nor the part. */
export function fitmentUrl(path: string): string {
  return issueUrl("report-a-fitment", "Fitment: ", { notes: `Offered from ${siteUrl}${path}` })
}

/** An issue saying something recorded is wrong. */
export function correctionUrl(name: string, path: string, files: readonly string[], current = ""): string {
  return issueUrl("correct-or-add", `Correction: ${name}`, { ...about(path, files), ...(current === "" ? {} : { current }) })
}

/** An issue offering something not yet recorded about a thing. */
export function additionUrl(name: string, path: string, files: readonly string[]): string {
  return issueUrl("correct-or-add", `Addition: ${name}`, about(path, files))
}
