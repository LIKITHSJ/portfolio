import { useCallback, useEffect, useRef, useState } from 'react'
import type { HandLandmarker } from '@mediapipe/tasks-vision'

type Mode = 'choose' | 'ghost' | 'cam'
export type CamState = 'off' | 'ghost' | 'on'

const MP_VERSION = '1.2.3'
const HAND_MODEL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'
const RAMP = ' .,:;-=+*#%@'
const RAMP3D = " .'`^\",:;Il!i~+_-?][}{1)(|\\/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$"
const HEX = '0123456789abcdef'
const ALARM_RED = '#ff2d3d'

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const rand = () => Math.random()
const nowMs = () => performance.now()
const randHex = () => HEX[Math.floor(rand() * 16)]

function themeColors() {
  const css = getComputedStyle(document.documentElement)
  return {
    accent: css.getPropertyValue('--color-accent').trim() || '#39ff88',
    fg: css.getPropertyValue('--color-fg').trim() || '#d4d4d4',
    dim: css.getPropertyValue('--color-dim').trim() || '#6b6b6b',
  }
}

function fitCanvas(canvas: HTMLCanvasElement, w: number, h: number) {
  const dpr = window.devicePixelRatio || 1
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
  }
  return dpr
}

// ── hand gesture: middle finger up, others folded ──
type LM = { x: number; y: number; z: number }
const d3 = (a: LM, b: LM) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
const ratio = (lm: LM[], tip: number, pip: number) => d3(lm[tip], lm[0]) / (d3(lm[pip], lm[0]) || 1)
function isRudeGesture(lm: LM[]) {
  if (lm.length < 21) return false
  const middleUp = ratio(lm, 12, 10) > 1.15
  const indexDown = ratio(lm, 8, 6) < 1.05
  const ringDown = ratio(lm, 16, 14) < 1.05
  const pinkyDown = ratio(lm, 20, 18) < 1.05
  return middleUp && indexDown && ringDown && pinkyDown
}

// ── 3D shapes (signed distance fields) ──
const len3 = (x: number, y: number, z: number) => Math.sqrt(x * x + y * y + z * z)

function smin(a: number, b: number, k: number) {
  const h = clamp(0.5 + (0.5 * (b - a)) / k, 0, 1)
  return b * (1 - h) + a * h - k * h * (1 - h)
}
const smax = (a: number, b: number, k: number) => -smin(-a, -b, k)

const sph = (x: number, y: number, z: number, cx: number, cy: number, cz: number, r: number) =>
  len3(x - cx, y - cy, z - cz) - r

function ell(x: number, y: number, z: number, cx: number, cy: number, cz: number, rx: number, ry: number, rz: number) {
  const px = (x - cx) / rx
  const py = (y - cy) / ry
  const pz = (z - cz) / rz
  const k0 = len3(px, py, pz)
  const k1 = len3(px / rx, py / ry, pz / rz)
  return k1 < 1e-6 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1
}

function cap(x: number, y: number, z: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number, r: number) {
  const pax = x - ax
  const pay = y - ay
  const paz = z - az
  const bax = bx - ax
  const bay = by - ay
  const baz = bz - az
  const h = clamp((pax * bax + pay * bay + paz * baz) / (bax * bax + bay * bay + baz * baz), 0, 1)
  return len3(pax - bax * h, pay - bay * h, paz - baz * h) - r
}

function rbox(x: number, y: number, z: number, cx: number, cy: number, cz: number, bx: number, by: number, bz: number, r: number) {
  const qx = Math.abs(x - cx) - bx
  const qy = Math.abs(y - cy) - by
  const qz = Math.abs(z - cz) - bz
  return len3(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r
}

// eyeball centre (mirrored on x) and radius
const EX = 0.25
const EY = 0.1
const EZ = 0.55
const ER = 0.12

// face
function headSDF(x: number, y: number, z: number) {
  const ax = Math.abs(x)
  let d = ell(x, y, z, 0, 0.18, -0.12, 0.74, 0.86, 0.8) // skull
  d = smin(d, ell(x, y, z, 0, -0.32, 0.1, 0.56, 0.52, 0.62), 0.25) // jaw
  d = smin(d, sph(x, y, z, 0, -0.72, 0.36, 0.17), 0.18) // chin
  d = smin(d, sph(ax, y, z, 0.4, -0.05, 0.38, 0.2), 0.18) // cheekbones
  d = smin(d, ell(x, y, z, 0, 0.25, 0.58, 0.5, 0.09, 0.16), 0.12) // brow ridge
  d = smax(d, -sph(ax, y, z, EX, EY, 0.7, 0.16), 0.07) // eye sockets
  d = smin(d, cap(x, y, z, 0, 0.16, 0.7, 0, -0.18, 0.9, 0.065), 0.07) // nose bridge
  d = smin(d, sph(x, y, z, 0, -0.2, 0.9, 0.09), 0.06) // nose tip
  d = smin(d, sph(ax, y, z, 0.09, -0.25, 0.8, 0.07), 0.05) // nostrils
  d = smin(d, ell(x, y, z, 0, -0.43, 0.68, 0.2, 0.05, 0.09), 0.05) // upper lip
  d = smin(d, ell(x, y, z, 0, -0.52, 0.66, 0.18, 0.06, 0.09), 0.05) // lower lip
  d = smax(d, -ell(x, y, z, 0, -0.475, 0.76, 0.17, 0.012, 0.08), 0.02) // mouth line
  d = smin(d, cap(x, y, z, 0, -0.55, -0.12, 0, -1.6, -0.12, 0.34), 0.2) // neck
  return d
}
const eyeSDF = (x: number, y: number, z: number) => sph(Math.abs(x), y, z, EX, EY, EZ, ER)

// hoodie: hood shell + shoulders + drawstrings
function hoodSDF(x: number, y: number, z: number) {
  const ax = Math.abs(x)
  let d = ell(x, y, z, 0, 0.12, -0.08, 0.98, 1.1, 1.0) // hood outside
  d = smax(d, -ell(x, y, z, 0, 0.1, 0.0, 0.86, 0.98, 0.92), 0.04) // hollow inside
  d = smax(d, -ell(x, y, z, 0, -0.1, 0.95, 0.6, 0.88, 0.6), 0.08) // face opening
  d = smin(d, ell(x, y, z, 0, -1.45, -0.12, 1.4, 0.55, 0.72), 0.3) // shoulders
  d = Math.min(d, cap(ax, y, z, 0.2, -0.62, 0.62, 0.22, -1.15, 0.66, 0.025)) // drawstrings
  return d
}

const faceSDF = (x: number, y: number, z: number) => Math.min(headSDF(x, y, z), eyeSDF(x, y, z), hoodSDF(x, y, z))

// skull (x-ray sees through the hood)
function skullSDF(x: number, y: number, z: number) {
  const ax = Math.abs(x)
  let d = ell(x, y, z, 0, 0.2, -0.1, 0.7, 0.82, 0.78) // cranium
  d = smin(d, ell(x, y, z, 0, -0.14, 0.2, 0.46, 0.26, 0.5), 0.18) // upper jaw
  d = smin(d, sph(ax, y, z, 0.42, -0.06, 0.34, 0.13), 0.1) // cheekbones
  d = smax(d, -sph(ax, y, z, 0.24, 0.08, 0.6, 0.18), 0.04) // hollow eye sockets
  d = smax(d, -ell(x, y, z, 0, -0.13, 0.66, 0.08, 0.13, 0.25), 0.03) // nasal cavity
  d = smax(d, -sph(ax, y, z, 0.38, -0.34, 0.48, 0.13), 0.08) // cheek hollows
  d = smin(d, ell(x, y, z, 0, -0.56, 0.14, 0.42, 0.13, 0.44), 0.08) // jawbone
  d = smin(d, sph(x, y, z, 0, -0.6, 0.46, 0.1), 0.06) // chin bone
  if (y > -0.52 && y < -0.26 && z > 0.3 && ax < 0.4) {
    for (let i = -4; i <= 4; i++) {
      const a = i * 0.16
      const tx = Math.sin(a) * 0.3
      const tz = 0.34 + Math.cos(a) * 0.3
      d = Math.min(d, rbox(x, y, z, tx, -0.34, tz, 0.022, 0.04, 0.02, 0.008))
      d = Math.min(d, rbox(x, y, z, tx * 0.95, -0.44, tz - 0.01, 0.02, 0.035, 0.02, 0.008))
    }
  }
  if (y < -0.62) {
    for (let k = 0; k < 4; k++) d = Math.min(d, ell(x, y, z, 0, -0.82 - k * 0.2, -0.12, 0.15, 0.06, 0.13))
    d = Math.min(d, cap(x, y, z, 0, -0.7, -0.14, 0, -1.6, -0.14, 0.05))
  }
  return d
}

// camera (pulled back a little to fit hood + shoulders)
const CAM_Y = -0.3
const CAM_Z = 4.2
const FOV = 0.4
const BOUND_Y = -0.35
const BOUND_R = 1.95

type Props = { onState?: (s: CamState) => void; onAlarm?: (on: boolean) => void }

export default function Tracker({ onState, onAlarm }: Props) {
  const [mode, setMode] = useState<Mode>('choose')
  const [status, setStatus] = useState('')
  const wrapRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    onState?.(mode === 'cam' ? 'on' : mode === 'ghost' ? 'ghost' : 'off')
  }, [mode, onState])

  const startCam = useCallback(() => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus('no camera available — using no-camera mode')
      setMode('ghost')
      return
    }
    setStatus('requesting camera…')
    setMode('cam')
  }, [])

  // ── no-camera mode: hooded 3D head + x-ray skull + hacker effects ──
  useEffect(() => {
    if (mode === 'cam') return
    const wrap = wrapRef.current
    const canvas = canvasRef.current
    if (!wrap || !canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const look = { x: 0, y: 0 }
    const target = { x: 0, y: 0 }
    let cursor: { x: number; y: number } | null = null
    let lastMove = nowMs()
    let nextBlink = nowMs() + 2000 + rand() * 3000
    let blinkStart = -1000
    let nextGlitch = nowMs() + 3000
    let glitchUntil = 0
    let glitchRows = new Map<number, number>()
    let drops: { y: number; speed: number }[] = []
    let raf = 0

    const onMove = (e: PointerEvent) => {
      const r = wrap.getBoundingClientRect()
      target.x = clamp((e.clientX - (r.left + r.width / 2)) / (window.innerWidth / 2), -1, 1)
      target.y = clamp((e.clientY - (r.top + r.height / 2)) / (window.innerHeight / 2), -1, 1)
      cursor = { x: e.clientX - r.left, y: e.clientY - r.top }
      lastMove = nowMs()
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerdown', onMove)

    const tick = () => {
      const now = nowMs()
      const { accent, fg, dim } = themeColors()
      const w = wrap.clientWidth
      const h = wrap.clientHeight
      const dpr = fitCanvas(canvas, w, h)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)

      if (!still && now - lastMove > 3000) {
        target.x = 0.55 * Math.sin(now / 1700)
        target.y = 0.3 * Math.sin(now / 2300)
        cursor = null
      }
      look.x += (target.x - look.x) * 0.1
      look.y += (target.y - look.y) * 0.1

      if (!still && now > nextBlink) {
        blinkStart = now
        nextBlink = now + 2500 + rand() * 3500
      }
      const blinking = now - blinkStart < 150

      if (!still && now > nextGlitch) {
        glitchUntil = now + 140
        nextGlitch = now + 3500 + rand() * 4000
        glitchRows = new Map()
      }
      const glitching = now < glitchUntil

      const yaw = look.x * 0.55
      const pitch = look.y * 0.35
      const ca = Math.cos(yaw)
      const sa = Math.sin(yaw)
      const cb = Math.cos(pitch)
      const sb = Math.sin(pitch)
      const toHead = (x: number, y: number, z: number): [number, number, number] => {
        const x1 = x * ca - z * sa
        const z1 = x * sa + z * ca
        return [x1, y * cb + z1 * sb, -y * sb + z1 * cb]
      }
      const toWorld = (x: number, y: number, z: number): [number, number, number] => {
        const y1 = y * cb - z * sb
        const z1 = y * sb + z * cb
        return [x * ca + z1 * sa, y1, -x * sa + z1 * ca]
      }

      const [rox, roy, roz] = toHead(0, CAM_Y, CAM_Z)
      let lx = 0.3 + look.x * 1.1
      let ly = 0.55 - look.y * 0.9
      let lz = 0.9
      const ll = len3(lx, ly, lz)
      lx /= ll
      ly /= ll
      lz /= ll
      const [Lx, Ly, Lz] = toHead(lx, ly, lz)
      const [gx, gy, gz] = toHead(look.x * 3.2, CAM_Y - look.y * 2.2, CAM_Z)

      const fs = 9
      ctx.font = `${fs}px "IBM Plex Mono", monospace`
      ctx.textBaseline = 'top'
      ctx.textAlign = 'left'
      const cw = ctx.measureText('M').width
      const lh = fs * 1.15
      const top = 18
      const cols = Math.min(72, Math.max(10, Math.floor(w / cw)))
      const rows = Math.max(6, Math.floor((h - top - 16) / lh))
      const aspect = (cols * cw) / (rows * lh)
      const offX = (w - cols * cw) / 2
      const occ = new Uint8Array(cols * rows)

      const scan = still ? 0.45 : 0.45 + 0.35 * Math.sin(now / 1500)
      const band = 0.12

      if (glitching && glitchRows.size === 0) {
        for (let k = 0; k < 4; k++) glitchRows.set(Math.floor(rand() * rows), Math.round((rand() - 0.5) * 10))
      }

      for (let r = 0; r < rows; r++) {
        const rowFrac = (r + 0.5) / rows
        const inBand = Math.abs(rowFrac - scan) < band
        const S = inBand ? skullSDF : faceSDF
        const shift = glitching ? (glitchRows.get(r) ?? 0) : 0

        for (let c = 0; c < cols; c++) {
          let dx = (((c + 0.5) / cols) * 2 - 1) * aspect * FOV
          let dy = -(rowFrac * 2 - 1) * FOV
          let dz = -1
          const dl = len3(dx, dy, dz)
          dx /= dl
          dy /= dl
          dz /= dl
          const [hx, hy, hz] = toHead(dx, dy, dz)

          const oy = roy - BOUND_Y
          const bq = rox * hx + oy * hy + roz * hz
          const cq = rox * rox + oy * oy + roz * roz - BOUND_R * BOUND_R
          const disc = bq * bq - cq
          if (disc < 0) continue
          const sq = Math.sqrt(disc)
          let t = Math.max(0, -bq - sq)
          const tEnd = -bq + sq

          let hit = false
          for (let i = 0; i < 56 && t < tEnd; i++) {
            const d = S(rox + hx * t, roy + hy * t, roz + hz * t)
            if (d < 0.002) {
              hit = true
              break
            }
            t += d
          }
          if (!hit) continue

          const px = rox + hx * t
          const py = roy + hy * t
          const pz = roz + hz * t

          const e = 0.002
          const n1 = S(px + e, py - e, pz - e)
          const n2 = S(px - e, py - e, pz + e)
          const n3 = S(px - e, py + e, pz - e)
          const n4 = S(px + e, py + e, pz + e)
          let nx = n1 - n2 - n3 + n4
          let ny = -n1 - n2 + n3 + n4
          let nz = -n1 + n2 - n3 + n4
          const nl = len3(nx, ny, nz) || 1
          nx /= nl
          ny /= nl
          nz /= nl

          const diff = Math.max(0, nx * Lx + ny * Ly + nz * Lz)
          const ao = clamp(S(px + nx * 0.12, py + ny * 0.12, pz + nz * 0.12) / 0.12, 0.25, 1)
          const rim = Math.pow(1 - Math.max(0, -(nx * hx + ny * hy + nz * hz)), 3)
          let b = 0.08 + 0.72 * diff * ao + 0.18 * rim
          let iris = false
          let hood = false

          if (!inBand) {
            if (hoodSDF(px, py, pz) < 0.004) {
              hood = true
              b = 0.04 + 0.42 * diff * ao + 0.06 * rim // dark fabric
            } else {
              // the hood shadows the face: darker at the top and sides
              b *= clamp(1.15 - Math.max(0, py - 0.05) * 1.4 - Math.abs(px) * 0.5, 0.3, 1)

              if (eyeSDF(px, py, pz) < 0.004) {
                if (blinking) {
                  b = Math.abs(py - EY) < 0.015 ? 0.03 : b * 0.85
                } else {
                  const s = px < 0 ? -1 : 1
                  const ex = s * EX
                  let vx = px - ex
                  let vy = py - EY
                  let vz = pz - EZ
                  const vl = len3(vx, vy, vz)
                  vx /= vl
                  vy /= vl
                  vz /= vl
                  let tx = gx - ex
                  let ty = gy - EY
                  let tz = gz - EZ
                  const tl = len3(tx, ty, tz)
                  tx /= tl
                  ty /= tl
                  tz /= tl
                  const dd = vx * tx + vy * ty + vz * tz
                  if (dd > 0.975) b = 0
                  else if (dd > 0.9) {
                    b = 0.45 + 0.4 * diff // iris glows a little in the dark
                    iris = true
                  } else b = 0.4 + 0.3 * diff
                }
              }
            }
          }

          const idx = Math.round(clamp(b, 0, 1) * (RAMP3D.length - 1))
          if (idx <= 0) continue
          occ[r * cols + c] = 1
          const glitchChar = shift !== 0 && rand() < 0.35
          ctx.globalAlpha = (hood ? 0.25 : 0.35) + 0.65 * clamp(b, 0, 1)
          ctx.fillStyle = inBand || iris || shift !== 0 ? accent : hood ? dim : fg
          ctx.fillText(glitchChar ? randHex() : RAMP3D[idx], offX + (c + shift) * cw, top + r * lh)
        }
      }
      ctx.globalAlpha = 1

      // matrix rain behind
      if (drops.length !== cols) {
        drops = Array.from({ length: cols }, () => ({ y: rand() * rows, speed: 0.15 + rand() * 0.35 }))
      }
      ctx.fillStyle = accent
      for (let c = 0; c < cols; c += 2) {
        const drop = drops[c]
        if (!still) drop.y += drop.speed
        if (drop.y - 10 > rows) {
          drop.y = -rand() * rows * 0.5
          drop.speed = 0.15 + rand() * 0.35
        }
        for (let k = 0; k < 10; k++) {
          const r = Math.floor(drop.y) - k
          if (r < 0 || r >= rows || occ[r * cols + c]) continue
          ctx.globalAlpha = 0.22 * (1 - k / 10)
          ctx.fillText(randHex(), offX + c * cw, top + r * lh)
        }
      }
      ctx.globalAlpha = 1

      // x-ray scan lines
      const bandTop = top + (scan - band) * rows * lh
      const bandBot = top + (scan + band) * rows * lh
      ctx.strokeStyle = accent
      ctx.lineWidth = 1
      ctx.globalAlpha = 0.5
      ctx.setLineDash([2, 4])
      ctx.beginPath()
      ctx.moveTo(0, bandTop)
      ctx.lineTo(w, bandTop)
      ctx.moveTo(0, bandBot)
      ctx.lineTo(w, bandBot)
      ctx.stroke()
      ctx.setLineDash([])
      ctx.globalAlpha = 1
      ctx.font = `9px "IBM Plex Mono", monospace`
      ctx.fillStyle = accent
      ctx.textAlign = 'right'
      ctx.textBaseline = 'bottom'
      ctx.fillText('x-ray', w - 2, bandTop - 1)
      ctx.textAlign = 'left'

      const project = (wx: number, wy: number, wz: number) => {
        const rz = CAM_Z - wz
        const sx = wx / rz / FOV
        const sy = (wy - CAM_Y) / rz / FOV
        return {
          x: offX + (sx / aspect + 1) * 0.5 * cols * cw,
          y: top + (1 - sy) * 0.5 * rows * lh,
          sw: ((0.17 / rz / FOV / aspect) * cols * cw) / 2,
          sh: ((0.13 / rz / FOV) * rows * lh) / 2,
        }
      }

      // glowing pupils in the skull's eye sockets
      ;[-1, 1].forEach((s) => {
        let tx = gx - s * EX
        let ty = gy - EY
        let tz = gz - EZ
        const tl = len3(tx, ty, tz)
        tx /= tl
        ty /= tl
        tz /= tl
        const [wx, wy, wz] = toWorld(s * EX + tx * 0.06, EY + ty * 0.06, EZ - 0.02 + tz * 0.06)
        const p = project(wx, wy, wz)
        if (p.y > bandTop && p.y < bandBot) {
          ctx.fillStyle = accent
          ctx.shadowColor = accent
          ctx.shadowBlur = 12
          ctx.beginPath()
          ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2)
          ctx.fill()
          ctx.shadowBlur = 0
        }
      })

      // eye-tracking boxes + connector lines
      const mag = Math.hypot(look.x, look.y)
      ctx.lineWidth = 1
      ctx.strokeStyle = accent
      ctx.fillStyle = accent
      ;[-1, 1].forEach((s, i) => {
        const [wx, wy, wz] = toWorld(s * EX, EY, EZ + 0.08)
        const p = project(wx, wy, wz)
        const hw = p.sw + 4
        const hh = p.sh + 4
        ctx.setLineDash([3, 3])
        ctx.strokeRect(p.x - hw, p.y - hh, hw * 2, hh * 2)
        ctx.textBaseline = i === 0 ? 'bottom' : 'top'
        ctx.fillText(`['eye:${i ? 'r' : 'l'}'] ${mag.toFixed(4)}`, p.x - hw, i === 0 ? p.y - hh - 2 : p.y + hh + 2)
        if (cursor) {
          ctx.globalAlpha = 0.45
          ctx.beginPath()
          ctx.moveTo(p.x, p.y)
          ctx.lineTo(clamp(cursor.x, 0, w), clamp(cursor.y, 0, h))
          ctx.stroke()
          ctx.globalAlpha = 1
        }
      })
      ctx.setLineDash([])
      if (cursor && cursor.x >= 0 && cursor.x <= w && cursor.y >= 0 && cursor.y <= h) {
        ctx.strokeRect(cursor.x - 4, cursor.y - 4, 8, 8)
      }

      // header + HUD
      ctx.font = `10px "IBM Plex Mono", monospace`
      ctx.textBaseline = 'top'
      ctx.fillStyle = dim
      ctx.fillText('./face --track · ghost · x-ray', 0, 0)
      const code = ((Math.floor(now / 90) * 2654435761) >>> 0).toString(16).padStart(8, '0').slice(0, 6)
      ctx.font = `9px "IBM Plex Mono", monospace`
      ctx.textBaseline = 'bottom'
      ctx.fillText(`subject: guest · threat: low · 0x${code}`, 0, h - 2)

      if (!still) raf = requestAnimationFrame(tick)
    }

    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerdown', onMove)
    }
  }, [mode])

  // ── camera mode: ASCII webcam + MediaPipe hands + gesture alarm ──
  useEffect(() => {
    if (mode !== 'cam') return
    const wrap = wrapRef.current
    const canvas = canvasRef.current
    const video = videoRef.current
    if (!wrap || !canvas || !video) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let cancelled = false
    let raf = 0
    let stream: MediaStream | null = null
    let hands: HandLandmarker | null = null
    let connections: { start: number; end: number }[] = []
    const off = document.createElement('canvas')
    const octx = off.getContext('2d', { willReadFrequently: true })

    // alarm debounce
    let alarm = false
    let hits = 0
    let misses = 0
    const setAlarm = (on: boolean) => {
      if (on !== alarm) {
        alarm = on
        onAlarm?.(on)
      }
    }

    const loop = () => {
      const now = nowMs()
      const { accent, fg, dim } = themeColors()
      const w = wrap.clientWidth
      const h = wrap.clientHeight
      const dpr = fitCanvas(canvas, w, h)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)

      const vw = video.videoWidth
      const vh = video.videoHeight
      if (vw && vh && octx) {
        const fs = 10
        ctx.font = `${fs}px "IBM Plex Mono", monospace`
        ctx.textBaseline = 'top'
        ctx.textAlign = 'left'
        const cw = ctx.measureText('M').width
        const lh = fs * 1.1
        const top = 18
        const cols = Math.max(10, Math.floor(w / cw))
        const rows = Math.max(6, Math.floor((h - top - 4) / lh))
        const A = (cols * cw) / (rows * lh)

        let sw = vw
        let sh = vw / A
        if (sh > vh) {
          sh = vh
          sw = vh * A
        }
        const sx = (vw - sw) / 2
        const sy = (vh - sh) / 2

        off.width = cols
        off.height = rows
        octx.save()
        octx.translate(cols, 0)
        octx.scale(-1, 1)
        octx.drawImage(video, sx, sy, sw, sh, 0, 0, cols, rows)
        octx.restore()
        const data = octx.getImageData(0, 0, cols, rows).data

        ctx.fillStyle = alarm ? ALARM_RED : fg
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const i = (r * cols + c) * 4
            const lum = clamp(((0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255 - 0.12) * 1.4, 0, 1)
            if (lum < 0.08) continue
            ctx.globalAlpha = 0.3 + 0.7 * lum
            ctx.fillText(RAMP[clamp(Math.round(lum * (RAMP.length - 1)), 1, RAMP.length - 1)], c * cw, top + r * lh)
          }
        }
        ctx.globalAlpha = 1

        if (hands) {
          const res = hands.detectForVideo(video, now)
          let rude = false
          const P = (p: { x: number; y: number }) => ({
            x: (1 - (p.x * vw - sx) / sw) * cols * cw,
            y: top + ((p.y * vh - sy) / sh) * rows * lh,
          })
          res.landmarks.forEach((lm, i) => {
            const thisRude = isRudeGesture(lm as LM[])
            if (thisRude) rude = true
            const color = thisRude ? ALARM_RED : accent
            const pts = lm.map(P)
            ctx.strokeStyle = color
            ctx.lineWidth = 2
            for (const { start, end } of connections) {
              ctx.beginPath()
              ctx.moveTo(pts[start].x, pts[start].y)
              ctx.lineTo(pts[end].x, pts[end].y)
              ctx.stroke()
            }
            ctx.fillStyle = color
            for (const p of pts) {
              ctx.beginPath()
              ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2)
              ctx.fill()
            }
            const xs = pts.map((p) => p.x)
            const ys = pts.map((p) => p.y)
            const x0 = Math.min(...xs) - 8
            const y0 = Math.min(...ys) - 8
            ctx.setLineDash([3, 3])
            ctx.lineWidth = 1
            ctx.strokeRect(x0, y0, Math.max(...xs) - x0 + 8, Math.max(...ys) - y0 + 8)
            ctx.setLineDash([])
            const hd = res.handedness?.[i]?.[0]
            ctx.font = `9px "IBM Plex Mono", monospace`
            ctx.textBaseline = 'bottom'
            ctx.fillText(`['hand${i}:${(hd?.categoryName ?? '?')[0].toLowerCase()}'] ${(hd?.score ?? 0).toFixed(4)}`, x0, y0 - 2)
          })

          // debounce: on after 3 frames, off after 6 clean frames
          if (rude) {
            hits++
            misses = 0
          } else {
            misses++
            hits = 0
          }
          if (!alarm && hits >= 3) setAlarm(true)
          if (alarm && misses >= 6) setAlarm(false)
        }

        if (alarm) {
          ctx.font = `bold 12px "IBM Plex Mono", monospace`
          ctx.textAlign = 'center'
          ctx.textBaseline = 'middle'
          ctx.fillStyle = ALARM_RED
          ctx.fillText('ACCESS DENIED · gesture not allowed', w / 2, h / 2)
          ctx.textAlign = 'left'
        }
      }

      ctx.font = `10px "IBM Plex Mono", monospace`
      ctx.textBaseline = 'top'
      ctx.fillStyle = dim
      ctx.fillText('./face --track · camera (local only)', 0, 0)

      raf = requestAnimationFrame(loop)
    }

    const start = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
          audio: false,
        })
        if (cancelled) return
        video.srcObject = stream
        await video.play()
        setStatus('loading hand model…')
        raf = requestAnimationFrame(loop)

        try {
          const { FilesetResolver, HandLandmarker } = await import('@mediapipe/tasks-vision')
          const fileset = await FilesetResolver.forVisionTasks(
            `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VERSION}/wasm`,
          )
          const hl = await HandLandmarker.createFromOptions(fileset, {
            baseOptions: { modelAssetPath: HAND_MODEL, delegate: 'GPU' },
            runningMode: 'VIDEO',
            numHands: 2,
          })
          if (cancelled) {
            hl.close()
            return
          }
          hands = hl
          connections = HandLandmarker.HAND_CONNECTIONS
          setStatus('show your hand ✋')
          setTimeout(() => !cancelled && setStatus(''), 2500)
        } catch {
          if (!cancelled) setStatus('hand model unavailable — ASCII only')
        }
      } catch {
        if (cancelled) return
        setStatus('camera blocked — switching to no-camera mode')
        setTimeout(() => {
          if (!cancelled) {
            setStatus('')
            setMode('ghost')
          }
        }, 1500)
      }
    }
    start()

    return () => {
      cancelled = true
      cancelAnimationFrame(raf)
      stream?.getTracks().forEach((t) => t.stop())
      video.srcObject = null
      hands?.close()
      onAlarm?.(false) // never leave the red frame on
    }
  }, [mode, onAlarm])

  return (
    <div ref={wrapRef} className="relative h-full w-full overflow-hidden">
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
      <video ref={videoRef} playsInline muted className="pointer-events-none absolute h-px w-px opacity-0" />

      {mode === 'choose' && (
        <div className="absolute inset-0 flex flex-col justify-center gap-2 bg-bg/80 p-2 text-xs">
          <div className="text-dim">$ ./face --track</div>
          <button
            onClick={startCam}
            className="border border-accent px-2 py-1.5 text-left text-accent hover:bg-accent hover:text-bg"
          >
            [1] use camera <span className="opacity-70">— hand tracking + ASCII you</span>
          </button>
          <button
            onClick={() => setMode('ghost')}
            className="border border-line px-2 py-1.5 text-left text-fg hover:border-accent"
          >
            [2] no camera <span className="text-dim">— hooded 3D ASCII face</span>
          </button>
          <div className="text-[10px] text-dim">camera runs locally in your browser · nothing is recorded or uploaded</div>
        </div>
      )}

      {mode !== 'choose' && (
        <div className="absolute right-0 top-0 z-10 flex border border-line bg-bg text-[10px]">
          <button
            onClick={() => mode !== 'cam' && startCam()}
            className={`px-2 py-0.5 ${mode === 'cam' ? 'bg-accent text-bg' : 'text-dim hover:text-accent'}`}
            aria-pressed={mode === 'cam'}
          >
            camera
          </button>
          <button
            onClick={() => mode !== 'ghost' && setMode('ghost')}
            className={`border-l border-line px-2 py-0.5 ${mode === 'ghost' ? 'bg-accent text-bg' : 'text-dim hover:text-accent'}`}
            aria-pressed={mode === 'ghost'}
          >
            no camera
          </button>
        </div>
      )}

      {status && <div className="absolute inset-x-0 bottom-4 text-center text-[10px] text-accent">{status}</div>}
    </div>
  )
}