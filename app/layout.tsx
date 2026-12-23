import { ColorSchemeScript, mantineHtmlProps } from "@mantine/core"
import type { Metadata, Viewport } from "next"
import type { ReactNode } from "react"
import { touchIcon } from "../src/pwa.ts"
import { siteDescription, siteName, siteUrl } from "../src/social.ts"
import { site } from "../src/site.ts"
import { unitKeys } from "../src/unit.ts"
import { CarryUnit } from "./_components/carry-unit.tsx"
import { ServiceWorker } from "./_components/service-worker.tsx"
import { Providers } from "./_theme/providers.tsx"
import { colorSchemeKey } from "./_theme/scheme.ts"
// Only the styles of the components the site uses, in the order Mantine gives them, since every page carries them all.
import "@mantine/core/styles/baseline.css"
import "@mantine/core/styles/default-css-variables.css"
import "@mantine/core/styles/global.css"
import "@mantine/core/styles/ScrollArea.css"
import "@mantine/core/styles/UnstyledButton.css"
import "@mantine/core/styles/VisuallyHidden.css"
import "@mantine/core/styles/Paper.css"
import "@mantine/core/styles/Popover.css"
import "@mantine/core/styles/CloseButton.css"
import "@mantine/core/styles/Stack.css"
import "@mantine/core/styles/Group.css"
import "@mantine/core/styles/Loader.css"
import "@mantine/core/styles/Overlay.css"
import "@mantine/core/styles/ModalBase.css"
import "@mantine/core/styles/Input.css"
import "@mantine/core/styles/InlineInput.css"
import "@mantine/core/styles/Chip.css"
import "@mantine/core/styles/Checkbox.css"
import "@mantine/core/styles/Combobox.css"
import "@mantine/core/styles/Pill.css"
import "@mantine/core/styles/PillsInput.css"
import "@mantine/core/styles/Flex.css"
import "@mantine/core/styles/Accordion.css"
import "@mantine/core/styles/ActionIcon.css"
import "@mantine/core/styles/Alert.css"
import "@mantine/core/styles/Anchor.css"
import "@mantine/core/styles/AppShell.css"
import "@mantine/core/styles/Burger.css"
import "@mantine/core/styles/Button.css"
import "@mantine/core/styles/Code.css"
import "@mantine/core/styles/Divider.css"
import "@mantine/core/styles/List.css"
import "@mantine/core/styles/Mark.css"
import "@mantine/core/styles/Menu.css"
import "@mantine/core/styles/Modal.css"
import "@mantine/core/styles/NavLink.css"
import "@mantine/core/styles/Pagination.css"
import "@mantine/core/styles/Table.css"
import "@mantine/core/styles/TableOfContents.css"
import "@mantine/core/styles/Text.css"
import "@mantine/core/styles/Title.css"
import "@mantine/core/styles/Tooltip.css"
import "@mantine/core/styles/Typography.css"

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: siteName, template: `%s | ${siteName}` },
  description: siteDescription,
  icons: { apple: `/${touchIcon.file}` },
}

export const viewport: Viewport = { themeColor: "#242424", width: "device-width", initialScale: 1 }

export default function Layout({ children }: Readonly<{ children: ReactNode }>): ReactNode {
  return (
    <html lang="en-GB" {...mantineHtmlProps}>
      <head>
        {/* The site has its own dark theme, which Dark Reader would repaint and get wrong. */}
        <meta name="darkreader-lock" />
        {/* Sets the chosen scheme before the first paint, so that it does not flash. */}
        <ColorSchemeScript defaultColorScheme="auto" localStorageKey={colorSchemeKey} />
      </head>
      <body>
        <Providers>{children}</Providers>
        <ServiceWorker />
        <CarryUnit keys={unitKeys(site().model)} />
      </body>
    </html>
  )
}
