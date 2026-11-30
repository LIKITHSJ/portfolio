import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Project } from '../data/profile'
import { ideas } from '../data/ideas'
import { scenes } from '../lib/scenes'

type Props = { project: Project; onClose: () => void }

// closing always goes "back" one step, so the phone's Back button and Esc/✕/n behave the same
const goBack = () => window.history.back()

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <div className="text-dim">{k}</div>
      <div>{v}</div>
    </div>
  )
}

export default function ProjectIdea({ project, onClose }: Props) {
  const idea = ideas[project.slug]
  const wrapRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [caption, setCaption] = useState('')

  // add a history entry when opened, so Back closes this window instead of leaving the site
  useEffect(() => {
    const st = window.history.state as { idea?: string } | null
    if (st?.idea !== project.slug) window.history.pushState({ idea: project.slug }, '')
  }, [project.slug])

  // Back button (or goBack) → close
  useEffect(() => {
    const onPop = (e: PopStateEvent) => {
      if ((e.state as { idea?: string } | null)?.idea !== project.slug) onClose()
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [onClose])

  const openRepo = () => {
    window.open(project.url, '_blank', 'noopener,noreferrer')
    goBack()
  }

  // keyboard: y / Enter = open, n / Esc = close
  useEffect(() => {
    ;(document.activeElement as HTMLElement | null)?.blur()
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase()
      if (k === 'escape' || k === 'n') {
        e.preventDefault()
        goBack()
      } else if (k === 'y' || k === 'enter') {
        e.preventDefault()
        window.open(project.url, '_blank', 'noopener,noreferrer')
        goBack()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [project.url])

  // story animation
  useEffect(() => {
    const scene = scenes[project.slug]
    const wrap = wrapRef.current
    const canvas = canvasRef.current
    if (!scene || !wrap || !canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const css = getComputedStyle(document.documentElement)
    const colors = {
      accent: css.getPropertyValue('--color-accent').trim() || '#39ff88',
      dim: css.getPropertyValue('--color-dim').trim() || '#6b6b6b',
      fg: css.getPropertyValue('--color-fg').trim() || '#d4d4d4',
      bg: css.getPropertyValue('--color-bg').trim() || '#050505',
      red: '#ff4d5e',
    }
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    let start = 0
    let raf = 0
    let lastCap = ''

    const tick = (now: number) => {
      if (!start) start = now
      const w = wrap.clientWidth
      const h = wrap.clientHeight
      const dpr = window.devicePixelRatio || 1
      if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr
        canvas.height = h * dpr
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)

      const t = still ? scene.length - 0.05 : ((now - start) / 1000) % scene.length
      const cap = scene.draw(ctx, w, h, t, colors)

      // progress line
      ctx.fillStyle = colors.accent
      ctx.globalAlpha = 0.6
      ctx.fillRect(0, h - 2, (w * t) / scene.length, 2)
      ctx.globalAlpha = 1

      if (cap !== lastCap) {
        lastCap = cap
        setCaption(cap)
      }
      if (!still) raf = requestAnimationFrame(tick)
    }

    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [project.slug])

  if (!idea) return null

  const stop = (e: { stopPropagation: () => void }) => e.stopPropagation()

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-2 backdrop-blur-sm sm:p-4"
      onClick={goBack}
      onPointerDown={stop}
      onPointerMove={stop}
      onWheel={stop}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`${project.name} idea`}
        className="flex max-h-[94vh] w-full max-w-4xl flex-col border border-line bg-bg text-sm text-fg"
        onClick={stop}
      >
        <header className="flex items-center justify-between border-b border-line px-3 py-1 text-xs text-dim">
          <span className="truncate">[ ~/projects/{project.slug}/IDEA.md ]</span>
          <button onClick={goBack} className="ml-2 shrink-0 hover:text-accent">
            esc ✕
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4">
          {/* taller + portrait on phones, landscape on laptops */}
          <div ref={wrapRef} className="relative h-[470px] border border-line sm:h-80">
            <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
          </div>
          <div className="mt-2 min-h-5 text-xs">
            <span className="text-accent">› </span>
            {caption}
          </div>

          <div className="mt-4 grid gap-4 leading-relaxed md:grid-cols-2">
            <div className="space-y-3">
              <div>
                <span className="text-accent"># {project.name}</span> <span className="text-dim">· {project.year}</span>
              </div>
              <Row k="problem" v={idea.problem} />
              <Row k="idea" v={idea.idea} />
            </div>
            <div className="space-y-3">
              <div>
                <div className="text-dim">how</div>
                <ul>
                  {idea.how.map((line) => (
                    <li key={line}>
                      <span className="text-accent">› </span>
                      {line}
                    </li>
                  ))}
                </ul>
              </div>
              <Row k="result" v={idea.result} />
            </div>
          </div>
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-2">
          <span>
            <span className="text-accent">likhith@portfolio:~$</span> open github repo?{' '}
            <span className="text-dim">[y/n]</span> <span className="animate-pulse">█</span>
          </span>
          <span className="flex gap-2">
            <button onClick={openRepo} className="border border-accent px-3 py-0.5 text-accent hover:bg-accent hover:text-bg">
              y
            </button>
            <button onClick={goBack} className="border border-line px-3 py-0.5 text-dim hover:text-fg">
              n
            </button>
          </span>
        </footer>
      </div>
    </div>,
    document.body,
  )
}