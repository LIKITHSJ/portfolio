import { useEffect, useMemo, useRef } from 'react'
import type { GithubData } from '../lib/github'

type Seg = {
  x1: number; y1: number; x2: number; y2: number
  angle: number; len: number; depth: number; kids: number
}

// seeded random → the tree looks the same on every visit
function mulberry32(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function buildTree(n: number): Seg[] {
  const rand = mulberry32(1337)
  const segs: Seg[] = []
  if (n <= 0) return segs
  segs.push({ x1: 0, y1: 0, x2: 0, y2: -1, angle: -Math.PI / 2, len: 1, depth: 0, kids: 0 })

  for (let i = 1; i < n; i++) {
    const open = segs.filter((s) => s.kids < 2)
    const p = open[Math.floor(rand() * open.length)]
    const side = p.kids === 0 ? -1 : 1
    let angle = p.angle + side * (0.25 + rand() * 0.45)
    angle = Math.max(-Math.PI + 0.25, Math.min(-0.25, angle)) // never grow downward
    const len = p.len * (0.75 + rand() * 0.12)
    segs.push({
      x1: p.x2, y1: p.y2,
      x2: p.x2 + Math.cos(angle) * len, y2: p.y2 + Math.sin(angle) * len,
      angle, len, depth: p.depth + 1, kids: 0,
    })
    p.kids++
  }
  return segs
}

export default function ContribTree({ github }: { github: GithubData | null }) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  const total = github?.contributions ?? 0
  const segs = useMemo(() => buildTree(total), [total])

  const bounds = useMemo(() => {
    let minX = 0, maxX = 0, minY = 0
    for (const s of segs) {
      minX = Math.min(minX, s.x2); maxX = Math.max(maxX, s.x2); minY = Math.min(minY, s.y2)
    }
    return { minX, maxX, minY }
  }, [segs])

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
    if (!wrap || !canvas || !segs.length) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const css = getComputedStyle(document.documentElement)
    const accent = css.getPropertyValue('--color-accent').trim() || '#39ff88'
    const dim = css.getPropertyValue('--color-dim').trim() || '#6b6b6b'

    let progress = 0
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
      const scale = Math.min((w - 24) / (maxX - minX || 1), (h - 48) / (-minY || 1))
      const ox = w / 2 - ((minX + maxX) / 2) * scale
      const oy = h - 6

      const shown = Math.floor(progress * segs.length)
      ctx.lineCap = 'round'

      for (let i = 0; i < shown; i++) {
        const s = segs[i]
        const isRecent = i >= segs.length - recent
        ctx.strokeStyle = isRecent ? accent : dim
        ctx.lineWidth = Math.max(0.6, 2.8 - s.depth * 0.3)
        ctx.beginPath()
        ctx.moveTo(ox + s.x1 * scale, oy + s.y1 * scale)
        ctx.lineTo(ox + s.x2 * scale, oy + s.y2 * scale)
        ctx.stroke()

        if (s.kids === 0) {
          ctx.fillStyle = isRecent ? accent : dim
          ctx.beginPath()
          ctx.arc(ox + s.x2 * scale, oy + s.y2 * scale, 1.6, 0, Math.PI * 2)
          ctx.fill()
        }
      }
    }

    const tick = (now: number) => {
      if (!start) start = now
      const t = Math.min(1, (now - start) / 2500)
      progress = 1 - Math.pow(1 - t, 3) // ease-out
      render()
      if (t < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)

    const ro = new ResizeObserver(render)
    ro.observe(wrap)

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
    }
  }, [segs, bounds, recent])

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