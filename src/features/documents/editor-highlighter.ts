import { createHighlighterCore } from '@shikijs/core'
import { createJavaScriptRegexEngine } from '@shikijs/engine-javascript'

export function createHighlighter() {
  return createHighlighterCore({
    engine: createJavaScriptRegexEngine(),
    langs: [import('@shikijs/langs/javascript'), import('@shikijs/langs/typescript'), import('@shikijs/langs/python'), import('@shikijs/langs/json')],
    themes: [import('@shikijs/themes/light-plus'), import('@shikijs/themes/dark-plus')],
  })
}
