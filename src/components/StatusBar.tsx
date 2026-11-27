const items: [string, string][] = [
  ['REPOS', '--'],
  ['STARS', '--'],
  ['FOLLOWERS', '--'],
  ['IDS', 'watching'],
  ['CAM', 'off'],
]

export default function StatusBar() {
  return (
    <footer className="flex items-center gap-6 border-t border-line px-3 py-1 text-xs text-dim">
      <span className="bg-accent px-2 font-bold text-bg">NORMAL</span>
      {items.map(([k, v]) => (
        <span key={k}>
          {k} <span className="text-fg">{v}</span>
        </span>
      ))}
      <span className="ml-auto">likhith@portfolio</span>
    </footer>
  )
}