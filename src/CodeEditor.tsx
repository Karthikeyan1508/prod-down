import { useEffect, useRef } from 'react'
import { useSim } from './model'
import { Compartment } from '@codemirror/state'
import { EditorView, basicSetup } from 'codemirror'
import { javascript } from '@codemirror/lang-javascript'
import { oneDark } from '@codemirror/theme-one-dark'
export default function CodeEditor({
  source,
  onChange,
}: {
  source: string
  onChange: (str: string) => void
}) {
  const { light } = useSim()
  const theme = useRef(new Compartment())
  const root = useRef<HTMLDivElement>(null),
    ref = useRef<EditorView | null>(null)
  useEffect(() => {
    const editor = (ref.current = new EditorView({
      parent: root.current!,
      doc: source,
      extensions: [
        basicSetup,
        javascript(),
        theme.current.of(light ? [] : oneDark),
        EditorView.lineWrapping,
        EditorView.contentAttributes.of({ 'aria-label': 'Edit patch', spellcheck: 'false' }),
        EditorView.updateListener.of((u) => {
          if (u.docChanged) onChange(u.state.doc.toString())
        }),
      ],
    }))
    return () => editor.destroy()
  }, [])
  useEffect(() => {
    ref.current?.dispatch({ effects: theme.current.reconfigure(light ? [] : oneDark) })
  }, [light])
  useEffect(() => {
    const view = ref.current
    if (view && view.state.doc.toString() !== source)
      view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: source } })
  }, [source])
  return <div className="editor" ref={root} />
}
