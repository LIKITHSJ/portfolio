import type { Mode } from './Editor'
import type { CamState } from './Tracker'
import type { GithubData } from '../lib/github'

type Props = { github: GithubData | null; mode: Mode; cam: CamState }

export default function StatusBar({ github, mode, cam }: Props) {
  const v = (n?: number) => (n === undefined ? '--' : String(n))
  const badge = mode === 'INSERT' ? 'bg-fg' : mode === 'COMMAND' ? 'bg-dim' : 'bg-accent'

  const items: [string, string, boolean][] = [
    ['REPOS', v(github?.repos), true],
    ['STARS', v(github?.stars), true],
    ['FOLLOWERS', v(github?.followers), true],
    ['COMMITS', v(github?.contributions), true],
    ['IDS', 'watching', false],
    ['CAM', cam, false],
  ]

  return (
    <footer className="flex flex-wrap items-center gap-x-6 gap-y-1 border-t border-line px-3 py-1 text-xs text-dim">
      <span className={`${badge} px-2 font-bold text-bg`}>{mode}</span>
      {items.map(([k, val, always]) => (
        <span key={k} className={always ? '' : 'hidden sm:inline'}>
          {k} <span className={k === 'CAM' && val === 'on' ? 'text-accent' : 'text-fg'}>{val}</span>
        </span>
      ))}
      <span className="ml-auto hidden sm:inline">likhith@portfolio</span>
    </footer>
  )
}