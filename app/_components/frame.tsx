"use client"

import { Anchor, AppShell, Box, Burger, Divider, Group, Menu, NavLink, ScrollArea, Text, UnstyledButton } from "@mantine/core"
import { useDisclosure, useMediaQuery, useWindowEvent } from "@mantine/hooks"
import { ChevronDown } from "lucide-react"
import { type JSX, type ReactNode, useRef } from "react"
import type { Branch } from "../../src/navigation.ts"
import type { Release } from "../../src/release.ts"
import { siteName } from "../../src/social.ts"
import { closedMenu, plain, skipLink } from "../_theme/theme.css.ts"
import { InBrowser } from "./in-browser.tsx"
import { ReleaseLink } from "./release-link.tsx"
import { repository } from "../../src/github.ts"
import { Search } from "./search.tsx"
import { Sidebar } from "./sidebar.tsx"
import { ThemeToggle } from "./theme-toggle.tsx"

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

interface Props {
  path: string
  navigation: readonly Branch[]
  release: Release | null
  children: ReactNode
}

/** The header, the sidebar and the footer. On a narrow screen the sections and sidebar open from the header's button. */
export function Frame({ path, navigation, release, children }: Readonly<Props>): ReactNode {
  const [opened, { toggle, close }] = useDisclosure(false)
  // Mantine's "md", below which the sidebar is a panel over the page.
  const narrow = useMediaQuery("(max-width: 61.99em)")
  const burger = useRef<HTMLButtonElement>(null)
  useWindowEvent("keydown", (event) => {
    // Search is a dialog over the menu, and closes first.
    if (event.key !== "Escape" || !opened || document.querySelector("[role=dialog]") !== null) return
    close()
    burger.current?.focus()
  })
  const within = (link: string): boolean => path.startsWith(`${link}/`)
  // A page under a section marks it too, though it is not that page.
  const current = (link: string): "page" | "true" | undefined => {
    if (link === path) return "page"

    return within(link) ? "true" : undefined
  }
  const entry = ({ text, link }: Readonly<{ text: string; link: string }>): JSX.Element => (
    <Anchor key={link} href={link} size="sm" className={current(link) === undefined ? plain : undefined} aria-current={current(link)}>
      {text}
    </Anchor>
  )
  const drawerEntry = ({ text, link }: Readonly<{ text: string; link: string }>): JSX.Element => <NavLink key={link} href={link} label={text} active={current(link) !== undefined} aria-current={current(link)} />
  const released = release === null ? null : <ReleaseLink release={release} repository={repository} />

  return (
    <AppShell padding="md" header={{ height: 56 }} navbar={{ width: 272, breakpoint: "md", collapsed: { mobile: !opened } }}>
      <Anchor href="#content" size="sm" className={skipLink} onClick={close}>
        Skip to content
      </Anchor>
      <AppShell.Header>
        <Group h="100%" px="md" gap="sm" wrap="nowrap">
          <InBrowser room={<Box w={26} h={26} hiddenFrom="md" />}>
            <Burger ref={burger} opened={opened} onClick={toggle} hiddenFrom="md" size="sm" aria-label="Menu" aria-expanded={opened} />
          </InBrowser>
          <Anchor href="/" fw={700} className={plain} underline="never">
            {siteName}
          </Anchor>
          <Box ml="auto">
            <InBrowser>
              <Search />
            </InBrowser>
          </Box>
          <Group component="nav" aria-label="Sections" gap="sm" visibleFrom="md" wrap="nowrap">
            {sections.map((section) =>
              section.items === undefined ? (
                entry(section)
              ) : (
                // The links stay in the page while the menu is closed, so that they can be followed without it.
                <Menu key={section.text} keepMounted>
                  <Menu.Target>
                    <UnstyledButton fz="sm" mih={24} c={section.items.some(({ link }) => current(link) !== undefined) ? "var(--mantine-color-anchor)" : undefined}>
                      <Group gap={2} wrap="nowrap">
                        {section.text}
                        <ChevronDown size={14} aria-hidden="true" />
                      </Group>
                    </UnstyledButton>
                  </Menu.Target>
                  <Menu.Dropdown>
                    {section.items.map((each) => (
                      <Menu.Item key={each.link} component="a" href={each.link} aria-current={current(each.link)}>
                        {each.text}
                      </Menu.Item>
                    ))}
                  </Menu.Dropdown>
                </Menu>
              ),
            )}
          </Group>
          <Box visibleFrom="md">{released}</Box>
          <InBrowser room={<Box w={34} h={34} />}>
            <ThemeToggle />
          </InBrowser>
        </Group>
      </AppShell.Header>
      <AppShell.Navbar p="xs" role="none" className={opened ? undefined : closedMenu}>
        <AppShell.Section grow component={ScrollArea}>
          <InBrowser>
            <Box component="nav" aria-label="Sections" hiddenFrom="md">
              {sections.flatMap((section) => section.items ?? [section]).map((each) => drawerEntry(each))}
              {release === null ? null : (
                <Box px="sm">
                  <ReleaseLink release={release} repository={repository} label="Release " />
                </Box>
              )}
              <Divider my="xs" />
              <Text size="xs" c="dimmed" px="sm">
                Browse pages
              </Text>
            </Box>
            <Sidebar items={navigation} path={path} />
          </InBrowser>
        </AppShell.Section>
      </AppShell.Navbar>
      {/* A plain box, so that the footer is beside the main landmark and not inside it. */}
      <AppShell.Main renderRoot={(props) => <div {...props} />} inert={opened && narrow}>
        <Box component="main" id="content" tabIndex={-1}>
          {children}
        </Box>
        <Box component="footer" ta="center" mt="xl">
          <Anchor href="/licences" size="sm">
            Licences
          </Anchor>
        </Box>
      </AppShell.Main>
    </AppShell>
  )
}
