import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { files, type VFile } from '../data/files'
import { runFx, type FxKind } from '../lib/bus'
import { applyTheme, currentTheme, themes } from '../lib/themes'

export type Mode = 'NORMAL' | 'INSERT' | 'COMMAND'

const names = Object.keys(themes)
const FUN: FxKind[] = ['matrix', 'hack', 'sl']
const LINE_H = 24 // matches leading-6

// ── syntax highlighting ──
const LINK_RE = /\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)|(https?:\/\/[^\s"'<>]+)/g

function linkify(text: string, k: string): ReactNode[] {
  const out: ReactNode[] = []
  let last = 0
  let i = 0
  LINK_RE.lastIndex = 0
  let m: RegExpExecArray | null
  while ((m = LINK_RE.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index))
    const label = m[1] ?? m[3]
    const href = m[2] ?? m[3]
    out.push(
      <a key={`${k}-${i++}`} href={href} target="_blank" rel="noreferrer" className="text-accent underline underline-offset-2">
        {label}
      </a>,
    )
    last = m.index + m[0].length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

function inlineMd(text: string, k: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/).flatMap((part, i): ReactNode[] => {
    if (part.length > 4 && part.startsWith('**') && part.endsWith('**')) {
      return [
        <span key={`${k}b${i}`} className="font-bold text-fg">
          {part.slice(2, -2)}
        </span>,
      ]
    }
    if (part.length > 2 && part.startsWith('`') && part.endsWith('`')) {
      return [
        <span key={`${k}c${i}`} className="text-accent">
          {part}
        </span>,
      ]
    }
    return linkify(part, `${k}l${i}`)
  })
}

function renderLine(line: string, lang: VFile['lang'], k: string): ReactNode {
  if (!line) return ' '
  if (lang === 'vim') {
    if (line.trimStart().startsWith('"')) return <span className="text-dim">{line}</span>
    const m = line.match(/^(\s*)(set|colorscheme)(\s+)([\w-]+)(=?)(.*)$/)
    if (m) {
      return (
        <>
          {m[1]}
          <span className="text-accent">{m[2]}</span>
          {m[3]}
          <span className="text-fg">{m[4]}</span>
          <span className="text-dim">{m[5]}</span>
          <span className="text-accent opacity-80">{m[6]}</span>
        </>
      )
    }
    return line
  }
  if (lang === 'md') {
    const hm = line.match(/^(#{1,3})\s(.*)$/)
    if (hm) {
      return (
        <span className="font-bold text-accent">
          {hm[1]} {hm[2]}
        </span>
      )
    }
    const bm = line.match(/^(\s*)-\s(.*)$/)
    if (bm) {
      return (
        <>
          {bm[1]}
          <span className="text-accent">• </span>
          {inlineMd(bm[2], k)}
        </>
      )
    }
    return <>{inlineMd(line, k)}</>
  }
  // sh
  if (line.trimStart().startsWith('#')) return <span className="text-dim">{line}</span>
  const em = line.match(/^(\s*)(echo)(\s+)(.*)$/)
  if (em) {
    return (
      <>
        {em[1]}
        <span className="text-accent">{em[2]}</span>
        {em[3]}
        <span className="text-fg">{linkify(em[4], k)}</span>
      </>
    )
  }
  return line
}

type Props = { mode: Mode; setMode: (m: Mode) => void }

export default function Editor({ mode, setMode }: Props) {
  const [bufs, setBufs] = useState<string[]>(() => files.map((f) => f.content))
  const [cur, setCur] = useState(0)
  const [cmd, setCmd] = useState('')
  const [msg, setMsg] = useState('')
  const [theme, setTheme] = useState(currentTheme)
  const [pos, setPos] = useState({ line: 1, pct: 'All' })

  const rootRef = useRef<HTMLDivElement>(null)
  const viewRef = useRef<HTMLDivElement>(null)
  const areaRef = useRef<HTMLTextAreaElement>(null)
  const cmdRef = useRef<HTMLInputElement>(null)
  const pendingG = useRef(false)

  const file = files[cur]
  const text = bufs[cur]
  const lines = text.split('\n')
  const modified = text !== file.content

  const updatePos = () => {
    const el = viewRef.current
    if (!el) return
    const line = Math.floor(el.scrollTop / LINE_H) + 1
    const max = el.scrollHeight - el.clientHeight
    const pct =
      max <= 0 ? 'All' : el.scrollTop <= 0 ? 'Top' : el.scrollTop >= max - 1 ? 'Bot' : `${Math.round((el.scrollTop / max) * 100)}%`
    setPos({ line, pct })
  }

  const switchTo = (i: number) => {
    const n = (i + files.length) % files.length
    setCur(n)
    setMsg(`"${files[n].name}" ${bufs[n].split('\n').length}L`)
    if (mode === 'INSERT') setMode('NORMAL')
    requestAnimationFrame(() => {
      if (viewRef.current) viewRef.current.scrollTop = 0
      updatePos()
    })
  }

  const openByName = (name: string) => {
    const i = files.findIndex((f) => f.name === name.trim())
    if (i < 0) {
      setMsg(`E32: No such file: ${name}`)
      return
    }
    switchTo(i)
  }

  // open requests from the terminal (`vim skills.md`)
  const openRef = useRef(openByName)
  useEffect(() => {
    openRef.current = openByName
  })
  useEffect(() => {
    const onOpen = (e: Event) => {
      openRef.current((e as CustomEvent<string>).detail)
      rootRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    }
    window.addEventListener('vim:open', onOpen)
    return () => window.removeEventListener('vim:open', onOpen)
  }, [])

  // keep theme name in sync
  useEffect(() => {
    const onTheme = () => setTheme(currentTheme())
    window.addEventListener('themechange', onTheme)
    return () => window.removeEventListener('themechange', onTheme)
  }, [])

  const toNormal = () => {
    setMode('NORMAL')
    setCmd('')
    requestAnimationFrame(() => viewRef.current?.focus())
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
      case 'e':
      case 'edit':
        if (arg) openByName(arg)
        else setMsg(`"${file.name}" ${lines.length}L`)
        break
      case 'ls':
      case 'buffers':
        setMsg(files.map((f, i) => `${i + 1}${i === cur ? '%a' : ''} ${f.name}`).join('  '))
        break
      case 'bn':
      case 'tabn':
      case 'tabnext':
        switchTo(cur + 1)
        break
      case 'bp':
      case 'tabp':
      case 'tabprev':
        switchTo(cur - 1)
        break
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
        setBufs((b) => b.map((x, i) => (i === cur ? files[cur].content : x)))
        setMsg('reverted')
        break
      case 'matrix':
      case 'hack':
      case 'sl':
        runFx(c as FxKind)
        setMsg(`:${c}`)
        break
      case 'help':
        setMsg(':e <file> · :ls · gt/gT · j/k · gg/G · :colorscheme · :matrix · :hack · :sl')
        break
      case '':
        setMsg('')
        break
      default:
        setMsg(`E492: Not an editor command: ${raw.trim()}`)
    }
  }

  // NORMAL mode keys
  const onViewKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const el = viewRef.current
    if (!el) return
    const k = e.key
    if (pendingG.current) {
      pendingG.current = false
      if (k === 'g') {
        el.scrollTop = 0
        e.preventDefault()
        return
      }
      if (k === 't' || k === 'T') {
        switchTo(k === 't' ? cur + 1 : cur - 1)
        e.preventDefault()
        return
      }
    }
    switch (k) {
      case 'g':
        pendingG.current = true
        break
      case 'G':
        el.scrollTop = el.scrollHeight
        break
      case 'j':
      case 'ArrowDown':
        el.scrollTop += LINE_H
        break
      case 'k':
      case 'ArrowUp':
        el.scrollTop -= LINE_H
        break
      case 'i':
        setMode('INSERT')
        requestAnimationFrame(() => areaRef.current?.focus())
        break
      case ':':
        setMode('COMMAND')
        setMsg('')
        requestAnimationFrame(() => cmdRef.current?.focus())
        break
      default:
        return
    }
    e.preventDefault()
  }

  const onAreaKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      toNormal()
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

  return (
    <div ref={rootRef} className="flex h-full flex-col">
      {/* tabs */}
      <div className="flex gap-1 overflow-x-auto border-b border-line pb-1 text-[11px]">
        {files.map((f, i) => (
          <button
            key={f.name}
            onClick={() => switchTo(i)}
            className={`shrink-0 px-2 ${i === cur ? 'bg-accent text-bg' : 'text-dim hover:text-fg'}`}
          >
            {f.name}
            {bufs[i] !== f.content ? ' +' : ''}
          </button>
        ))}
      </div>

      {/* body */}
      {mode === 'INSERT' ? (
        <textarea
          ref={areaRef}
          value={text}
          onChange={(e) => {
            const v = e.target.value
            setBufs((b) => b.map((x, i) => (i === cur ? v : x)))
          }}
          onKeyDown={onAreaKey}
          onBlur={() => setMode('NORMAL')}
          spellCheck={false}
          wrap="off"
          className="mt-1 min-h-0 flex-1 resize-none bg-transparent pl-7 leading-6 text-fg caret-accent outline-none"
        />
      ) : (
        <div
          ref={viewRef}
          tabIndex={0}
          onKeyDown={onViewKey}
          onScroll={updatePos}
          className="mt-1 min-h-0 flex-1 overflow-auto outline-none"
        >
          {lines.map((l, i) => (
            <div key={i} className="flex leading-6">
              <span className="w-7 shrink-0 select-none pr-2 text-right text-dim">{i + 1}</span>
              <span className="whitespace-pre">{renderLine(l, file.lang, `${cur}-${i}`)}</span>
            </div>
          ))}
          {Array.from({ length: 3 }, (_, i) => (
            <div key={`t${i}`} className="leading-6 text-dim">
              ~
            </div>
          ))}
        </div>
      )}

      {/* status line */}
      <div className="mt-1 flex h-6 items-center gap-2 border-t border-line pt-1 text-xs">
        {mode === 'COMMAND' ? (
          <>
            <span className="text-accent">:</span>
            <input
              ref={cmdRef}
              value={cmd}
              onChange={(e) => setCmd(e.target.value)}
              onKeyDown={onCmdKey}
              onBlur={() => {
                setMode('NORMAL')
                setCmd('')
              }}
              spellCheck={false}
              autoComplete="off"
              autoCapitalize="off"
              className="min-w-0 flex-1 bg-transparent text-fg outline-none"
            />
          </>
        ) : (
          <>
            <span className={`truncate ${mode === 'INSERT' ? 'font-bold text-accent' : 'text-dim'}`} title={msg}>
              {mode === 'INSERT' ? '-- INSERT --' : msg || 'click · : for commands · :help'}
            </span>
            <span className="ml-auto shrink-0 text-dim">
              {file.name}
              {modified ? ' [+]' : ''} · {pos.line},1 · {pos.pct}
            </span>
          </>
        )}
      </div>

      {/* phones: themes row */}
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

      {/* phones: fun row */}
      <div className="mt-2 flex flex-wrap gap-2 lg:hidden">
        {FUN.map((f) => (
          <button key={f} onClick={() => runFx(f)} className="border border-line px-2 py-0.5 text-xs text-dim">
            {f}
          </button>
        ))}
      </div>
    </div>
  )
}