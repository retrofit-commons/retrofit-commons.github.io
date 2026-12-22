import type { MetadataRoute } from "next"
import { manifest } from "../src/pwa.ts"

export const dynamic = "force-static"

export default function webManifest(): MetadataRoute.Manifest {
  return { ...manifest, icons: [...manifest.icons] }
}
