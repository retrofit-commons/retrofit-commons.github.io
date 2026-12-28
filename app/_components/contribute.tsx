import { Anchor, Group } from "@mantine/core"
import { FilePlus2, FileText, Folder, MessageSquareWarning } from "lucide-react"
import type { ReactNode } from "react"
import { sourceUrl } from "../../src/github.ts"

/** One thing that can be done on GitHub about what is shown. */
export interface Action {
  label: string
  href: string
  icon: "correct" | "add" | "file" | "folder"
}

const icons = { correct: MessageSquareWarning, add: FilePlus2, file: FileText, folder: Folder }

/** A link to each file that says something, named where there is more than one. */
export function fileActions(files: readonly string[]): Action[] {
  return files.map((file) => ({ label: files.length === 1 ? "View source" : `Source: ${file.slice("data/".length)}`, href: sourceUrl(file), icon: "file" }))
}

/** Links that ask for a change to what is shown, or lead to where it is kept. They are left out of search. */
export function Contribute({ actions }: Readonly<{ actions: readonly Action[] }>): ReactNode {
  return (
    <Group component="nav" aria-label="Improve this page" gap="md" mb="md" style={{ rowGap: 0 }} data-pagefind-ignore>
      {actions.map(({ label, href, icon }) => {
        const Icon = icons[icon]

        return (
          <Anchor key={href} href={href} size="sm" display="inline-flex" mih={24} style={{ alignItems: "center", gap: 4, overflowWrap: "anywhere" }}>
            <Icon size={14} aria-hidden="true" />
            {label}
          </Anchor>
        )
      })}
    </Group>
  )
}
