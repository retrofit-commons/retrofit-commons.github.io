import type { Theme } from "vitepress"
import DefaultTheme from "vitepress/theme"
import { h } from "vue"
import { PageList, RecordList } from "./record-list.ts"
import RecordPage, { GuideRecord } from "./record-page.ts"
import ReleaseLink from "./release-link.ts"

const theme: Theme = {
  extends: DefaultTheme,
  enhanceApp({ app }) {
    app.component("PageList", PageList)
    app.component("RecordList", RecordList)
    app.component("RecordPage", RecordPage)
  },
  Layout: () => h(DefaultTheme.Layout, null, {
    "nav-bar-content-after": () => h(ReleaseLink),
    "doc-before": () => h(GuideRecord, { show: "context" }),
    "doc-after": () => h(GuideRecord, { show: "rest" }),
  }),
}

export default theme
