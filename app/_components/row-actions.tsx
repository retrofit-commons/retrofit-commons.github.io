"use client"

import type { ReactNode } from "react"
import { correctionUrl, sourceUrl } from "../../src/github.ts"
import * as styles from "./row-actions.css.ts"

/**
 * The actions for one row or fact, as icons that name what they are about to a screen reader.
 * Drawn in the browser's half so that a page carries each row's few words once, not the addresses built from them a second time.
 */
export function RowActions({ name, path, files, says }: Readonly<{ name: string; path: string; files: readonly string[]; says: string }>): ReactNode {
  const [file] = files

  return (
    <span className={styles.actions} data-pagefind-ignore>
      <a className={styles.correct} href={correctionUrl(name, path, files, says)} aria-label={`Suggest a correction to ${name}`} title="Suggest a correction" />
      {file === undefined ? null : <a className={styles.source} href={sourceUrl(file)} aria-label={`View the source of ${name}`} title="View source" />}
    </span>
  )
}
