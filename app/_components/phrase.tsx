import { Anchor } from "@mantine/core"
import type { ReactNode } from "react"
import type { Phrase as Parts } from "../../src/fits.ts"

/** Words and links in reading order, such as the limits on a claim. */
export function Phrase({ parts }: Readonly<{ parts: Parts }>): ReactNode {
  return parts.map((part, index) =>
    typeof part === "string" ? (
      part
    ) : (
      <Anchor key={index} href={part.link} inherit underline="always">
        {part.text}
      </Anchor>
    ),
  )
}
