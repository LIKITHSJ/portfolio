import { useEffect, useMemo, useRef } from 'react'
import type { GithubData } from '../lib/github'

// ── tweak these to change the shape ──
const SEED = 1337          // change for a different (but stable) tree
const LEADER_JITTER = 0.35 // how much the main stem wobbles
const SIDE_MIN = 0.45      // min angle of side branches (radians)
const SIDE_RAND = 0.45     // extra random angle for side branches
const GROW_MS = 3000       // grow animation length

type TreeNode = {
  parent: number
  angle: number
  len: number
  depth: number
  kids: number
  weight: number // number of branches growing from this one (incl. itself)
}

function mulberry32(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function buildTree(n: number): TreeNode[] {
  const rand = mulberry32(SEED)
  const nodes: TreeNode[] = []
  if (n <= 0) return nodes
  nodes.push({ parent: -1, angle: -Math.PI / 2, len: 1, depth: 0, kids: 0, weight: 1 })

  for (let i = 1; i < n; i++) {
    const open: number[] = []
    for (let j = 0; j < nodes.length; j++) if (nodes[j].kids < 2) open.push(j)
    const pi = open[Math.floor(rand() * open.length)]
    const p = nodes[pi]

    let angle: number
    let len: number
    if (p.kids === 0) {
      // leader: keeps growing roughly the same direction
      angle = p.angle + (rand() - 0.5) * LEADER_JITTER
      len = p.len * (0.82 + rand() * 0.1)
    } else {
      // side branch: splits off left or right
      angle = p.angle + (rand() < 0.5 ? -1 : 1) * (SIDE_MIN + rand() * SIDE_RAND)
      len = p.len * (0.68 + rand() * 0.12)
    }
    angle = Math.max(-Math.PI + 0.2, Math.min(-0.2, angle)) // never grow downward

    nodes.push({ parent: pi, angle, len, depth: p.depth + 1, kids: 0, weight: 1 })
    p.kids++
  }

  // children come after parents, so walk backwards to sum weights
  for (let i = nodes.length - 1; i > 0; i--) nodes[nodes[i].parent].weight += nodes[i].weight
  return nodes
}

function layout(nodes: TreeNode[], t: number, sway: number) {
  const n = nodes.length
  const x1 = new Float64Array(n), y1 = new Float64Array(n)
  const x2 = new Float64Array(n), y2 = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    const nd = nodes[i]
    const sx = nd.parent < 0 ? 0 : x2[nd.parent]
    const sy = nd.parent < 0 ? 0 : y2[nd.parent]
    const a = nd.angle + sway * Math.sin(t * 0.0011 + nd.depth * 0.7) * 0.018 * nd.depth
    x1[i] = sx; y1[i] = sy
    x2[i] = sx + Math.cos(a) * nd.len
    y2[i] = sy + Math.sin(a) * nd.len
  }
  return { x1, y1, x2, y2 }
}

export default function ContribTree({ github }: { github: GithubData | null }) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  const total = github?.contributions ?? 0
  const nodes = useMemo(() => buildTree(total), [total])

  const bounds = useMemo(() => {
    const L = layout(nodes, 0, 0)
    let minX = 0, maxX = 0, minY = 0
    for (let i = 0; i < nodes.length; i++) {
      minX = Math.min(minX, L.x2[i]); maxX = Math.max(maxX, L.x2[i]); minY = Math.min(minY, L.y2[i])
    }
    return { minX, maxX, minY }
  }, [nodes])

  // one date per commit, oldest first → label while growing
  const dates = useMemo(
    () => (github ? github.days.flatMap((d) => Array.from({ length: d.contributionCount }, () => d.date)) : []),
    [github],
  )
  const recent = useMemo(
    () => (github ? github.days.slice(-30).reduce((sum, d) => sum + d.contributionCount, 0) : 0),
    [github],
  )
  const best = useMemo(
    () => (github ? Math.max(0, ...github.days.map((d) => d.contributionCount)) : 0),
    [github],
  )

  useEffect(() => {
    const wrap = wrapRef.current
    const canvas = canvasRef.current
    if (!wrap || !canvas || !nodes.length) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    // colours (re-read when the theme changes)
    let accent = '#39ff88'
    let dim = '#8b8b8b'
    const readColors = () => {
      const css = getComputedStyle(document.documentElement)
      accent = css.getPropertyValue('--color-accent').trim() || accent
      dim = css.getPropertyValue('--color-dim').trim() || dim
    }
    readColors()

    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const n = nodes.length
    let progress = still ? 1 : 0
    let time = 0
    let start = 0
    let raf = 0

    const render = () => {
      const w = wrap.clientWidth
      const h = wrap.clientHeight
      const dpr = window.devicePixelRatio || 1
      if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr
        canvas.height = h * dpr
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)

      const { minX, maxX, minY } = bounds
      const scale = Math.min((w - 20) / (maxX - minX || 1), (h - 70) / (-minY || 1))
      const ox = w / 2 - ((minX + maxX) / 2) * scale
      const oy = h - 18

      const L = layout(nodes, time, still ? 0 : 1)
      const shown = Math.max(1, Math.floor(progress * n))

      // ground
      ctx.setLineDash([2, 5])
      ctx.strokeStyle = dim
      ctx.lineWidth = 1
      ctx.globalAlpha = 0.6
      ctx.beginPath()
      ctx.moveTo(ox - scale * 0.9, oy + 0.5)
      ctx.lineTo(ox + scale * 0.9, oy + 0.5)
      ctx.stroke()
      ctx.setLineDash([])

      // branches
      ctx.lineCap = 'round'
      const hasChild = new Uint8Array(n)
      for (let i = 0; i < shown; i++) {
        const nd = nodes[i]
        if (nd.parent >= 0) hasChild[nd.parent] = 1
        const isRecent = i >= n - recent

        const ax = ox + L.x1[i] * scale, ay = oy + L.y1[i] * scale
        const bx = ox + L.x2[i] * scale, by = oy + L.y2[i] * scale
        const bend = (i % 2 ? 1 : -1) * 0.12
        const cx = (ax + bx) / 2 - (by - ay) * bend
        const cy = (ay + by) / 2 + (bx - ax) * bend

        ctx.strokeStyle = isRecent ? accent : dim
        ctx.globalAlpha = isRecent ? 1 : 0.85
        ctx.lineWidth = Math.min(7, Math.max(0.7, Math.sqrt(nd.weight) * 0.55))
        ctx.beginPath()
        ctx.moveTo(ax, ay)
        ctx.quadraticCurveTo(cx, cy, bx, by)
        ctx.stroke()
      }

      // tips (glowing + pulsing if recent)
      ctx.globalAlpha = 1
      for (let i = 0; i < shown; i++) {
        if (hasChild[i]) continue
        const isRecent = i >= n - recent
        const r = isRecent ? 2 + 0.6 * Math.sin(time * 0.003 + i) : 1.3
        ctx.fillStyle = isRecent ? accent : dim
        ctx.shadowColor = accent
        ctx.shadowBlur = isRecent ? 8 : 0
        ctx.beginPath()
        ctx.arc(ox + L.x2[i] * scale, oy + L.y2[i] * scale, r, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.shadowBlur = 0

      // timeline label
      const label = progress < 1 ? (dates[Math.min(dates.length - 1, shown - 1)] ?? '') : 'today'
      ctx.font = '11px "IBM Plex Mono", monospace'
      ctx.fillStyle = dim
      ctx.textAlign = 'right'
      ctx.fillText(label, w - 2, h - 4)
    }

    // pause drawing while the tree is off-screen (saves battery)
    let visible = true
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
    })
    io.observe(wrap)

    const tick = (now: number) => {
      if (!visible) {
        raf = requestAnimationFrame(tick) // off-screen: skip drawing, keep the loop alive
        return
      }
      if (!start) start = now
      const t = Math.min(1, (now - start) / GROW_MS)
      progress = 1 - Math.pow(1 - t, 3)
      time = now
      render()
      raf = requestAnimationFrame(tick)
    }

    if (still) render()
    else raf = requestAnimationFrame(tick)

    const ro = new ResizeObserver(render)
    ro.observe(wrap)

    const onTheme = () => {
      readColors()
      render()
    }
    window.addEventListener('themechange', onTheme)

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      io.disconnect()
      window.removeEventListener('themechange', onTheme)
    }
  }, [nodes, bounds, recent, dates])

  return (
    <div ref={wrapRef} className="relative h-full w-full">
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
      <div className="absolute left-0 top-0 text-xs leading-relaxed text-dim">
        {github ? (
          <>
            <div><span className="text-accent">{total}</span> commits · 1 branch each</div>
            <div>last 30d <span className="text-fg">{recent}</span> · best day <span className="text-fg">{best}</span></div>
          </>
        ) : (
          <div>growing tree...</div>
        )}
      </div>
    </div>
  )
}