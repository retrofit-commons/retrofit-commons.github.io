"use client"

import { Anchor, Tooltip } from "@mantine/core"
import { type ReactNode, useState } from "react"
import { age, type Release } from "../../src/release.ts"

export function ReleaseLink({ release, repository, label = "" }: Readonly<{ release: Release; repository: string; label?: string }>): ReactNode {
  const date = new Date(release.date)
  const released = `Released ${date.toLocaleDateString("en-GB", { dateStyle: "long", timeZone: "UTC" })}`
  // The age is worked out on hover, so a page left open does not show a stale one.
  const [title, setTitle] = useState(released)
  const update = (): void => {
    setTitle(`${released}, ${age(date, new Date())}`)
  }

  return (
    <Tooltip label={title} events={{ hover: true, focus: true, touch: false }}>
      <Anchor size="xs" href={`${repository}/releases/tag/${release.tag}`} onMouseEnter={update} onFocus={update}>
        {label}
        {release.tag}
      </Anchor>
    </Tooltip>
  )
}
