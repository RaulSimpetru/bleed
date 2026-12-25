const $ = (q, on = document) => on.querySelector(q), $$ = (q, on = document) => [...on.querySelectorAll(q)]
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
const mix = (a, b, x) => a + (b - a) * x, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), any = (a, b) => mix(a, b, Math.random())

// ---- The room: a word that is a radio, devices, and veins between them.
const room = $('#room'), canvas = $('canvas', room), c = canvas.getContext('2d'), log = $('pre', room), word = $('h1'), letters = $$('h1 span')
const RED = '#ff3a29', FLESH = '#ffc3ae', LINKS = 18, S = ' * SECOND)?'
const KINDS = {
  thermometer: { letter: 1, at: [.47, .67], phone: [.24, .4], service: '1809', every: 1100, value: () => any(36.4, 36.8).toFixed(1) + ' °C', first: 'b.subscribe(temperature, 5' + S },
  heart: { letter: 2, at: [.6, .84], phone: [.74, .37], service: '180D', every: 780, value: () => Math.round(any(66, 74)) + ' bpm', first: 'b.subscribe(rate, 5' + S },
  lamp: { letter: 3, at: [.75, .65], phone: [.36, .6], service: '1815', every: 1500, out: true },
  headphones: { letter: 4, at: [.9, .82], phone: [.8, .57], service: '180F', every: 2600, value: () => '87 % battery', call: 'b.read(battery, 5' + S },
}
let W, H, top = 0, before = 1, feet = [], drips = [], drops = []
const say = (text, call) => { const d = document.createElement('div'); d.textContent = text; if (call) d.className = 'call'; log.append(d); while (log.childElementCount > 6) log.firstChild.remove() }
/** Where the blood leaves a letter: on its foot, in the letter's own place even while it still moves. Measured by `size`. */
const foot = i => feet[i]
const measure = i => { const s = letters[i]; return { wide: s.offsetWidth, x: word.offsetLeft + s.offsetLeft + s.offsetWidth * [.3, .3, .4, .4, .3][i], y: word.offsetTop + s.offsetTop + s.offsetHeight * .885 } }

const devices = $$('.device').map((el, n) => {
  const d = { el, n, ...KINDS[el.dataset.kind], name: $('strong', el).textContent, x: 0, y: 0, vx: 0, vy: 0, vein: null, grown: 0, packets: [], due: 0, held: false, on: false }
  let from, moved
  el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); from = [e.clientX - d.x, e.clientY - d.y, e.clientX, e.clientY]; moved = false; d.held = true })
  el.addEventListener('pointermove', e => { if (!d.held) return; if (Math.hypot(e.clientX - from[2], e.clientY - from[3]) > 5) moved = true; if (moved) { d.x = e.clientX - from[0]; d.y = e.clientY - from[1] } })
  for (const end of ['pointerup', 'pointercancel']) el.addEventListener(end, () => (d.held = false))
  el.addEventListener('click', e => { if (moved && e.detail) return void (moved = false); d.vein ? leave(d, true) : connect(d) })
  el.addEventListener('keydown', e => { const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (k) { e.preventDefault(); d.x += k[0] * 30; d.y += k[1] * 30; d.rest = performance.now() + 900 } })
  return d
})
const home = d => { const [x, y] = W < 760 ? d.phone : d.at; return { x: x * W, y: y * H } }
const span = d => { const f = foot(d.letter); return Math.hypot(d.x - f.x, d.y - f.y) }
const rest = d => { const f = foot(d.letter), h = home(d); return Math.hypot(h.x - f.x, h.y - f.y) }
const reach = d => rest(d) + clamp(W * .24, 130, 300)
const signal = d => Math.round(-38 - 44 * clamp(span(d) / reach(d)) ** 1.6)

function connect(d) {
  const f = foot(d.letter); d.vein = Array.from({ length: LINKS }, () => ({ x: f.x, y: f.y, px: f.x, py: f.y })); d.grown = calm ? 1 : 0; d.packets = []; d.due = 0; d.ready = false
  d.el.classList.add('linked'); d.el.setAttribute('aria-pressed', 'true')
  say(`b.find(10 * SECOND, ["${d.service}"], |ad| ad.name == "${d.name}")?`, true); say('b.connect(ad.device, 20' + S, true)
}
function leave(d, asked) {
  if (asked) say('b.disconnect(ad.device)', true); else say(`.Disconnected { device: ${d.name}, why: "out of range" }`)
  const cut = asked ? LINKS - 1 : LINKS >> 1
  for (const [i, p] of d.vein.entries()) if (i % 2 || !asked) drops.push({ x: p.x, y: p.y, vx: any(-1, 1) + (i < cut ? -.4 : .4), vy: any(-3, 0), r: any(2, 5.5) })
  d.vein = null; d.on = false; d.held &&= asked; d.el.classList.remove('linked', 'on'); d.el.setAttribute('aria-pressed', 'false')
}
/** One packet has come to its end. */
function arrive(d) {
  if (d.out) { d.on = !d.on; d.el.classList.toggle('on', d.on); d.text = d.on ? 'On' : 'Off'; return }
  const s = letters[d.letter]; s.classList.remove('beat'); requestAnimationFrame(() => s.classList.add('beat')); d.text = d.value(); say(d.call ? `${d.name}: ${d.text}` : `.Notified { device: ${d.name}, value: ${d.text} }`)
}
/** One step for each frame, as long as the frame was, so it runs evenly at 60 and at 120 Hz. */
function step(now, dt) {
  const k = dt / 16.7, soft = .82 ** k
  for (const d of devices) {
    const h = home(d)
    if (!d.held && !(d.rest > now)) { d.vx = (d.vx + (h.x - d.x) * .03 * k) * soft; d.vy = (d.vy + (h.y + (calm || d.el.matches(':hover, :focus-visible') ? 0 : Math.sin(now / 1300 + d.n * 2) * 5) - d.y) * .03 * k) * soft; d.x += d.vx * k; d.y += d.vy * k } else d.vx = d.vy = 0
    if (!d.vein) continue
    const f = foot(d.letter), v = d.vein, far = span(d); d.grown = Math.min(1, d.grown + dt / 480)
    if (d.grown === 1 && far > reach(d)) { leave(d, false); continue }
    const end = { x: mix(f.x, d.x, d.grown), y: mix(f.y, d.y - 32, d.grown) }, long = Math.max(Math.hypot(end.x - f.x, end.y - f.y) * 1.02, rest(d) * 1.12 * d.grown) / (LINKS - 1)
    const keep = .94 ** k * k / before
    for (const p of v) { const x = p.x, y = p.y; p.x += (p.x - p.px) * keep; p.y += (p.y - p.py) * keep + .42 * k * k; p.px = x; p.py = y }
    for (let n = 0; n < 12; n++) {
      Object.assign(v[0], { x: f.x, y: f.y }); Object.assign(v[LINKS - 1], end)
      for (let i = 1; i < LINKS; i++) { const a = v[i - 1], b = v[i], l = Math.hypot(b.x - a.x, b.y - a.y) || 1e-6, s = (l - long) / l / 2, x = (b.x - a.x) * s, y = (b.y - a.y) * s; a.x += x; a.y += y; b.x -= x; b.y -= y }
    }
    Object.assign(v[0], { x: f.x, y: f.y }); Object.assign(v[LINKS - 1], end)
    if (d.grown < 1) continue
    if (!d.ready) { d.ready = true; if (d.first) say(d.first, true) }
    if ((d.due -= dt) <= 0) { d.due = d.every; if (d.call) say(d.call, true); if (d.out) say(`b.write(light, [${d.on ? 0 : 1}], 5${S}`, true); d.packets.push(0) }
    d.packets = d.packets.map(p => p + dt / 750).filter(p => p < 1 || void arrive(d))
  }
  if (!calm && Math.random() < dt / 1500 && drips.length < 7) drip(Math.floor(any(0, 5)))
  for (const p of drips) { p.long += (p.full - p.long) * .02 * k; if (p.long > p.full * .93) { drops.push({ x: p.x, y: p.y + p.long, vx: 0, vy: 0, r: p.r }); p.gone = true } }
  drips = drips.filter(p => !p.gone)
  for (const p of drops) { p.vy += .32 * k; p.x += p.vx * k; p.y += p.vy * k }
  drops = drops.filter(p => p.y < H + 20)
  before = k
}
function drip(i) { const f = foot(i); drips.push({ x: f.x + any(-.12, .12) * f.wide, y: f.y - 3, long: 0, full: any(40, 150), r: any(3.5, 6.5) }) }

const at = (v, p) => { const k = p * (LINKS - 1), i = Math.min(LINKS - 2, Math.floor(k)); return [mix(v[i].x, v[i + 1].x, k - i), mix(v[i].y, v[i + 1].y, k - i)] }
const ball = (x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill() }
function paint(now) {
  c.clearRect(0, top, W, H - top); c.lineCap = c.lineJoin = 'round'
  for (const d of devices) if (!d.vein) for (let i = 0; i < 3; i++) { const a = calm ? (i + 1) / 4 : (now / 2600 + d.n * .23 + i / 3) % 1; c.globalAlpha = (1 - a) ** 1.7 * .6; c.strokeStyle = RED; c.lineWidth = 2; c.beginPath(); c.arc(d.x, d.y, 32 + a * 70, 0, 7); c.stroke() }
  c.globalAlpha = 1
  for (const d of devices) if (d.vein) {
    const v = d.vein, pull = clamp((span(d) / reach(d) - .6) / .4), wide = mix(8, 1.6, pull)
    c.beginPath(); c.moveTo(v[0].x, v[0].y); for (let i = 1; i < LINKS - 1; i++) c.quadraticCurveTo(v[i].x, v[i].y, (v[i].x + v[i + 1].x) / 2, (v[i].y + v[i + 1].y) / 2); c.lineTo(v[LINKS - 1].x, v[LINKS - 1].y)
    c.strokeStyle = '#ff1a14'; for (const [w, a] of [[34, .05], [20, .09]]) { c.globalAlpha = a; c.lineWidth = wide + w; c.stroke() }
    c.globalAlpha = 1; c.strokeStyle = RED; c.lineWidth = wide; c.stroke()
    // The foot of the letter runs into the vein.
    c.fillStyle = RED; const f = v[0], q = v[1]; c.beginPath(); c.moveTo(f.x - 15, f.y - 3); c.quadraticCurveTo(f.x - wide / 2, f.y + 2, q.x - wide / 2, q.y); c.lineTo(q.x + wide / 2, q.y); c.quadraticCurveTo(f.x + wide / 2, f.y + 2, f.x + 15, f.y - 3); c.fill()
    for (const p of d.packets) { const [x, y] = at(v, d.out ? p : 1 - p); c.fillStyle = '#ff1a1433'; ball(x, y, wide / 2 + 13); c.fillStyle = FLESH; ball(x, y, wide / 2 + 3.5) }
  }
  c.fillStyle = RED
  for (const p of drips) { const e = p.y + p.long, w = p.r * .5; c.beginPath(); c.moveTo(p.x - p.r * 1.7, p.y); c.quadraticCurveTo(p.x - w, p.y + 3, p.x - w, p.y + Math.min(20, p.long)); c.lineTo(p.x - w * .8, e - p.r); c.lineTo(p.x + w * .8, e - p.r); c.lineTo(p.x + w, p.y + Math.min(20, p.long)); c.quadraticCurveTo(p.x + w, p.y + 3, p.x + p.r * 1.7, p.y); c.fill(); if (p.long > p.r) ball(p.x, e, p.r) }
  for (const p of drops) { c.beginPath(); c.moveTo(p.x, p.y - p.r * (1.6 + clamp(p.vy / 5, 0, 2))); c.quadraticCurveTo(p.x + p.r, p.y - p.r, p.x + p.r, p.y); c.arc(p.x, p.y, p.r, 0, Math.PI); c.quadraticCurveTo(p.x - p.r, p.y - p.r, p.x, p.y - p.r * (1.6 + clamp(p.vy / 5, 0, 2))); c.fill() }
  for (const d of devices) { d.el.style.transform = `translate(${d.x}px, ${d.y}px)`; const t = d.vein ? `${d.text && d.ready ? d.text + '\n' : ''}${signal(d)} dBm` : `${signal(d)} dBm`; const s = d.el.lastElementChild; if (s.textContent !== t) s.textContent = t }
}
function size() {
  W = room.clientWidth; H = room.clientHeight; const r = Math.min(2, devicePixelRatio)
  feet = letters.map((_, i) => measure(i)); top = Math.floor(feet[0].y) - 6 // nothing is drawn above the letters' feet
  canvas.width = W * r; canvas.height = (H - top) * r; canvas.style.cssText = `top:${top}px;width:${W}px;height:${H - top}px`; c.setTransform(r, 0, 0, r, 0, -top * r)
  // The A and K of bleak stand where the E and D will be.
  const [a, k] = $$('h1 .old'), e = letters[3]; a.style.left = e.offsetLeft - e.offsetWidth * .06 + 'px'; k.style.left = e.offsetLeft + a.offsetWidth * .93 + 'px'; a.style.top = k.style.top = 0
}
word.addEventListener('click', () => { for (let i = 0; i < 9; i++) drip(i % 5) })
let seen = false, last = 0
function frame(now) { if (!seen) return; const dt = Math.min(34, Math.max(4, now - last)); last = now; step(now, dt); paint(now); requestAnimationFrame(frame) }
document.fonts.load('600 100px Title').finally(() => {
  size(); addEventListener('resize', size); for (const d of devices) Object.assign(d, home(d)), d.el.setAttribute('aria-pressed', 'false')
  if (!calm) document.body.classList.add('intro')
  new IntersectionObserver(([e]) => { const was = seen; seen = e.isIntersecting; if (seen && !was) { last = performance.now(); requestAnimationFrame(frame) } }).observe(room)
  setTimeout(() => { if (!devices.some(d => d.vein)) connect(devices[0]) }, calm ? 0 : 3000)
})

// ---- The race. Medians from the README, always against btleplug's better figure.
const SPEED = {
  macOS: ['btleplug 0.13.7 on a simulated device, without radio. Each value is the median of 7 runs.', ['CPU time for 40,000 packets', 429, 912, 'ms'], ['CPU time for 5 s at one packet per 9 ms', 56, 74, 'ms'], ['Delay of a packet', 25, 53, 'µs'], ['Memory', 6.2, 7.7, 'MB'], ['Program size', 557, 769, 'KB']],
  Linux: ['btleplug 0.13.7 on an emulated computer, with the real BlueZ and a virtual controller. Each value is the median of 5 runs.', ['CPU time to find and connect', 27, 84, 'ms'], ['CPU time for 555 packets', 201, 371, 'ms'], ['CPU time for 4,000 packets', 1828, 2862, 'ms']],
  Windows: ['btleplug 0.13.7 over real radio. Each value is the median of 7 runs. Single runs differ by a factor of up to 2. Thus the CPU time is about equal.', ['CPU cycles for 555 packets', 939, 1146, 'M'], ['CPU cycles for 4,000 packets', 2306, 2530, 'M'], ['Memory', 15.3, 18.8, 'MB'], ['Program size', 540, 524, 'KB']],
  Android: ['btleplug 0.13.7 on the Android 17 emulator, without a phone. Each value is the median of 9 runs. With 4,000 packets, the difference is not larger than the difference between two sessions.', ['CPU time for 555 packets', 71, 90, 'ms'], ['CPU time for 4,000 packets', 185, 211, 'ms'], ['Library size', 755, 866, 'KB']],
}
const tabs = $('[role=tablist]'), bars = $('#bars')
function show(name) {
  for (const t of tabs.children) { const on = t.textContent === name; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; if (on) bars.setAttribute('aria-labelledby', t.id) }
  const [note, ...rows] = SPEED[name]
  bars.innerHTML = `<p>Compared with ${note}</p>` + rows.map(([what, us, them, unit]) => { const n = x => x.toLocaleString('en') + ' ' + unit, m = Math.max(us, them); return `<div class="race"><h3>${what}</h3><span>bleed</span><i style="--part:${us / m}">${n(us)}</i><span>btleplug</span><i class="them" style="--part:${them / m}">${n(them)}</i></div>` }).join('')
}
for (const name in SPEED) { const t = document.createElement('button'); Object.assign(t, { type: 'button', id: 'tab-' + name, textContent: name, onclick: () => show(name) }); t.setAttribute('role', 'tab'); t.setAttribute('aria-controls', 'bars'); tabs.append(t) }
tabs.addEventListener('keydown', e => { const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!k) return; const all = [...tabs.children], t = all.at((all.indexOf(document.activeElement) + k) % all.length); show(t.textContent); t.focus() })
show('macOS')

$('.copy button').addEventListener('click', async e => { const b = e.target; try { await navigator.clipboard.writeText($('.copy code').textContent); b.textContent = 'Copied' } catch { getSelection().selectAllChildren($('.copy code')); b.textContent = 'Selected' } setTimeout(() => (b.textContent = 'Copy'), 1600) })
