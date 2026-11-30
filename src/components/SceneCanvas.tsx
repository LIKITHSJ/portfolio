import { useEffect, useRef, useState } from 'react'
import { scenes } from '../lib/scenes'

type Props = { slug: string; className?: string }

export default function SceneCanvas({ slug, className = '' }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [caption, setCaption] = useState('')

  useEffect(() => {
    const scene = scenes[slug]
    const wrap = wrapRef.current
    const canvas = canvasRef.current
    if (!scene || !wrap || !canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let raf = 0
    let visible = false
    let elapsed = 0
    let prev = 0
    let lastCap = ''

    const draw = (t: number) => {
      const css = getComputedStyle(document.documentElement)
      const colors = {
        accent: css.getPropertyValue('--color-accent').trim() || '#39ff88',
        dim: css.getPropertyValue('--color-dim').trim() || '#6b6b6b',
        fg: css.getPropertyValue('--color-fg').trim() || '#d4d4d4',
        bg: css.getPropertyValue('--color-bg').trim() || '#050505',
        red: '#ff4d5e',
      }
      const w = wrap.clientWidth
      const h = wrap.clientHeight
      const dpr = window.devicePixelRatio || 1
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr)
        canvas.height = Math.round(h * dpr)
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)
      const cap = scene.draw(ctx, w, h, t, colors)
      ctx.fillStyle = colors.accent
      ctx.globalAlpha = 0.6
      ctx.fillRect(0, h - 2, (w * t) / scene.length, 2)
      ctx.globalAlpha = 1
      if (cap !== lastCap) {
        lastCap = cap
        setCaption(cap)
      }
    }

    const tick = (now: number) => {
      if (!visible) {
        raf = 0
        prev = 0
        return
      }
      if (prev) elapsed += now - prev
      prev = now
      draw((elapsed / 1000) % scene.length)
      raf = requestAnimationFrame(tick)
    }

    // only animate while on screen
    const io = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting
        if (visible && !raf && !still) raf = requestAnimationFrame(tick)
      },
      { threshold: 0.15 },
    )
    io.observe(wrap)
    if (still) draw(scene.length - 0.05)

    return () => {
      io.disconnect()
      cancelAnimationFrame(raf)
    }
  }, [slug])

  return (
    <div className={className}>
      <div ref={wrapRef} className="relative h-[470px] border border-line sm:h-80">
        <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
      </div>
      <p className="mt-2 min-h-5 text-xs text-dim">
        <span className="text-accent">› </span>
        {caption}
      </p>
    </div>
  )
}