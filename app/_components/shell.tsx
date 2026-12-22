import { ChevronDown } from "lucide-react"
import type { ReactNode } from "react"
import { prune } from "../../src/navigation.ts"
import { latestRelease } from "../../src/release-tag.ts"
import { site } from "../../src/site.ts"
import { siteName } from "../../src/social.ts"
import { Menu } from "./menu.tsx"
import { ReleaseLink } from "./release-link.tsx"
import { Search } from "./search.tsx"
import { Sidebar } from "./sidebar.tsx"
import { ThemeToggle } from "./theme-toggle.tsx"

export const repository = "https://github.com/retrofit-commons/retrofit-commons.github.io"

const sections = [
  { text: "Items", link: "/items" },
  { text: "Compatibility", link: "/compatibility" },
  {
    text: "Reference",
    items: [
      { text: "Issues", link: "/issues" },
      { text: "Resources", link: "/resources" },
      { text: "Organisations", link: "/organisations" },
    ],
  },
  { text: "Systems", link: "/systems" },
  { text: "Hardware", link: "/hardware" },
  { text: "Software", link: "/software" },
  { text: "Contributing", link: "/CONTRIBUTING" },
  { text: "GitHub", link: repository },
]

let release: ReturnType<typeof latestRelease> | undefined

/** What every page has around its content. */
export function Shell({ path, children }: Readonly<{ path: string; children: ReactNode }>): ReactNode {
  release ??= latestRelease(process.cwd())
  const entry = ({ text, link }: Readonly<{ text: string; link: string }>) => (
    <a key={link} href={link} aria-current={link === path ? "page" : undefined}>
      {text}
    </a>
  )

  return (
    <>
      <header>
        <Menu />
        <a className="home" href="/">
          {siteName}
        </a>
        <Search />
        <nav aria-label="Sections">
          {sections.map((section) =>
            section.items === undefined ? (
              entry(section)
            ) : (
              <details key={section.text}>
                <summary>
                  {section.text}
                  <ChevronDown size={14} aria-hidden="true" />
                </summary>
                <div>{section.items.map((each) => entry(each))}</div>
              </details>
            ),
          )}
        </nav>
        {release === null ? null : <ReleaseLink release={release} repository={repository} />}
        <ThemeToggle />
      </header>
      <div className="layout">
        <Sidebar items={prune(site().navigation, path)} path={path} />
        <main>{children}</main>
      </div>
      <footer>
        <a href="/licences">Licences</a>
      </footer>
    </>
  )
}
