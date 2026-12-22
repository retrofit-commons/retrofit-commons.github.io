import { Anchor, Text, Title } from "@mantine/core"
import type { ReactNode } from "react"
import { Shell } from "./_components/shell.tsx"

export default function NotFound(): ReactNode {
  return (
    <Shell path="/404">
      <Title order={1} mb="md">
        Page not found
      </Title>
      <Text>
        Nothing is at this address. Search, or start from the <Anchor href="/">home page</Anchor>.
      </Text>
    </Shell>
  )
}
