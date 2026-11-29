import { useCallback, useEffect, useRef, useState } from 'react'
import type { FxKind } from '../lib/bus'

const rnd = () => Math.random()
const nowMs = () => performance.now()
const KANA = 'ಅಆಇಈಉಊಎಏಐಒಓಔಕಖಗಘಚಛಜಝಟಠಡಢಣತಥದಧನಪಫಬಭಮಯರಲವಶಷಸಹಳ೦೧೨೩೪೫೬೭೮೯'
const hex = (n: number) => Array.from({ length: n }, () => '0123456789abcdef'[Math.floor(rnd() * 16)]).join('')

function hackLine(): string {
  const r = rnd()
  if (r < 0.25) return `0x${hex(8)}:  ${Array.from({ length: 8 }, () => hex(2)).join(' ')}  ${hex(4)}`
  if (r < 0.45) return `[+] scanning 10.0.${Math.floor(rnd() * 255)}.${Math.floor(rnd() * 255)} ... port ${Math.floor(rnd() * 65535)} open`
  if (r < 0.6) return `[*] bypassing firewall layer ${1 + Math.floor(rnd() * 7)}/7`
  if (r < 0.75) {
    const p = Math.floor(rnd() * 100)
    const f = Math.round(p / 5)
    return `[${'█'.repeat(f)}${'░'.repeat(20 - f)}] ${p}% decrypting rsa-4096`
  }
  if (r < 0.88) return `$ ssh root@${hex(4)}.mainframe -p ${2000 + Math.floor(rnd() * 7000)}`
  return `[ok] injecting payload ${hex(12)}`
}

// ── a small ASCII train with your projects as carriages ──
const ENGINE_RAW = [
  '                    ',
  '       .--.         ',
  '    __|__|_______   ',
  '   |  []   [] |  \\_ ',
  ' __|__________|____\\',
  '/_O_O______O_O_____/',
]
const SMOKE = ['    (  )  ( )   (  )', '   ( )  (  )  ( )   ', '  (  )  ( )  (  )   ']

function car(label: string): string[] {
  const w = label.length + 6
  return [
    ' '.repeat(w),
    ' '.repeat(w),
    ' ' + '_'.repeat(w - 2) + ' ',
    '|  ' + label + '  |',
    '|' + '_'.repeat(w - 2) + '|',
    '  O' + ' '.repeat(w - 6) + 'O  ',
  ]
}

function buildTrain() {
  const ew = Math.max(...ENGINE_RAW.map((r) => r.length))
  const engine = ENGINE_RAW.map((r) => r.padEnd(ew))
  const pieces = [engine, car('revive-link'), car('iot-fort'), car('evasight')]
  const rows = Array.from({ length: 6 }, (_, r) =>
    pieces.map((p, i) => p[r] + (i < pieces.length - 1 ? (r === 4 ? '==' : '  ') : '')).join(''),
  )
  return { rows, width: Math.max(...rows.map((r) => r.length)), engineW: ew }
}

function FxLayer({ kind, onDone }: { kind: FxKind; onDone: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const css = getComputedStyle(document.documentElement)
    const accent = css.getPropertyValue('--color-accent').trim() || '#39ff88'
    const fg = css.getPropertyValue('--color-fg').trim() || '#d4d4d4'
    const dim = css.getPropertyValue('--color-dim').trim() || '#6b6b6b'
    const bg = css.getPropertyValue('--color-bg').trim() || '#050505'
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const W = () => window.innerWidth
    const H = () => window.innerHeight
    const resize = () => {
      const dpr = window.devicePixelRatio || 1
      canvas.width = W() * dpr
      canvas.height = H() * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.fillStyle = bg
      ctx.fillRect(0, 0, W(), H())
    }
    resize()
    window.addEventListener('resize', resize)

    let boost = 0
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onDone()
      else boost += 4
    }
    window.addEventListener('keydown', onKey)

    const start = nowMs()
    let raf = 0
    let drops: number[] = []
    const hackLines: string[] = []
    let acc = 0
    const train = buildTrain()
    let trainX = W()

    const mono = (px: number, bold = false) => `${bold ? 'bold ' : ''}${px}px "IBM Plex Mono", monospace`

    const tick = () => {
      const t = nowMs() - start
      const w = W()
      const h = H()

      if (kind === 'matrix') {
        const fs = 16
        const cols = Math.ceil(w / (fs * 1.4))
        if (drops.length !== cols) drops = Array.from({ length: cols }, () => -rnd() * 50)
        ctx.globalAlpha = 0.1
        ctx.fillStyle = bg
        ctx.fillRect(0, 0, w, h)
        ctx.globalAlpha = 1
        ctx.font = mono(fs)
        ctx.textBaseline = 'top'
        for (let c = 0; c < cols; c++) {
          const y = drops[c] * fs
          ctx.fillStyle = rnd() < 0.1 ? fg : accent
          ctx.fillText(KANA[Math.floor(rnd() * KANA.length)], c * fs * 1.4, y)
          drops[c] += 0.5 + (c % 3) * 0.15
          if (y > h && rnd() > 0.975) drops[c] = 0
        }
        if (t > 6000) {
          onDone()
          return
        }
      }

      if (kind === 'hack') {
        const fs = 14
        const lh = 18
        const maxLines = Math.floor((h - 60) / lh)
        acc += 1 + boost
        boost *= 0.9
        while (acc >= 3) {
          hackLines.push(hackLine())
          if (hackLines.length > maxLines) hackLines.shift()
          acc -= 3
        }
        ctx.fillStyle = bg
        ctx.fillRect(0, 0, w, h)
        ctx.font = mono(fs)
        ctx.textBaseline = 'top'
        ctx.fillStyle = accent
        ctx.globalAlpha = 0.85
        hackLines.forEach((l, i) => ctx.fillText(l, 16, 16 + i * lh))
        ctx.globalAlpha = 1

        if (t > 5500) {
          const msg = 'ACCESS GRANTED'
          ctx.font = mono(32, true)
          const mw = ctx.measureText(msg).width
          ctx.fillStyle = bg
          ctx.fillRect(w / 2 - mw / 2 - 24, h / 2 - 34, mw + 48, 68)
          ctx.strokeStyle = accent
          ctx.lineWidth = 2
          ctx.strokeRect(w / 2 - mw / 2 - 24, h / 2 - 34, mw + 48, 68)
          ctx.fillStyle = accent
          ctx.textAlign = 'center'
          ctx.textBaseline = 'middle'
          ctx.fillText(msg, w / 2, h / 2)
          ctx.textAlign = 'left'
        }
        ctx.font = mono(12)
        ctx.fillStyle = dim
        ctx.textBaseline = 'bottom'
        ctx.fillText('just for fun — nothing is actually being hacked · type to speed up · esc to exit', 16, h - 12)
        if (t > 7500) {
          onDone()
          return
        }
      }

      if (kind === 'sl') {
        const fs = 16
        const lh = 19
        ctx.fillStyle = bg
        ctx.fillRect(0, 0, w, h)
        ctx.font = mono(fs)
        ctx.textBaseline = 'top'
        const cw = ctx.measureText('M').width
        const frame = Math.floor(t / 120)
        const rows = train.rows.map((r, i) => {
          if (i === 0) return SMOKE[frame % SMOKE.length].padEnd(train.engineW) + r.slice(train.engineW)
          if (i === 5 && frame % 2) return r.replace(/O/g, 'o')
          return r
        })
        const y0 = h / 2 - (rows.length * lh) / 2
        ctx.fillStyle = accent
        rows.forEach((r, i) => ctx.fillText(r, trainX, y0 + i * lh))
        trainX -= 5
        ctx.font = mono(12)
        ctx.fillStyle = dim
        ctx.textBaseline = 'bottom'
        ctx.fillText('sl — you typed "sl" instead of "ls" · esc to exit', 16, h - 12)
        if (trainX + train.width * cw < 0) {
          onDone()
          return
        }
      }

      raf = requestAnimationFrame(tick)
    }

    let timer = 0
    if (still) {
      ctx.font = mono(16)
      ctx.fillStyle = accent
      ctx.fillText(`${kind} (reduced motion)`, 16, 32)
      timer = window.setTimeout(onDone, 1500)
    } else {
      raf = requestAnimationFrame(tick)
    }

    return () => {
      cancelAnimationFrame(raf)
      window.clearTimeout(timer)
      window.removeEventListener('resize', resize)
      window.removeEventListener('keydown', onKey)
    }
  }, [kind, onDone])

  return (
    <canvas
      ref={ref}
      onClick={onDone}
      aria-label={`${kind} effect, click or press Escape to close`}
      className="fixed inset-0 z-[70] h-screen w-screen cursor-pointer"
    />
  )
}

export default function Fx() {
  const [kind, setKind] = useState<FxKind | null>(null)
  const done = useCallback(() => setKind(null), [])

  useEffect(() => {
    const on = (e: Event) => setKind((e as CustomEvent<FxKind>).detail)
    window.addEventListener('fx:run', on)
    return () => window.removeEventListener('fx:run', on)
  }, [])

  return kind ? <FxLayer key={kind} kind={kind} onDone={done} /> : null
}