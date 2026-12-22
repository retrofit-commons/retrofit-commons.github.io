import { site } from "../../src/site.ts"

export const dynamic = "force-static"

export function GET(): Response {
  return Response.json(site().navigation)
}
