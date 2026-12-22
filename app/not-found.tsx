import type { ReactNode } from "react"
import { Shell } from "./_components/shell.tsx"

export default function NotFound(): ReactNode {
  return (
    <Shell path="/404">
      <h1>Page not found</h1>
      <p>
        Nothing is at this address. Search, or start from the <a href="/">home page</a>.
      </p>
    </Shell>
  )
}
