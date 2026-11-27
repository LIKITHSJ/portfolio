import type { GithubData } from '../lib/github'

export default function StatusBar({ github }: { github: GithubData | null }) {
  const v = (n?: number) => (n === undefined ? '--' : String(n))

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
      <span className="bg-accent px-2 font-bold text-bg">NORMAL</span>
      {items.map(([k, val]) => (
        <span key={k}>
          {k} <span className="text-fg">{val}</span>
        </span>
      ))}
      <span className="ml-auto">likhith@portfolio</span>
    </footer>
  )
}