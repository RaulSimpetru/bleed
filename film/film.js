// The film about bleed. draw(t) paints the moment t (seconds) and nothing is kept between frames, so they can be made in any order.
export const W = 1920, H = 1080, LENGTH = 50
const HOT = '#ffb8a0', RED = '#ff3a29', MID = '#b8221c', DIM = '#5e100e', FAINT = '#2c0607', NOTE = '#dc4030'
const CUTS = [8, 18, 24.4, 27.2, 32.6, 37.4, 44.2]
export const SAID = { bleak: 1.5, bleed: 4.5, find: 9.3, connect: 12, read: 14.1, systems: 18.5, names: 21, rust: 24.8, cpu: 27.7, delay: 33, table: 37.8, end: 45 }

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, x) => a + (b - a) * x
const part = (t, from, long) => clamp((t - from) / long)
const out = x => x >= 1 ? 1 : 1 - 2 ** (-10 * x), inOut = x => x < .5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2
const spring = x => x <= 0 ? 0 : 1 - Math.exp(-7 * x) * Math.cos(11 * x)
const chance = n => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x) }
const beat = t => { const x = ((t % 1.2) + 1.2) % 1.2; return Math.exp(-x * 9) + .6 * (x > .28 ? Math.exp(-(x - .28) * 9) : 0) }

let c // the layer that is painted on
const serif = size => { c.font = `600 ${size}px Title`; c.fontStretch = 'extra-condensed'; c.letterSpacing = '0px' }
const mono = (size, space = 0) => { c.font = `500 ${size}px Mono`; c.fontStretch = 'normal'; c.letterSpacing = space + 'px' }
const wide = s => c.measureText(s).width

/** A line in capitals whose letters rise one after another from behind an edge. */
function rise(t, s, x, y, size, at, { color = RED, late = .035, leave = 1e9 } = {}) {
  if (t < at) return
  serif(size); c.fillStyle = color
  for (let i = 0; i < s.length; i++) {
    const up = out(part(t, at + i * late, .7)), gone = inOut(part(t, leave + i * .015, .3))
    if (up <= 0) continue
    c.save(); c.beginPath(); c.rect(-W, y - size * 1.0, W * 3, size * 1.28); c.clip()
    c.globalAlpha *= clamp(up * 3); c.fillText(s[i], x + wide(s.slice(0, i + 1)) - wide(s[i]), y + size * 1.25 * (1 - up) - size * 1.3 * gone)
    c.restore()
  }
}
function label(t, s, x, y, at, { size = 26, color = RED, align = 'left' } = {}) {
  if (t < at) return
  mono(size, 1.5); c.fillStyle = color; c.textAlign = align
  c.save(); c.globalAlpha *= out(part(t, at, .5)); c.fillText(s, x, y); c.restore(); c.textAlign = 'left'
}
const dot = (x, y, r, color = RED) => { c.fillStyle = color; c.beginPath(); c.arc(x, y, Math.max(0, r), 0, 7); c.fill() }
const ring = (x, y, r, color = RED, w = 3) => { c.strokeStyle = color; c.lineWidth = w; c.beginPath(); c.arc(x, y, Math.max(0, r), 0, 7); c.stroke() }
const line = (points, color = RED, w = 3) => { c.strokeStyle = color; c.lineWidth = w; c.lineJoin = c.lineCap = 'round'; c.beginPath(); points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke() }
const faded = (a, f) => { if (a <= 0) return; c.save(); c.globalAlpha *= clamp(a); f(); c.restore() }

/** Radio waves that leave a device. */
function waves(t, x, y, reach, color = RED, every = 1.2) {
  for (let i = 0; i < 3; i++) { const a = ((t / every + i / 3) % 1 + 1) % 1; faded((1 - a) ** 1.6 * .8, () => ring(x, y, 24 + reach * a, color, 3.5 - 2 * a)) }
}
/** Blood that runs down from a letter. */
function drip(t, x, y, at, far, w) {
  const a = part(t, at, 2.6); if (a <= 0) return
  const end = y + far * (1 - (1 - a) ** 2.2), r = w * (.62 + .3 * a)
  c.fillStyle = RED; c.beginPath(); c.moveTo(x - w * 1.5, y); c.quadraticCurveTo(x - w * .5, y + 6, x - w * .42, y + Math.min(40, end - y)); c.lineTo(x - w * .34, Math.max(y, end - r * 3)); c.quadraticCurveTo(x - w * .4, end - r, x - r, end); c.lineTo(x + r, end); c.quadraticCurveTo(x + w * .4, end - r, x + w * .34, Math.max(y, end - r * 3)); c.lineTo(x + w * .42, y + Math.min(40, end - y)); c.quadraticCurveTo(x + w * .5, y + 6, x + w * 1.5, y); c.fill()
  dot(x, end, r)
}

const SIZE = 430
function places(word) { serif(SIZE); const x = (W - wide(word)) / 2; return [...word].map((_, i) => x + wide(word.slice(0, i + 1)) - wide(word[i])) }

function opening(t) {
  const bleak = places('BLEAK'), bleed = places('BLEED'), y = 660
  // One heart beats, and it is a radio.
  const go = inOut(part(t, 1.05, .35))
  if (t < 1.4) { faded(part(t, .1, .3), () => { faded(1 - go, () => waves(t + .1, W / 2, 540, 420)); dot(W / 2, 540, (22 + 16 * beat(t)) * (1 - go) + go * 6, HOT) }) }
  const slide = inOut(part(t, 4.45, .55))
  ;[...'BLEAK'].forEach((s, i) => {
    const at = 1.2 + i * .05, up = spring((t - at) * .9)
    if (t < at) return
    serif(SIZE); c.fillStyle = RED
    if (i < 3) return void c.fillText(s, mix(bleak[i], bleed[i], slide), y + (1 - up) * 160)
    // A and K lose their hold, tip over and fall.
    const f = Math.max(0, t - 4.15 - (i - 3) * .13), w = wide(s), tip = Math.min(f / .22, 1) * .06 + f * f * (i == 3 ? .9 : 1.5)
    if (f > 1.2) return
    c.save(); c.translate(bleak[i] + (i == 3 ? 0 : w), y + 2100 * f * f + (1 - up) * 160); c.rotate(tip * (i == 3 ? -1 : 1)); c.fillText(s, i == 3 ? 0 : -w, 0); c.restore()
  })
  // E and D run down in their place.
  ;[3, 4].forEach(i => {
    const at = 4.75 + (i - 3) * .16; if (t < at) return
    const s = 'BLEED'[i], w = wide(s) , a = spring((t - at) * 1.0), top = mix(-120, y, a)
    serif(SIZE); c.fillStyle = RED
    const x = bleed[i] + c.measureText(s).width / 2, thin = 1 - part(t, at + .25, .5)
    if (thin > 0) { c.fillRect(x - 9 * thin, -10, 18 * thin, Math.max(0, top - SIZE * .6)) }
    c.fillText(s, bleed[i], top)
  })
  if (t > 5.6) { const at = i => bleed[i]; serif(SIZE); drip(t, at(0) + 62, y - 6, 5.7, 150, 16); drip(t, at(2) + 120, y - 6, 6.1, 90, 13); drip(t, at(4) + 70, y - 6, 5.9, 210, 18) }
  const swap = part(t, 4.2, .25), new_ = 5.5
  faded(1 - swap, () => label(t, 'BLUETOOTH FOR PYTHON', W / 2, 270, 1.9, { size: 34, align: 'center' }))
  label(t, 'BLUETOOTH FOR BLOOD', W / 2, 270, new_, { size: 34, align: 'center' })
}

const CODE = [
  [8.35, 'let b = bleed.Ble.open(.None, 10 * SECOND)?'], null,
  [9.1, 'let .Some(ad) = b.find(10 * SECOND, ["1809"],'], [9.5, '    |ad| ad.name == "Thermometer")? else { return }'], null,
  [11.8, 'b.connect(ad.device, 20 * SECOND)?'], null,
  [13.7, 'let c = b.characteristic(ad.device, "2A1C")?'], [14.1, 'b.subscribe(c, 5 * SECOND)?'], [14.5, 'while b.next(.None)? is .Some(event) { … }'],
]
const LIT = [[2, 'find', 9.3, 11.8], [5, 'connect', 12, 13.9], [9, 'next', 14.7, 99]]
function code(t) {
  const x0 = 110, y0 = 300, size = 36, step = 58
  mono(size); const w = wide('m')
  CODE.forEach((l, n) => {
    if (!l || t < l[0]) return
    const count = Math.floor((t - l[0]) * 95), y = y0 + n * step, s = l[1].slice(0, count)
    const lit = LIT.find(k => k[0] == n && t > k[2])
    c.fillStyle = RED; mono(size)
    const now = t > LIT[0][2] && !(lit && t < lit[3]) && t - l[0] > 1
    faded(now ? .62 : 1, () => {
      if (!lit) return void c.fillText(s, x0, y)
      const i = l[1].indexOf('.' + lit[1] + '(') + 1, a = out(part(t, lit[2], .3)), on = 1 - .75 * part(t, lit[3], .3)
      c.fillText(s.slice(0, i), x0, y); c.fillText(s.slice(i + lit[1].length), x0 + (i + lit[1].length) * w, y)
      faded(on, () => c.fillRect(x0 + i * w - 5, y - 33, (lit[1].length * w + 10) * a, 44)); c.fillStyle = on > .6 ? '#160102' : HOT; c.fillText(s.slice(i, i + lit[1].length), x0 + i * w, y)
    })
    if (count < l[1].length) { c.fillStyle = HOT; c.fillRect(x0 + s.length * w + 3, y - 28, 15, 36) }
  })
  // The room: seven devices, one is wanted.
  const me = [1470, 850], it = [1560, 330], found = inOut(part(t, 10, .5)), link = inOut(part(t, 12.35, .5))
  const others = [[1370, 220], [1790, 500], [1390, 480], [1810, 230], [1330, 690], [1790, 720]]
  others.forEach(([x, y], i) => faded(out(part(t, 8.5 + i * .07, .5)) * mix(.85, .4, found), () => { waves(t * .8 + i * .37, x, y, 60, MID); dot(x, y, 11, MID) }))
  // The scan sweeps out from the program.
  const scan = part(t, 9.35, .95); if (scan > 0 && scan < 1) faded((1 - scan) * .9, () => ring(...me, 60 + 760 * out(scan) , HOT, 5))
  faded(out(part(t, 8.6, .5)), () => { waves(t * .8, ...it, mix(60, 110, found) * (1 - link) + 1, RED); dot(...it, mix(11, 20, found) + 5 * beat(t) * found, found > .5 ? HOT : RED) })
  if (found > 0) faded(found, () => { const k = mix(110, 46, found); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) line([[it[0] + a * k, it[1] + b * (k - 18)], [it[0] + a * k, it[1] + b * k], [it[0] + a * (k - 18), it[1] + b * k]], RED, 4) })
  label(t, 'THERMOMETER', it[0], it[1] - 72, 10.2, { size: 29, align: 'center' })
  faded(out(part(t, 8.3, .5)), () => { c.strokeStyle = RED; c.lineWidth = 4; c.strokeRect(me[0] - 120, me[1] - 46, 240, 92) }); label(t, 'YOUR APP', me[0], me[1] + 9, 8.4, { size: 26, align: 'center' })
  const a = [it[0] - 4, it[1] + 54], b = [me[0] + 8, me[1] - 50], at = k => [mix(b[0], a[0], k), mix(b[1], a[1], k)]
  if (link > 0) line([b, at(link)], RED, 4)
  // The packets come down the link, one every 0.16 s.
  let came = 0
  for (let i = 0; i < 40; i++) { const k = (t - 14.85 - i * .16) / .62; if (k >= 1) came++; if (k > 0 && k < 1) { const [x, y] = at(1 - k); dot(x, y, 10, HOT) } }
  if (came) { const v = 36.4 + .1 * Math.min(4, Math.floor(came / 5)); faded(1, () => { serif(84); c.fillStyle = RED; c.fillText(v.toFixed(1) + ' °C', me[0] + 142, me[1] + 29) }) }
}

const SYSTEMS = [['MAC', 'Core Bluetooth', 21], ['WINDOWS', 'WinRT', 21.42], ['LINUX', 'BlueZ', 21.95], ['ANDROID', 'android.bluetooth', 22.35]]
function systems(t) {
  rise(t, 'ONE LIBRARY', 120, 190, 130, 18.35); rise(t, 'FOUR SYSTEMS', 1010, 190, 130, 19.3)
  const bx = 1240, by = 290, bw = 560, bh = 660, open = inOut(part(t, 18.5, .7))
  if (open > 0) { c.strokeStyle = RED; c.lineWidth = 5; const h = bh * open; c.strokeRect(bx, by + (bh - h) / 2, bw, h); faded(open * .5, () => { c.fillStyle = FAINT; c.fillRect(bx, by + (bh - h) / 2, bw, h) }) }
  const all = SYSTEMS.filter(s => t > s[2] + .3).length
  faded(open, () => { mono(116); c.textAlign = 'center'; c.fillStyle = all == 4 ? HOT : RED; c.fillText('bleed', bx + bw / 2 + 60, by + bh / 2 + 32); c.textAlign = 'left' })
  SYSTEMS.forEach(([name, api, at], i) => {
    const y = by + 90 + i * 160, show = out(part(t, 19.6 + i * .1, .5)), plug = spring((t - at) * 1.6), px = mix(1040, bx + 8, clamp(plug, 0, 1.05)), hot = t > at + .12
    faded(show, () => {
      c.strokeStyle = hot ? RED : MID; c.lineWidth = 4; c.strokeRect(120, y - 58, 720, 116)
      if (hot) { c.fillStyle = `rgba(255,58,41,${.10 + .5 * Math.exp(-(t - at) * 5)})`; c.fillRect(120, y - 58, 720, 116) }
      serif(76); c.fillStyle = hot ? RED : MID; c.fillText(name, 150, y + 27); mono(28); c.textAlign = 'right'; c.fillText(api, 812, y + 10); c.textAlign = 'left'
      line([[840, y], [px - 46, y]], hot ? RED : MID, 5)
      c.fillStyle = hot ? RED : MID; c.fillRect(px - 48, y - 20, 30, 40); c.fillRect(px - 18, y - 13, 24, 7); c.fillRect(px - 18, y + 6, 24, 7)
      c.strokeStyle = RED; c.lineWidth = 4; c.strokeRect(bx - 1, y - 26, 26, 52)
    })
    // What a system reports runs on to the library.
    if (hot) { const to = [bx + bw / 2 - 110, by + bh / 2], mid = bx + 90 + (i % 3) * 16; const p = [[bx + 25, y], [mid, y], [mid, to[1] + (i - 1.5) * 26], [to[0], to[1] + (i - 1.5) * 26]]; const d = inOut(part(t, at + .15, .45)); trail(p, d, MID, 4); for (let k = 0; k < 9; k++) { const q = ((t - at - .5) / .9 - k * .33); if (q > 0 && q < 1) dot(...along(p, q), 7, HOT) } }
  })
}
function along(p, k) { const l = p.slice(1).map((q, i) => Math.hypot(q[0] - p[i][0], q[1] - p[i][1])); let d = k * l.reduce((a, b) => a + b); for (let i = 0; i < l.length; i++) { if (d <= l[i]) return [mix(p[i][0], p[i + 1][0], d / (l[i] || 1)), mix(p[i][1], p[i + 1][1], d / (l[i] || 1))]; d -= l[i] } return p.at(-1) }
function trail(p, k, color, w) { if (k <= 0) return; const q = [p[0]]; const n = 60; for (let i = 1; i <= n * k; i++) q.push(along(p, i / n)); q.push(along(p, k)); line(q, color, w) }

function rust(t) {
  const x = 960, a = 24.6
  serif(300); const w = wide('BLEED'); rise(t, 'BLEED', x - w / 2, 500, 300, a, { late: .04 })
  serif(170); const v = wide('BTLEPLUG'); rise(t, 'BTLEPLUG', x - v / 2, 800, 170, a + .75, { color: MID, late: .03 })
  const k = inOut(part(t, a + .5, .5)); line([[x - 420 * k, 585], [x + 420 * k, 585]], RED, 4)
  label(t, 'THE RUST LIBRARY', x, 870, a + 1.15, { size: 28, color: NOTE, align: 'center' })
}

/** A bar that fills at the pace of its number. `full` is what the whole width means. */
function bar(t, name, value, unit, x, y, w, full, at, long, color) {
  const now = value * clamp((t - at) / (long * value / full)), px = w * now / full
  label(t, name, x, y - 22, at - .3, { size: 30, color })
  mono(30, 1.5); c.fillStyle = color; if (t > at) { c.textAlign = 'right'; c.fillText(`${Math.round(now)} ${unit}`, x + w, y - 22); c.textAlign = 'left' }
  faded(part(t, at - .3, .3), () => { for (let i = 0; i <= 50; i++) { c.fillStyle = DIM; c.fillRect(x + i * w / 50 - 1, y + 84, 2, i % 10 ? 9 : 20) } })
  c.fillStyle = color; c.fillRect(x, y, px, 72)
  if (now < value && px > 0) { c.fillStyle = HOT; c.fillRect(x + px - 6, y - 5, 8, 82) }
}
function cpu(t) {
  const a = 27.6
  rise(t, 'CPU TIME', 110, 330, 110, a - .2); rise(t, '47%', 100, 660, 380, 29.3, { late: .07 }); rise(t, 'OF BTLEPLUG', 110, 830, 130, 29.75)
  bar(t, 'BLEED', 429, 'ms', 960, 400, 840, 912, a + .4, 1.9, RED); bar(t, 'BTLEPLUG', 912, 'ms', 960, 640, 840, 912, a + .4, 1.9, MID)
  label(t, '40,000 PACKETS ON A MAC, SIMULATED DEVICE', 960, 850, a + .9, { size: 29, color: NOTE })
}
function delay(t) {
  const a = 33.5, long = 2.1, x = 960, w = 840, full = 60
  rise(t, 'DELAY', 110, 330, 110, 32.75); rise(t, '25 µs', 100, 660, 340, 34.4, { late: .06 }); rise(t, 'EACH PACKET', 110, 880, 130, 34.9)
  line([[x, 330], [x, 330 + 480 * inOut(part(t, 32.85, .5))]], RED, 5)
  ;[['BLEED', 25, 450, RED], ['BTLEPLUG', 53, 690, MID]].forEach(([name, v, y, color]) => {
    label(t, name, x + 24, y - 50, a - .5, { size: 30, color })
    faded(part(t, a - .4, .4), () => { line([[x, y], [x + w, y]], DIM, 2); for (let i = 0; i <= 60; i++) { c.fillStyle = DIM; c.fillRect(x + i * w / 60 - 1, y + 34, 2, i % 10 ? 9 : 20) } })
    const k = clamp((t - a) / (long * v / full)), e = x + w * v / full * k
    if (k > 0) { line([[x, y], [e, y]], color, 8); dot(e, y, k < 1 ? 15 : 15 + 16 * Math.exp(-(t - a - long * v / full) * 6), k < 1 ? HOT : color) }
    if (k >= 1) { mono(34, 1); c.fillStyle = color; c.fillText(v + ' µs', e + 30 > x + w - 90 ? e - 40 : e + 30, y - 28) }
  })
  label(t, 'ON A MAC, SIMULATED DEVICE', 960, 850, a + .5, { size: 29, color: NOTE })
}
// The same load in every row: 555 packets, one every 9 ms. Against btleplug's better figure.
const TABLE = [['MAC', 56 / 74, 38.9], ['LINUX', 201 / 371, 39.4], ['ANDROID', 71 / 90, 39.9], ['WINDOWS', 0, 41.8]]
function table(t) {
  rise(t, 'FEWER PACKETS', 110, 220, 130, 37.55); label(t, 'CPU TIME, BTLEPLUG = 100%', 1810, 214, 37.9, { size: 30, color: NOTE, align: 'right' })
  TABLE.forEach(([name, v, at], i) => {
    const y = 370 + i * 160, x = 640, w = 860, k = out(part(t, at + .15, 1))
    rise(t, name, 110, y + 34, 110, at)
    if (v) { faded(part(t, at, .3), () => { c.strokeStyle = MID; c.lineWidth = 3; c.strokeRect(x, y - 38, w, 72) }); c.fillStyle = RED; c.fillRect(x, y - 38, w * v * k, 72); if (t > at + .2) { serif(110); c.fillText(Math.round(100 * v * k) + '%', x + w + 50, y + 34) } }
    else rise(t, 'ABOUT EQUAL', x, y + 34, 110, at + .35)
  })
  label(t, '555 PACKETS IN 5 SECONDS.  MAC, LINUX, ANDROID: SIMULATED.  WINDOWS: REAL RADIO.', 110, 1000, 39.4, { size: 29, color: NOTE })
}
function ending(t) {
  const y = 650, x = places('BLEED')
  ;[...'BLEED'].forEach((s, i) => { const at = 44.55 + i * .07; if (t < at) return; serif(SIZE); c.fillStyle = RED; c.fillText(s, x[i], mix(-120, y, spring((t - at) * 1.0))) })
  drip(t, x[0] + 62, y - 6, 45.5, 130, 16); drip(t, x[1] + 70, y - 6, 46.2, 70, 11); drip(t, x[2] + 120, y - 6, 45.8, 180, 14); drip(t, x[4] + 70, y - 6, 45.6, 240, 18)
  label(t, 'BLUETOOTH FOR BLOOD', W / 2, 260, 45.7, { size: 34, align: 'center' })
}

const SCENES = [opening, code, systems, rust, cpu, delay, table, ending]
const GLOW = [[960, 560], [1480, 560], [1500, 620], [960, 520], [500, 560], [500, 560], [1000, 560], [960, 560]]
const CUT = .5
/** The scenes at t. At a cut a packet flies across and lays the next scene behind it. */
function scenes(t, frame) {
  const n = CUTS.filter(x => t >= x).length, near = CUTS.findIndex(x => Math.abs(t - x) < CUT / 2)
  if (near < 0) return SCENES[n](t)
  const k = inOut(part(frame, CUTS[near] - CUT / 2, CUT)) , x = mix(-120, W + 260, k)
  for (const [i, from, to] of [[near + 1, -10, x], [near, x, W + 10]]) if (to > from) { c.save(); c.beginPath(); c.rect(from, -10, to - from, H + 20); c.clip(); SCENES[i](t); c.restore() }
  const g = c.createLinearGradient(x - 700, 0, x, 0); g.addColorStop(0, 'rgba(255,58,41,0)'); g.addColorStop(1, HOT); c.fillStyle = g; c.fillRect(x - 700, 536, 700, 8)
  c.fillStyle = 'rgba(255,58,41,.8)'; c.fillRect(x - 2, 0, 4, H); dot(x, 540, 17, HOT)
}

const layer = (w, h) => new OffscreenCanvas(w, h).getContext('2d')
const ink = layer(W, H), one = layer(W, H), small = layer(W / 4, H / 4), soft = layer(W / 4, H / 4), grain = layer(W, H)
{ const d = grain.createImageData(W, H); let s = 7; for (let i = 0; i < d.data.length; i += 4) { s = (s * 1103515245 + 12345) & 0x7fffffff; d.data[i + 3] = (s >> 16) % 34 } grain.putImageData(d, 0, 0) }
const SHUTTER = 4
export function draw(to, t) {
  ink.globalCompositeOperation = 'source-over'; ink.fillStyle = '#000'; ink.fillRect(0, 0, W, H); ink.globalCompositeOperation = 'lighter'
  for (let i = 0; i < SHUTTER; i++) { // half a frame of open shutter
    c = one; one.reset(); one.fillStyle = '#000'; one.fillRect(0, 0, W, H); scenes(t + i / SHUTTER / 120, t)
    ink.globalAlpha = 1 / SHUTTER; ink.drawImage(one.canvas, 0, 0)
  }
  ink.globalAlpha = 1
  to.globalCompositeOperation = 'source-over'; to.fillStyle = '#000'; to.fillRect(0, 0, W, H)
  const n = CUTS.filter(x => t >= x).length, m = Math.max(0, n - 1), k = n ? inOut(part(t, CUTS[n - 1], .6)) : 1, [gx, gy] = [0, 1].map(i => mix(GLOW[m][i], GLOW[n][i], k))
  const g = to.createRadialGradient(gx, gy, 0, gx, gy, 1000); const b = .13 + .035 * beat(t); g.addColorStop(0, `rgba(190,10,14,${b})`); g.addColorStop(.5, `rgba(120,4,8,${b * .45})`); g.addColorStop(1, 'rgba(0,0,0,0)'); to.fillStyle = g; to.fillRect(0, 0, W, H)
  to.globalCompositeOperation = 'lighter'
  small.globalCompositeOperation = 'copy'; small.imageSmoothingQuality = 'high'; small.drawImage(ink.canvas, 0, 0, W / 4, H / 4)
  for (const [r, a] of [[2, .5], [8, .5], [28, .45]]) { soft.globalCompositeOperation = 'copy'; soft.filter = `blur(${r}px)`; soft.drawImage(small.canvas, 0, 0); soft.filter = 'none'; to.globalAlpha = a; to.imageSmoothingQuality = 'high'; to.drawImage(soft.canvas, 0, 0, W, H) }
  to.globalAlpha = 1; to.globalCompositeOperation = 'lighten'; to.drawImage(ink.canvas, 0, 0); to.globalCompositeOperation = 'source-over' // the glow lies behind: the red stays red
  const i = Math.round(t * 60); to.drawImage(grain.canvas, -(i * 137 % 200), -(i * 89 % 120), W + 200, H + 120)
  const dark = Math.max(1 - part(t, 0, .25), part(t, LENGTH - 1, .8)); if (dark > 0) { to.fillStyle = `rgba(0,0,0,${dark})`; to.fillRect(0, 0, W, H) }
}
export async function fonts() {
  for (const [name, url, more] of [['Title', 'fonts/notoserif.ttf', { weight: '100 900', stretch: '62.5% 100%' }], ['Mono', 'fonts/openmono-brand-500.woff2', { weight: '500' }]]) { const f = new FontFace(name, `url(${url})`, more); await f.load(); document.fonts.add(f) }
}
