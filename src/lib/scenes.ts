export type Colors = { accent: string; dim: string; fg: string; bg: string; red: string }
type Ctx = CanvasRenderingContext2D
type P = { x: number; y: number }
export type Scene = { length: number; draw: (ctx: Ctx, w: number, h: number, t: number, c: Colors) => string }

// narrow = phone layout (matches Tailwind's sm breakpoint)
const NARROW = 640

// ── helpers ──
const clamp01 = (v: number) => Math.max(0, Math.min(1, v))
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const seg = (t: number, a: number, b: number) => clamp01((t - a) / (b - a))
const ease = (v: number) => 1 - Math.pow(1 - clamp01(v), 3)
const inOut = (v: number) => (v < 0.5 ? 2 * v * v : 1 - Math.pow(-2 * v + 2, 2) / 2)
const lerp = (a: P, b: P, k: number): P => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k })

function line(ctx: Ctx, a: P, b: P, color: string, width = 1.2, dash: number[] = []) {
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.setLineDash(dash)
  ctx.beginPath()
  ctx.moveTo(a.x, a.y)
  ctx.lineTo(b.x, b.y)
  ctx.stroke()
  ctx.setLineDash([])
}

function path(ctx: Ctx, pts: P[], k: number, color: string, width = 2) {
  const upto = k * (pts.length - 1)
  for (let i = 0; i < pts.length - 1; i++) {
    const local = clamp01(upto - i)
    if (local <= 0) break
    line(ctx, pts[i], lerp(pts[i], pts[i + 1], local), color, width)
  }
}

function dot(ctx: Ctx, p: P, r: number, color: string, glow = 0) {
  ctx.fillStyle = color
  ctx.shadowColor = color
  ctx.shadowBlur = glow
  ctx.beginPath()
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2)
  ctx.fill()
  ctx.shadowBlur = 0
}

function ring(ctx: Ctx, p: P, r: number, color: string, alpha: number) {
  ctx.globalAlpha = clamp01(alpha)
  ctx.strokeStyle = color
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2)
  ctx.stroke()
  ctx.globalAlpha = 1
}

function text(ctx: Ctx, s: string, x: number, y: number, color: string, size = 11, align: CanvasTextAlign = 'center', bold = false) {
  ctx.font = `${bold ? '600 ' : ''}${size}px "IBM Plex Mono", monospace`
  ctx.textAlign = align
  ctx.textBaseline = 'middle'
  ctx.fillStyle = color
  ctx.fillText(s, x, y)
}

function box(ctx: Ctx, x: number, y: number, w: number, h: number, color: string) {
  ctx.strokeStyle = color
  ctx.lineWidth = 1
  ctx.strokeRect(x + 0.5, y + 0.5, w, h)
}

function hop(t: number, a: number, b: number, from: P, to: P): P | null {
  if (t < a || t > b) return null
  return lerp(from, to, inOut(seg(t, a, b)))
}

// ── Revive-Link ──
const revive: Scene = {
  length: 16,
  draw(ctx, w, h, t, c) {
    const narrow = w < NARROW
    // wide: flow left → right · narrow: flow top → bottom
    const S = (x: number, y: number): P =>
      narrow ? { x: 40 + y * (w - 80), y: 50 + x * (h - 110) } : { x: 60 + x * (w - 120), y: 40 + y * (h - 90) }
    const N = {
      tower: S(0, 0.02),
      sos: S(0, 0.85),
      r1: S(0.27, 0.32),
      r2: S(0.38, 0.95),
      r3: S(0.58, 0.15),
      r4: S(0.66, 0.8),
      base: S(1, 0.5),
    }
    type K = keyof typeof N
    const links: [K, K][] = [
      ['sos', 'r1'], ['sos', 'r2'], ['r1', 'r2'], ['r1', 'r3'],
      ['r2', 'r4'], ['r3', 'r4'], ['r3', 'base'], ['r4', 'base'],
    ]
    const level: Partial<Record<K, number>> = { sos: 0, r1: 1, r2: 1, r3: 2, r4: 2, base: 3 }
    const failed = t >= 8
    const P1: K[] = ['sos', 'r1', 'r3', 'base']
    const P2: K[] = ['r1', 'r2', 'r4', 'base']

    // cell tower down
    const tw = N.tower
    line(ctx, { x: tw.x - 8, y: tw.y + 14 }, { x: tw.x, y: tw.y - 10 }, c.dim)
    line(ctx, { x: tw.x + 8, y: tw.y + 14 }, { x: tw.x, y: tw.y - 10 }, c.dim)
    if (Math.floor(t * 2.5) % 2 === 0) text(ctx, '✕', tw.x + 18, tw.y, c.red, 14, 'center', true)
    text(ctx, 'cell network down', tw.x + 32, tw.y, c.dim, 11, 'left')

    for (const [a, b] of links) line(ctx, N[a], N[b], c.dim, 1, [3, 5])

    // RREQ flood
    if (t >= 3 && t < 6.8) {
      for (const k of Object.keys(level) as K[]) {
        const s = 3 + (level[k] ?? 0) * 0.7
        const p = seg(t, s, s + 1)
        if (p > 0 && p < 1) ring(ctx, N[k], 8 + p * 36, c.accent, (1 - p) * 0.7)
      }
    }

    // RREP route
    if (t >= 5.5) {
      ctx.globalAlpha = failed ? Math.max(0.15, 1 - seg(t, 8, 10)) : 1
      path(ctx, [...P1].reverse().map((n) => N[n]), seg(t, 5.5, 6.8), failed ? c.red : c.accent, 2)
      ctx.globalAlpha = 1
    }

    // self-healing
    if (t >= 8.8 && t < 10.2) {
      const p = seg(t, 8.8, 9.8)
      if (p < 1) ring(ctx, N.r1, 8 + p * 50, c.accent, (1 - p) * 0.7)
    }
    if (t >= 9.4) path(ctx, P2.map((n) => N[n]), seg(t, 9.4, 10.2), c.accent, 2)

    // nodes
    const nodeLabel: Record<K, string> = {
      tower: '', sos: 'SOS node', r1: 'relay', r2: 'relay', r3: 'relay', r4: 'relay', base: 'base station',
    }
    for (const k of Object.keys(N) as K[]) {
      if (k === 'tower') continue
      const p = N[k]
      if (k === 'r3' && failed) {
        text(ctx, '✕', p.x, p.y, c.red, 16, 'center', true)
        text(ctx, 'relay failed', p.x, p.y + 18, c.red, 10)
        continue
      }
      const isSos = k === 'sos' && t >= 1.5
      const color = isSos ? c.red : k === 'base' ? c.accent : c.fg
      dot(ctx, p, isSos ? 5 + Math.sin(t * 8) * 1.5 : 5, color, isSos || k === 'base' ? 10 : 0)
      text(ctx, nodeLabel[k], p.x, p.y + 18, c.dim, 10)
    }
    if (t >= 1.5) {
      if (narrow) text(ctx, 'GPS 12.97°N 77.59°E', N.sos.x + 6, N.sos.y - 18, c.red, 10, 'right')
      else text(ctx, 'GPS 12.97°N 77.59°E', N.sos.x - 6, N.sos.y - 18, c.red, 10, 'left')
    }

    // encrypted packet
    const pk =
      hop(t, 6.8, 7.7, N.sos, N.r1) ??
      (t > 7.7 && t < 10.2 ? N.r1 : null) ??
      hop(t, 10.2, 11.1, N.r1, N.r2) ??
      hop(t, 11.1, 12.0, N.r2, N.r4) ??
      hop(t, 12.0, 12.9, N.r4, N.base)
    if (pk) {
      dot(ctx, pk, 4, c.accent, 12)
      text(ctx, '🔒 AES-128-GCM', pk.x, pk.y - 14, c.fg, 10)
    }
    if (t >= 8 && t < 8.8) text(ctx, 'no ACK · retry', N.r1.x, N.r1.y - 32, c.red, 10)

    // ACKs
    const acks: [number, K, K][] = [[7.7, 'sos', 'r1'], [11.1, 'r1', 'r2'], [12.0, 'r2', 'r4'], [12.9, 'r4', 'base']]
    for (const [e, a, b] of acks) {
      const q = hop(t, e, e + 0.4, N[b], N[a])
      if (q) {
        dot(ctx, q, 2.5, c.fg)
        text(ctx, 'ACK', q.x, q.y + 10, c.dim, 9)
      }
    }

    // base station OLED
    if (t >= 12.9) {
      ctx.globalAlpha = seg(t, 12.9, 13.4)
      const bx = narrow ? clamp(N.base.x - 87, 4, w - 179) : N.base.x - 190
      const by = N.base.y - 95
      box(ctx, bx, by, 175, 62, c.accent)
      text(ctx, 'SOS RECEIVED', bx + 10, by + 14, c.accent, 11, 'left', true)
      text(ctx, '12.97°N 77.59°E', bx + 10, by + 31, c.fg, 10, 'left')
      text(ctx, '4 hops · AES-GCM ✓', bx + 10, by + 47, c.fg, 10, 'left')
      ctx.globalAlpha = 1
      ring(ctx, N.base, 10 + ((t * 30) % 30), c.accent, 0.5)
    }

    if (t < 1.5) return 'disaster: the cellular network is down'
    if (t < 3) return 'SOS pressed — live GPS location attached'
    if (t < 5.5) return 'RREQ floods the mesh to discover a route'
    if (t < 6.8) return 'RREP returns along the best path'
    if (t < 8) return 'alert travels encrypted (AES-128-GCM), one ACK per hop'
    if (t < 8.8) return 'a relay is lost — no ACK, retrying'
    if (t < 10.2) return 'self-healing: a new route is found around the failure'
    if (t < 12.9) return 'the alert keeps hopping towards the base station'
    return 'base station receives the SOS — 4 hops, no cell network needed'
  },
}

// ── IoT Fort ──
const iot: Scene = {
  length: 15,
  draw(ctx, w, h, t, c) {
    const narrow = w < NARROW
    const S = (x: number, y: number): P =>
      narrow ? { x: 50 + y * (w - 100), y: 50 + x * (h - 110) } : { x: 60 + x * (w - 120), y: 40 + y * (h - 90) }
    const dev = { pir: S(0, 0.12), cam: S(0, 0.5), unk: S(0, 0.88) }
    type D = keyof typeof dev
    const devLabel: Record<D, string> = narrow
      ? { pir: 'pir-01', cam: 'cam-02', unk: 'unknown' }
      : { pir: 'sensor · pir-01', cam: 'camera · cam-02', unk: 'unknown device' }
    const gw = S(0.5, 0.5)
    const GW = 210
    const GH = 120
    const gx = gw.x - GW / 2
    const gy = gw.y - GH / 2
    const gin = narrow ? { x: gw.x, y: gy } : { x: gx, y: gw.y }
    const gout = narrow ? { x: gw.x, y: gy + GH } : { x: gx + GW, y: gw.y }
    const app = S(1, 0.5)

    const rounds = [
      { from: 'pir' as D, id: 'pir-01', time: '09:41', idOk: true, timeOk: true, intro: 'a sensor asks to switch on an appliance' },
      { from: 'unk' as D, id: '???', time: '10:15', idOk: false, timeOk: true, intro: 'an unknown device tries to get in' },
      { from: 'cam' as D, id: 'cam-02', time: '22:10', idOk: true, timeOk: false, intro: 'a known camera sends a request at night' },
    ]
    const R = Math.min(2, Math.floor(t / 5))
    const lt = t - R * 5
    const r = rounds[R]
    const allow = r.idOk && r.timeOk

    // devices
    if (narrow) text(ctx, 'peripheral devices', w / 2, 12, c.dim, 10)
    else text(ctx, 'peripheral devices', dev.pir.x - 6, dev.pir.y - 24, c.dim, 10, 'left')
    for (const k of Object.keys(dev) as D[]) {
      line(ctx, dev[k], gin, c.dim, 1, [3, 5])
      dot(ctx, dev[k], 5, k === 'unk' ? c.red : c.fg)
      if (narrow) text(ctx, devLabel[k], dev[k].x, dev[k].y - 16, c.dim, 10)
      else text(ctx, devLabel[k], dev[k].x - 6, dev[k].y + 16, c.dim, 10, 'left')
    }
    line(ctx, gout, app, c.dim, 1, [3, 5])

    const src = dev[r.from]
    if (lt < 1.2) {
      const p = (lt % 0.6) / 0.6
      ring(ctx, src, 6 + p * 20, c.accent, 1 - p)
    }

    const pk = hop(t, R * 5 + 1, R * 5 + 2.2, src, gin)
    if (pk) {
      dot(ctx, pk, 4, c.accent, 10)
      text(ctx, `id:${r.id} · ${r.time}`, pk.x, pk.y - 14, c.fg, 10)
    }

    // gateway
    box(ctx, gx, gy, GW, GH, lt >= 3.3 ? (allow ? c.accent : c.red) : c.dim)
    text(ctx, 'IoT Fort · gateway', gx + 10, gy + 16, c.accent, 11, 'left', true)
    text(ctx, 'never trust, always verify', gx + 10, gy + 34, c.dim, 9, 'left')
    if (lt >= 2.4) {
      text(ctx, `${r.idOk ? '✓' : '✗'} device id ${r.idOk ? 'known' : 'unknown'}`, gx + 10, gy + 56, r.idOk ? c.accent : c.red, 10, 'left')
    }
    if (lt >= 2.9) {
      text(ctx, `${r.timeOk ? '✓' : '✗'} ${r.time} in 06:00–14:59`, gx + 10, gy + 74, r.timeOk ? c.accent : c.red, 10, 'left')
    }
    if (lt >= 3.3) text(ctx, allow ? 'ALLOW' : 'DENY', gx + 10, gy + 98, allow ? c.accent : c.red, 13, 'left', true)

    // deny shield (left side on wide, top side on narrow)
    if (!allow && lt >= 3.3) {
      ctx.strokeStyle = c.red
      ctx.lineWidth = 2
      ctx.globalAlpha = 1 - seg(lt, 3.3, 5)
      ctx.beginPath()
      if (narrow) ctx.arc(gin.x, gin.y, 18, Math.PI * 1.1, Math.PI * 1.9)
      else ctx.arc(gin.x, gin.y, 18, Math.PI * 0.6, Math.PI * 1.4)
      ctx.stroke()
      ctx.globalAlpha = 1
    }

    const fw = allow ? hop(t, R * 5 + 3.5, R * 5 + 4.3, gout, app) : null
    if (fw) dot(ctx, fw, 4, c.accent, 10)
    const lit = allow && lt >= 4.3
    if (lit) {
      dot(ctx, app, 12, c.accent, 25)
    } else {
      ctx.strokeStyle = c.fg
      ctx.lineWidth = 1.2
      ctx.beginPath()
      ctx.arc(app.x, app.y, 12, 0, Math.PI * 2)
      ctx.stroke()
    }
    text(ctx, 'appliance', app.x, app.y + 24, c.dim, 10)
    text(ctx, lit ? 'ON' : 'OFF', app.x, app.y - 24, lit ? c.accent : c.dim, 10, 'center', true)

    if (lt < 1.2) return r.intro
    if (lt < 2.4) return 'every request goes through the IoT Fort gateway — nothing is trusted by default'
    if (lt < 3.3) return 'policy check: device identity + allowed time window'
    if (allow) return 'ALLOW → appliance switched on'
    return `DENY → ${r.idOk ? 'outside the allowed time' : 'unknown device'}, blocked at the gateway`
  },
}

// ── Evasight ──
const evasight: Scene = {
  length: 17,
  draw(ctx, w, h, t, c) {
    const narrow = w < NARROW
    const n = 10
    const base = [0.5, 0.8, 0.3, 0.6, 0.9, 0.4, 0.7, 0.35, 0.55, 0.65]
    const bx = narrow ? 20 : 40
    const by = narrow ? 40 : 60
    const bw = narrow ? w - 40 : w * 0.36 // full width on phones
    const bh = narrow ? 110 : h - 130
    const pad = ease(seg(t, 3, 6.5))
    const barW = bw / 22
    const gap = barW * 0.6 + pad * barW * 0.7

    // ── packet bars ──
    const barTitle = t < 3 ? 'attack flow · packet sizes' : 'attack engine: +padding +delay (ε)'
    text(ctx, barTitle, bx, by - 24, t < 3 ? c.dim : c.accent, 10, 'left')
    ctx.globalAlpha = seg(t, 0, 1)
    for (let i = 0; i < n; i++) {
      const x = bx + i * (barW + gap)
      const h0 = base[i] * bh * 0.75
      const extra = pad * base[i] * bh * 0.25 * (i % 3 === 0 ? 1 : 0.5)
      ctx.fillStyle = c.fg
      ctx.fillRect(x, by + bh - h0, barW, h0)
      if (extra > 0) {
        ctx.fillStyle = c.accent
        ctx.fillRect(x, by + bh - h0 - extra, barW, extra)
      }
    }
    ctx.globalAlpha = 1
    line(ctx, { x: bx, y: by + bh }, { x: bx + bw, y: by + bh }, c.dim)
    text(ctx, 'time →', bx + bw, by + bh + 14, c.dim, 9, 'right')

    // ── IDS score (example flow) ──
    const s = t < 1 ? 0 : t < 2.5 ? 0.97 * ease(seg(t, 1, 2.5)) : t < 7 ? 0.97 : 0.97 - 0.56 * ease(seg(t, 7, 8.5))
    const verdict = s >= 0.5 ? 'MALICIOUS' : 'looks benign'
    const vColor = s >= 0.5 ? c.red : c.accent

    let tx: number
    let ty: number

    if (narrow) {
      // horizontal meter under the bars
      const my = by + bh + 50
      const mx = bx
      const mwid = bw
      const mh = 12
      text(ctx, 'IDS · XGBoost score', mx, my - 14, c.dim, 10, 'left')
      box(ctx, mx, my, mwid, mh, c.dim)
      ctx.fillStyle = vColor === c.red ? c.red : c.accent
      ctx.fillRect(mx + 2, my + 2, Math.max(0, s * mwid - 3), mh - 3)
      const thX = mx + mwid * 0.5
      line(ctx, { x: thX, y: my - 6 }, { x: thX, y: my + mh + 6 }, c.fg, 1, [2, 3])
      text(ctx, '0.5', thX, my - 14, c.dim, 9)
      if (s > 0) text(ctx, s.toFixed(2), mx + mwid, my - 14, c.fg, 10, 'right')
      if (t >= 1) text(ctx, verdict, mx, my + mh + 16, vColor, 10, 'left', true)
      if (t >= 7) text(ctx, 'example flow', mx + mwid, my + mh + 16, c.dim, 9, 'right')
      tx = bx
      ty = my + 62
    } else {
      // vertical meter beside the bars
      const mx = w * 0.47
      const mw = 14
      text(ctx, 'IDS · XGBoost', mx + mw / 2, by - 24, c.dim, 10)
      box(ctx, mx, by, mw, bh, c.dim)
      const fillH = s * bh
      ctx.fillStyle = vColor === c.red ? c.red : c.accent
      ctx.fillRect(mx + 2, by + bh - fillH, mw - 3, fillH)
      const thY = by + bh * 0.5
      line(ctx, { x: mx - 6, y: thY }, { x: mx + mw + 6, y: thY }, c.fg, 1, [2, 3])
      text(ctx, '0.5', mx - 10, thY, c.dim, 9, 'right')
      if (s > 0) text(ctx, s.toFixed(2), mx + mw + 6, by + bh - fillH, c.fg, 10, 'left')
      if (t >= 1) text(ctx, verdict, mx + mw / 2, by + bh + 16, vColor, 10, 'center', true)
      if (t >= 7) text(ctx, 'example flow', mx + mw / 2, by + bh + 30, c.dim, 9)
      tx = w * 0.6
      ty = by - 24
    }

    // ── real results ──
    if (t >= 8.5) {
      text(ctx, 'real results · evasion at ε = 1.0', tx, ty, c.accent, 10, 'left')
      const rows: [string, string][] = [['CIC-IDS2017', '0.15%'], ['UNSW-NB15', '5.46%'], ['CSE-CIC-IDS2018', '0.04%']]
      rows.forEach(([d, v], i) => {
        ctx.globalAlpha = seg(t, 8.7 + i * 0.4, 9.1 + i * 0.4)
        text(ctx, d, tx, ty + 20 + i * 17, c.fg, 10, 'left')
        text(ctx, v, tx + 190, ty + 20 + i * 17, c.fg, 10, 'right')
        ctx.globalAlpha = 1
      })
    }

    // ── SHAP shift (illustrative) ──
    if (t >= 10.5) {
      const sy = ty + (narrow ? 88 : 95)
      text(ctx, 'SHAP · before → after (illustrative)', tx, sy, c.dim, 10, 'left')
      const feats: [string, number, number][] = [
        ['pkt len mean', 0.9, 0.45],
        ['flow IAT mean', 0.55, 0.85],
        ['fwd bytes', 0.5, 0.3],
        ['duration', 0.3, 0.6],
      ]
      const k = ease(seg(t, 11.2, 13))
      const maxW = Math.max(60, w - tx - 130)
      feats.forEach(([name, b, a], i) => {
        const y = sy + 20 + i * 18
        text(ctx, name, tx, y, c.fg, 10, 'left')
        ctx.fillStyle = c.dim
        ctx.fillRect(tx + 110, y - 4, b * maxW, 3)
        ctx.fillStyle = c.accent
        ctx.fillRect(tx + 110, y + 1, (b + (a - b) * k) * maxW, 5)
      })
      if (t >= 13.5) text(ctx, 'explanation stable?  → research in progress', tx, sy + 20 + 4 * 18 + 8, c.accent, 10, 'left')
    }

    if (t < 3) return 'the detector sees an attack flow and flags it'
    if (t < 6.5) return 'the attack engine pads packets and adds delay — features are recomputed, the attack still works'
    if (t < 8.5) return 'this example flow drops below 0.5 and slips through'
    if (t < 10.5) return 'but on real test data, evasion stays low'
    if (t < 13.5) return 'next question: do SHAP / LIME explanations stay stable under attack?'
    return 'that stability study is in progress — preprint in preparation'
  },
}

export const scenes: Record<string, Scene> = {
  'revive-link': revive,
  'iot-fort': iot,
  evasight,
}