import { useEffect, useRef, useState, type MouseEvent, type PointerEvent, type WheelEvent } from 'react'
import { projects, type Project } from '../data/profile'
import ProjectIdea from './ProjectIdea'

const CARD_H = 150
const MIN_SLOTS = 6 // repeat projects so the wheel looks full
const AUTO_MS = 4000

type Particle = { x: number; y: number; vx: number; vy: number; life: number }

const mod = (a: number, n: number) => ((a % n) + n) % n
const norm180 = (a: number) => mod(a + 180, 360) - 180
const now = () => performance.now()

function makeBurst(x: number, y: number): Particle[] {
  return Array.from({ length: 32 }, () => {
    const a = Math.random() * Math.PI * 2
    const s = 1 + Math.random() * 3
    return { x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1, life: 1 }
  })
}

export default function ProjectWheel() {
  const slots = Math.max(MIN_SLOTS, projects.length)
  const step = 360 / slots
  const radius = Math.round(CARD_H / 2 / Math.tan(Math.PI / slots)) + 12

  const [active, setActive] = useState(0)
  const [opened, setOpened] = useState<Project | null>(null)

  const boxRef = useRef<HTMLDivElement>(null)
  const ringRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const cardRefs = useRef<(HTMLDivElement | null)[]>([])

  const rot = useRef(0)
  const target = useRef(0)
  const vel = useRef(0)
  const dragging = useRef(false)
  const lastY = useRef(0)
  const moved = useRef(0)
  const lastInteract = useRef(0)
  const activeRef = useRef(0)
  const particles = useRef<Particle[]>([])
  const paused = useRef(false)

  useEffect(() => {
    paused.current = opened !== null
  }, [opened])

  useEffect(() => {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    lastInteract.current = now()
    let raf = 0

    const tick = (t: number) => {
      // ── motion ──
      if (!dragging.current) {
        if (Math.abs(vel.current) > 0.05) {
          rot.current += vel.current
          vel.current *= 0.94
          target.current = Math.round(rot.current / step) * step
        } else {
          vel.current = 0
          if (paused.current) lastInteract.current = t // no auto-spin while IDEA.md is open
          if (!still && t - lastInteract.current > AUTO_MS) {
            target.current -= step
            lastInteract.current = t
          }
          rot.current += (target.current - rot.current) * 0.12
        }
      }

      // ── apply transforms ──
      if (ringRef.current) {
        ringRef.current.style.transform = `translateZ(${-radius}px) rotateX(${rot.current}deg)`
      }
      const a = mod(Math.round(-rot.current / step), slots)
      cardRefs.current.forEach((el, i) => {
        if (!el) return
        const net = norm180(i * step + rot.current)
        el.style.opacity = String(Math.max(0.12, Math.cos((net * Math.PI) / 180)))
        el.style.borderColor = i === a ? 'var(--color-accent)' : ''
      })
      if (a !== activeRef.current) {
        activeRef.current = a
        setActive(a)
      }

      // ── particles ──
      const canvas = canvasRef.current
      const box = boxRef.current
      if (canvas && box) {
        const ctx = canvas.getContext('2d')
        const w = box.clientWidth
        const h = box.clientHeight
        const dpr = window.devicePixelRatio || 1
        if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
          canvas.width = w * dpr
          canvas.height = h * dpr
        }
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
          ctx.clearRect(0, 0, w, h)
          const fg = getComputedStyle(document.documentElement).getPropertyValue('--color-fg').trim() || '#fff'
          ctx.fillStyle = fg
          particles.current = particles.current.filter((p) => p.life > 0)
          for (const p of particles.current) {
            p.x += p.vx
            p.y += p.vy
            p.vy += 0.08
            p.vx *= 0.98
            p.life -= 0.02
            ctx.globalAlpha = Math.max(0, p.life)
            ctx.fillRect(p.x, p.y, 2, 2)
          }
          ctx.globalAlpha = 1
        }
      }

      raf = requestAnimationFrame(tick)
    }

    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [radius, slots, step])

  const burst = (clientX: number, clientY: number) => {
    const box = boxRef.current
    if (!box) return
    const r = box.getBoundingClientRect()
    particles.current.push(...makeBurst(clientX - r.left, clientY - r.top))
  }

  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    dragging.current = true
    lastY.current = e.clientY
    moved.current = 0
    vel.current = 0
  }

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragging.current) return
    const dy = e.clientY - lastY.current
    lastY.current = e.clientY
    moved.current += Math.abs(dy)
    if (moved.current > 5 && !e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.setPointerCapture(e.pointerId) // capture only once it's a real drag
    }
    const d = -dy * 0.5
    rot.current += d
    vel.current = d
    lastInteract.current = now()
  }

  const onUp = () => {
    dragging.current = false
    lastInteract.current = now()
  }

  const onWheel = (e: WheelEvent<HTMLDivElement>) => {
    vel.current -= e.deltaY * 0.03
    lastInteract.current = now()
  }

  const onCardClick = (i: number, e: MouseEvent<HTMLDivElement>) => {
    if (moved.current > 5) return // it was a drag, not a click
    lastInteract.current = now()
    const p = projects[i % projects.length]
    if (i === activeRef.current) {
      burst(e.clientX, e.clientY)
      setOpened(p)
    } else {
      vel.current = 0
      target.current = rot.current + norm180(-(i * step) - rot.current)
    }
  }

  const current = projects[active % projects.length]

  return (
    <div className="flex h-full flex-col">
      <div
        ref={boxRef}
        className="relative min-h-0 flex-1 cursor-grab touch-none select-none overflow-hidden [perspective:800px] active:cursor-grabbing"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onPointerLeave={onUp}
        onWheel={onWheel}
      >
        <div ref={ringRef} className="absolute inset-x-0 top-1/2 [transform-style:preserve-3d]">
          {Array.from({ length: slots }, (_, i) => {
            const p = projects[i % projects.length]
            return (
              <div
                key={i}
                ref={(el) => {
                  cardRefs.current[i] = el
                }}
                onClick={(e) => onCardClick(i, e)}
                className="absolute left-1 right-1 flex cursor-pointer flex-col gap-1 border border-line bg-bg p-3 text-xs [backface-visibility:hidden]"
                style={{ height: CARD_H, top: -CARD_H / 2, transform: `rotateX(${i * step}deg) translateZ(${radius}px)` }}
              >
                {p.image && (
                  <img src={p.image} alt="" draggable={false} className="h-14 w-full object-cover opacity-80 grayscale" />
                )}
                <div className="text-dim">~/projects/{p.slug}</div>
                <div className="text-base font-medium text-fg">{p.name}</div>
                <div className="line-clamp-2 text-dim">{p.tag}</div>
                <div className="mt-auto flex flex-wrap gap-1">
                  {p.tech.map((t) => (
                    <span key={t} className="border border-line px-1 text-[10px] text-accent">
                      {t}
                    </span>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
        <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full" />
      </div>

      <div className="border-t border-line pt-2 text-xs leading-relaxed">
        <div className="text-accent">
          {current.name} <span className="text-dim">· {current.year}</span>
        </div>
        <div className="text-dim">{current.detail}</div>
        <div className="mt-1 flex justify-between text-dim">
          <button onClick={() => setOpened(current)} className="text-accent underline underline-offset-2">
            cat IDEA.md
          </button>
          <span>drag · scroll · click</span>
        </div>
      </div>

      {opened && <ProjectIdea project={opened} onClose={() => setOpened(null)} />}
    </div>
  )
}