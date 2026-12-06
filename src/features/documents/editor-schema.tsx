import { BlockNoteSchema, createCodeBlockSpec, createHeadingBlockSpec, defaultBlockSpecs, type BlockSpecs, type PartialBlock } from '@blocknote/core'
import { createReactBlockSpec } from '@blocknote/react'
import { Info } from 'lucide-react'
import { attachmentId } from '@/lib/storage/file-rules'
import type { Json } from '@/types/database.generated'

const callout = createReactBlockSpec({ type: 'callout', propSchema: {}, content: 'inline' }, {
  render: ({ contentRef }) => <div className="my-1 flex w-full min-w-0 items-start gap-2 rounded-md border border-primary/20 bg-primary/10 px-3 py-2">
    <span contentEditable={false}><Info size={18} className="mt-0.5 shrink-0 text-primary" aria-label="Aviso" /></span>
    <div ref={contentRef} className="min-w-0 flex-1" />
  </div>,
})()

const heading = createHeadingBlockSpec({ allowToggleHeadings: true })

export const schema = BlockNoteSchema.create({
  blockSpecs: {
    ...defaultBlockSpecs,
    heading: {
      ...heading,
      // BlockNote's heading declaration makes the toggle prop optional even when enabled.
      implementation: heading.implementation as unknown as BlockSpecs[string]['implementation'],
      config: {
        ...heading.config,
        propSchema: {
          ...heading.config.propSchema,
          isToggleable: heading.config.propSchema.isToggleable ?? { default: false, optional: true } as const,
        },
      },
    },
    callout,
    codeBlock: createCodeBlockSpec({
      defaultLanguage: 'text',
      supportedLanguages: {
        text: { name: 'Texto' }, javascript: { name: 'JavaScript' }, typescript: { name: 'TypeScript' },
        python: { name: 'Python' }, json: { name: 'JSON' },
      },
    }),
  },
})

export type DocumentBlock = PartialBlock<typeof schema.blockSchema, typeof schema.inlineContentSchema, typeof schema.styleSchema>
const media = new Set(['image', 'file', 'audio', 'video'])

export function toEditorBlocks(content: Json): DocumentBlock[] {
  if (!Array.isArray(content)) throw new Error('El documento tiene un formato que no pudimos abrir.')
  const clean = (items: Json[]): Json[] => items.map((block) => {
    if (!block || typeof block !== 'object' || Array.isArray(block) || typeof block.type !== 'string' || !Object.hasOwn(schema.blockSchema, block.type)) {
      throw new Error('El documento contiene un bloque que no pudimos abrir.')
    }
    const props = block.props
    const url = props && typeof props === 'object' && !Array.isArray(props) ? props.url : undefined
    return {
      ...block,
      ...(media.has(block.type) && typeof url === 'string' && url && !attachmentId(url) ? { props: { ...props as object, url: '' } } : {}),
      ...(Array.isArray(block.children) ? { children: clean(block.children) } : {}),
    }
  })
  const blocks = clean(content) as unknown as DocumentBlock[]
  return blocks.length ? blocks : [{ type: 'paragraph' }]
}
