"use client"

import { Anchor, AppShell, Box, Burger, Divider, Group, Menu, NavLink, ScrollArea, UnstyledButton } from "@mantine/core"
import { useDisclosure } from "@mantine/hooks"
import { ChevronDown } from "lucide-react"
import type { JSX, ReactNode } from "react"
import type { Branch } from "../../src/navigation.ts"
import type { Release } from "../../src/release.ts"
import { siteName } from "../../src/social.ts"
import { plain } from "../_theme/theme.css.ts"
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
  const [opened, { toggle }] = useDisclosure(false)
  const current = (link: string): "page" | undefined => (link === path ? "page" : undefined)
  const entry = ({ text, link }: Readonly<{ text: string; link: string }>): JSX.Element => (
    <Anchor key={link} href={link} size="sm" className={link === path ? undefined : plain} aria-current={current(link)}>
      {text}
    </Anchor>
  )
  const drawerEntry = ({ text, link }: Readonly<{ text: string; link: string }>): JSX.Element => <NavLink key={link} href={link} label={text} active={link === path} aria-current={current(link)} />
  const released = release === null ? null : <ReleaseLink release={release} repository={repository} />

  return (
    <AppShell padding="md" header={{ height: 56 }} navbar={{ width: 272, breakpoint: "md", collapsed: { mobile: !opened } }}>
      <AppShell.Header>
        <Group h="100%" px="md" gap="sm" wrap="nowrap">
          <Burger opened={opened} onClick={toggle} hiddenFrom="md" size="sm" aria-label="Menu" aria-expanded={opened} />
          <Anchor href="/" fw={700} className={plain} underline="never">
            {siteName}
          </Anchor>
          <Box ml="auto">
            <Search />
          </Box>
          <Group component="nav" aria-label="Sections" gap="md" visibleFrom="md" wrap="nowrap">
            {sections.map((section) =>
              section.items === undefined ? (
                entry(section)
              ) : (
                // The links stay in the page while the menu is closed, so that they can be followed without it.
                <Menu key={section.text} keepMounted>
                  <Menu.Target>
                    <UnstyledButton fz="sm" mih={24}>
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
          <Box visibleFrom="xs">{released}</Box>
          <ThemeToggle />
        </Group>
      </AppShell.Header>
      <AppShell.Navbar p="xs">
        <AppShell.Section grow component={ScrollArea}>
          <Box component="nav" aria-label="Sections" hiddenFrom="md">
            {sections.flatMap((section) => section.items ?? [section]).map((each) => drawerEntry(each))}
            <Box hiddenFrom="xs" px="sm">
              {released}
            </Box>
            <Divider my="xs" />
          </Box>
          <Sidebar items={navigation} path={path} />
        </AppShell.Section>
      </AppShell.Navbar>
      <AppShell.Main>
        {children}
        <Box component="footer" ta="center" mt="xl">
          <Anchor href="/licences" size="sm">
            Licences
          </Anchor>
        </Box>
      </AppShell.Main>
    </AppShell>
  )
}
