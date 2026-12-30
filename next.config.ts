import { createVanillaExtractPlugin } from "@vanilla-extract/next-plugin"
import type { NextConfig } from "next"

/* A static export for GitHub Pages, which serves "page.html" at "/page", so addresses need no extension. */
const config: NextConfig = {
  output: "export",
  images: { unoptimized: true },
  poweredByHeader: false,
  // Types are checked by the project's own command, which covers every file.
  typescript: { ignoreBuildErrors: true },
  agentRules: false,
  /* Otherwise "next dev" appends upgrade instructions to the README.
     Each worker loads every record, so as many as there are processors would overrun a shared machine's memory and load. */
  experimental: { agentUpgrade: false, optimizePackageImports: ["@mantine/core", "@mantine/hooks"], cpus: 4 },
}

/** The plugin marks its Turbopack support unstable and leaves it off; without it the build fails, as Next builds with Turbopack. */
export default createVanillaExtractPlugin({ unstable_turbopack: { mode: "auto" } })(config)
