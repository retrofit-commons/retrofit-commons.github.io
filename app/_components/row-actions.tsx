"use client"

import { type ReactNode, useEffect, useState } from "react"
import { correctionUrl, sourceUrl } from "../../src/github.ts"
import * as styles from "./row-actions.css.ts"

/**
 * The actions for one row or fact, as icons that name what they are about to a screen reader.
 * Added once the page is in the browser: the addresses are long, and the built site would pass GitHub Pages' size limit carrying two for every row. The page's own links for improving it are in the built page.
 */
export function RowActions({ name, path, files, says }: Readonly<{ name: string; path: string; files: readonly string[]; says: string }>): ReactNode {
  const [file] = files
  const [mounted, setMounted] = useState(false)
  useEffect(() => { setMounted(true) }, [])
  // The room is kept, so that nothing moves when the buttons arrive.
  if (!mounted) return <span className={file === undefined ? styles.room : styles.rooms} />

  return (
    <span className={styles.actions} data-pagefind-ignore>
      <a className={styles.correct} href={correctionUrl(name, path, files, says)} aria-label={`Suggest a correction to ${name}`} title="Suggest a correction" />
      {file === undefined ? null : <a className={styles.source} href={sourceUrl(file)} aria-label={`View the source of ${name}`} title="View source" />}
    </span>
  )
}
