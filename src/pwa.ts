import { siteName } from "./social.ts"

const background = "#242424"
const foreground = "#a8b1ff"

interface Icon {
  file: string
  size: number
  purpose: "any" | "maskable"
}

/** The icons the manifest names. The build draws them, so no image file is committed. */
export const icons: readonly Icon[] = [
  { file: "icons/icon-192.png", size: 192, purpose: "any" },
  { file: "icons/icon-512.png", size: 512, purpose: "any" },
  { file: "icons/maskable-512.png", size: 512, purpose: "maskable" },
]

export const touchIcon = { file: "icons/apple-touch-icon.png", size: 180 } as const

/**
 * The initials sit inside the central circle that a launcher keeps when it masks an icon, so one drawing serves both purposes.
 */
export const iconSvg = [
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">`,
  `<rect width="512" height="512" fill="${background}"/>`,
  `<text x="256" y="322" text-anchor="middle" font-family="Helvetica, Arial, 'DejaVu Sans', sans-serif" font-size="184" font-weight="bold" fill="${foreground}">RC</text>`,
  `</svg>`,
].join("")

/** The tab icon. Its letters are paths, so that they do not depend on the reader's fonts, and fill the square to stay legible when small. */
export const favicon = {
  file: "icons/favicon.svg",
  type: "image/svg+xml",
  svg: [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">`,
    `<rect width="32" height="32" rx="6" fill="${background}"/>`,
    `<g fill="none" stroke="${foreground}" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round">`,
    `<path d="M5 24V8h4.5a4.5 4.5 0 0 1 0 9H5m5 0 4.5 7"/>`,
    `<path d="M27 10.5a5.5 8 0 1 0 0 11"/>`,
    `</g></svg>`,
  ].join(""),
} as const

export const manifest = {
  $schema: "https://json.schemastore.org/web-manifest-combined.json",
  name: siteName,
  short_name: "Retrofit",
  lang: "en-GB",
  id: "/",
  start_url: "/",
  scope: "/",
  display: "standalone",
  background_color: background,
  theme_color: background,
  icons: icons.map(({ file, size, purpose }) => ({ src: `/${file}`, sizes: `${String(size)}x${String(size)}`, type: "image/png", purpose })),
} as const
