import type { Mode } from './Editor'
import type { GithubData } from '../lib/github'

type Props = { github: GithubData | null; mode: Mode }

export default function StatusBar({ github, mode }: Props) {
  const v = (n?: number) => (n === undefined ? '--' : String(n))
  const badge = mode === 'INSERT' ? 'bg-fg' : mode === 'COMMAND' ? 'bg-dim' : 'bg-accent'

  const items: [string, string][] = [
    ['REPOS', v(github?.repos)],
    ['STARS', v(github?.stars)],
    ['FOLLOWERS', v(github?.followers)],
    ['COMMITS', v(github?.contributions)],
    ['IDS', 'watching'],
    ['CAM', 'off'],
  ]

  return (
    <footer className="flex items-center gap-6 border-t border-line px-3 py-1 text-xs text-dim">
      <span className={`${badge} px-2 font-bold text-bg`}>{mode}</span>
      {items.map(([k, val]) => (
        <span key={k}>
          {k} <span className="text-fg">{val}</span>
        </span>
      ))}
      <span className="ml-auto">likhith@portfolio</span>
    </footer>
  )
}