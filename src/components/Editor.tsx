import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { applyTheme, currentTheme, themes } from '../lib/themes'

export type Mode = 'NORMAL' | 'INSERT' | 'COMMAND'

const names = Object.keys(themes)

const INITIAL = `" ~/.likhithrc
" click here → i to edit · Esc to stop · : for commands

set name="Likhith S J"
set role="CS engineer · security"
set focus=network,iot,adversarial-ml
set langs=python,typescript,c
set editor=vim

" try it:
" :colorscheme ${names.join(' | ')}`

type Props = { mode: Mode; setMode: (m: Mode) => void }

export default function Editor({ mode, setMode }: Props) {
  const [text, setText] = useState(INITIAL)
  const [cmd, setCmd] = useState('')
  const [msg, setMsg] = useState('')
  const [theme, setTheme] = useState(currentTheme)
  const areaRef = useRef<HTMLTextAreaElement>(null)
  const cmdRef = useRef<HTMLInputElement>(null)
  const gutterRef = useRef<HTMLDivElement>(null)

  const lineCount = text.split('\n').length

  // keep the theme name in sync if the theme changes from somewhere else
  useEffect(() => {
    const onTheme = () => setTheme(currentTheme())
    window.addEventListener('themechange', onTheme)
    return () => window.removeEventListener('themechange', onTheme)
  }, [])

  const toNormal = () => {
    setMode('NORMAL')
    setCmd('')
    requestAnimationFrame(() => areaRef.current?.focus())
  }

  const switchTheme = (name: string) => {
    if (applyTheme(name)) {
      setTheme(name)
      setMsg(`colorscheme ${name}`)
    } else {
      setMsg(`E185: Cannot find color scheme '${name}'`)
    }
  }

  const execute = (raw: string) => {
    const [c, ...rest] = raw.trim().split(/\s+/)
    const arg = rest.join(' ')
    switch (c) {
      case 'colorscheme':
      case 'colo':
        if (!arg) setMsg(`${theme}  (available: ${names.join(', ')})`)
        else switchTheme(arg)
        break
      case 'w':
      case 'wq':
        setMsg("E45: 'readonly' option is set — it's a portfolio")
        break
      case 'q':
      case 'q!':
        setMsg('nice try. nobody ever leaves vim.')
        break
      case 'e!':
        setText(INITIAL)
        setMsg('reverted')
        break
      case 'help':
        setMsg(':colorscheme <name> · :e! revert · i insert · Esc normal')
        break
      case '':
        setMsg('')
        break
      default:
        setMsg(`E492: Not an editor command: ${raw.trim()}`)
    }
  }

  const onAreaKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (mode === 'INSERT') {
      if (e.key === 'Escape') {
        e.preventDefault()
        setMode('NORMAL')
      }
      return
    }
    if (e.key === 'i') {
      e.preventDefault()
      setMode('INSERT')
    } else if (e.key === ':') {
      e.preventDefault()
      setMode('COMMAND')
      setMsg('')
      requestAnimationFrame(() => cmdRef.current?.focus())
    }
  }

  const onCmdKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      execute(cmd)
      toNormal()
    } else if (e.key === 'Escape') {
      toNormal()
    }
  }

  const onAreaBlur = () => {
    if (mode === 'INSERT') setMode('NORMAL')
  }

  const onCmdBlur = () => {
    setMode('NORMAL')
    setCmd('')
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <div ref={gutterRef} className="select-none overflow-hidden pr-3 text-right leading-6 text-dim">
          {Array.from({ length: lineCount }, (_, i) => (
            <div key={i}>{i + 1}</div>
          ))}
        </div>
        <textarea
          ref={areaRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onAreaKey}
          onBlur={onAreaBlur}
          onScroll={(e) => {
            if (gutterRef.current) gutterRef.current.scrollTop = e.currentTarget.scrollTop
          }}
          readOnly={mode !== 'INSERT'}
          spellCheck={false}
          wrap="off"
          className="min-h-0 flex-1 resize-none bg-transparent leading-6 text-fg caret-accent outline-none"
        />
      </div>

      <div className="mt-2 flex h-6 items-center border-t border-line pt-1 text-xs">
        {mode === 'COMMAND' ? (
          <>
            <span className="text-accent">:</span>
            <input
              ref={cmdRef}
              value={cmd}
              onChange={(e) => setCmd(e.target.value)}
              onKeyDown={onCmdKey}
              onBlur={onCmdBlur}
              spellCheck={false}
              autoComplete="off"
              autoCapitalize="off"
              className="flex-1 bg-transparent text-fg outline-none"
            />
          </>
        ) : (
          <>
            <span className={mode === 'INSERT' ? 'font-bold text-accent' : 'text-dim'}>
              {mode === 'INSERT' ? '-- INSERT --' : msg || 'click, then press : for commands'}
            </span>
            <span className="ml-auto text-dim">{theme}</span>
          </>
        )}
      </div>

      <div className="mt-2 flex flex-wrap gap-2 lg:hidden">
        {names.map((n) => (
          <button
            key={n}
            onClick={() => switchTheme(n)}
            className={`border px-2 py-0.5 text-xs ${n === theme ? 'border-accent text-accent' : 'border-line text-dim'}`}
          >
            {n}
          </button>
        ))}
      </div>
    </div>
  )
}