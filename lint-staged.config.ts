import type { Configuration } from "lint-staged"

const config: Configuration = {
  "*.{ts,tsx,json,md}": "eslint --fix --cache --max-warnings 0 --no-warn-ignored",
}

export default config
