import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { files } from '../data/files'
import { links, profile, projects } from '../data/profile'
import { openInEditor, runFx, type FxKind } from '../lib/bus'
import { fetchGithub } from '../lib/github'

const IS_TOUCH = window.matchMedia('(pointer: coarse)').matches

type Line = { id: number; content: ReactNode }

const PROMPT = 'likhith@portfolio:~$'

const A = ({ href, children }: { href: string; children: ReactNode }) => (
  <a href={href} target="_blank" rel="noreferrer" className="text-accent underline underline-offset-2">
    {children}
  </a>
)

export default function Terminal() {
  const [lines, setLines] = useState<Line[]>([
    { id: 0, content: <span className="text-dim">type <span className="text-accent">help</span> to get started</span> },
  ])
  const [input, setInput] = useState('')
  const [history, setHistory] = useState<string[]>([])
  const [hIndex, setHIndex] = useState(-1)
  const idRef = useRef(1)
  const boxRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const box = boxRef.current
    if (box) box.scrollTop = box.scrollHeight
  }, [lines])

  const print = (...contents: ReactNode[]) => {
    const newLines = contents.map((content) => ({ id: idRef.current++, content }))
    setLines((prev) => [...prev, ...newLines])
  }

  const run = (raw: string) => {
    const cmd = raw.trim()
    print(<span><span className="text-accent">{PROMPT}</span> {cmd}</span>)
    if (!cmd) return

    setHistory((h) => [...h, cmd])
    setHIndex(-1)

    const [name, ...args] = cmd.replace(/^:\s*/, '').split(/\s+/)
    const arg = args.join(' ').replace(/\/$/, '')

    switch (name) {
      case 'help':
        print(
          'available commands:',
          '  whoami            about me',
          '  ls                list everything',
          '  ls projects/      list my projects',
          '  ls links/         where to find me',
          '  cat <name>        print a file or project',
          '  vim <file>        open a file in the editor',
          '  fetch [user]      github stats (default: me)',
          '  matrix · hack · sl  just for fun',
          '  clear             clear the screen',
        )
        break

      case 'whoami':
        print(
          <span className="text-accent">{profile.name}</span>,
          profile.role,
          `focus: ${profile.focus}`,
          `loc:   ${profile.location}`,
        )
        break

      case 'ls':
        if (arg === '')
          print(
            <span>
              <span className="text-accent">projects/  links/</span>  {files.map((f) => f.name).join('  ')}
            </span>,
          )
        else if (arg === 'projects')
          print(...projects.map((p) => <span><span className="text-accent">{p.slug.padEnd(14)}</span>{p.tag}</span>))
        else if (arg === 'links')
          print(...links.map((l) => <span>{l.name.padEnd(10)}<A href={l.url}>{l.url}</A></span>))
        else print(<span className="text-red-400">ls: {arg}: no such directory</span>)
        break

      case 'cat': {
        const f = files.find((x) => x.name === arg)
        if (f) {
          print(...f.content.split('\n').map((l) => l || ' '))
          break
        }
        const p = projects.find((x) => x.slug === arg)
        if (!p) print(<span className="text-red-400">cat: {arg || '(missing name)'}: try ls</span>)
        else print(<span className="text-accent">{p.name}</span>, p.tag, p.detail, <A href={p.url}>{p.url}</A>)
        break
      }

      case 'vim':
      case 'vi':
      case 'nvim':
        if (!arg) print(<span className="text-dim">usage: vim &lt;file&gt; · files: {files.map((f) => f.name).join(', ')}</span>)
        else if (files.some((f) => f.name === arg)) {
          openInEditor(arg)
          print(<span className="text-dim">opening {arg} in the editor →</span>)
        } else print(<span className="text-red-400">vim: {arg}: no such file</span>)
        break

      case 'fetch': {
        const user = args[0] || 'LIKITHSJ'
        print(<span className="text-dim">fetching {user}...</span>)
        fetchGithub(user)
          .then((d) =>
            print(
              <span className="text-accent">{d.name ?? d.login} (@{d.login})</span>,
              `repos      ${d.repos}`,
              `stars      ${d.stars}`,
              `followers  ${d.followers}`,
              `commits    ${d.contributions} (last year)`,
            ),
          )
          .catch((e: Error) => print(<span className="text-red-400">fetch: {e.message}</span>))
        break
      }

      case 'matrix':
      case 'hack':
      case 'sl':
        runFx(name as FxKind)
        print(<span className="text-dim">{name === 'sl' ? 'you meant ls, right? 🚂' : `running ${name}… (esc to exit)`}</span>)
        break

      case 'clear':
        setLines([])
        break

      default:
        print(<span className="text-red-400">command not found: {name}</span>)
    }
  }

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      run(input)
      setInput('')
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      if (!history.length) return
      const i = hIndex === -1 ? history.length - 1 : Math.max(0, hIndex - 1)
      setHIndex(i)
      setInput(history[i])
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (hIndex === -1) return
      const i = hIndex + 1
      if (i >= history.length) {
        setHIndex(-1)
        setInput('')
      } else {
        setHIndex(i)
        setInput(history[i])
      }
    }
  }

  return (
    <div ref={boxRef} className="h-full overflow-y-auto" onClick={() => inputRef.current?.focus()}>
      {lines.map((l) => (
        <div key={l.id} className="whitespace-pre-wrap leading-relaxed">{l.content}</div>
      ))}
      <div className="flex leading-relaxed">
        <span className="text-accent">{PROMPT}</span>&nbsp;
        <input
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={onKeyDown}
          autoFocus={!IS_TOUCH}
          spellCheck={false}
          autoComplete="off"
          autoCapitalize="off"
          className="min-w-0 flex-1 bg-transparent text-fg caret-accent outline-none"
        />
      </div>
      <div className="mt-2 flex flex-wrap gap-2 lg:hidden">
        {['help', 'whoami', 'ls', 'vim skills.md', 'fetch', 'hack', 'clear'].map((c) => (
          <button
            key={c}
            onClick={(e) => {
              e.stopPropagation()
              run(c)
            }}
            className="border border-line px-2 py-0.5 text-xs text-accent"
          >
            {c}
          </button>
        ))}
      </div>
    </div>
  )
}