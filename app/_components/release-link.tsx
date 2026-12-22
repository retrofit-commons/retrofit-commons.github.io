"use client"

import type { ReactNode } from "react"
import { useState } from "react"
import { age, type Release } from "../../src/release.ts"

export function ReleaseLink({ release, repository }: Readonly<{ release: Release; repository: string }>): ReactNode {
  const date = new Date(release.date)
  const released = `Released ${date.toLocaleDateString("en-GB", { dateStyle: "long", timeZone: "UTC" })}`
  // The age is worked out on hover, so a page left open does not show a stale one.
  const [title, setTitle] = useState(released)
  const update = (): void => {
    setTitle(`${released}, ${age(date, new Date())}`)
  }

  return (
    <a className="release" href={`${repository}/releases/tag/${release.tag}`} title={title} onMouseEnter={update} onFocus={update}>
      {release.tag}
    </a>
  )
}
