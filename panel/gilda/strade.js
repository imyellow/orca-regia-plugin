// Le strade: per dove si cammina senza passare attraverso i tavoli. Funzioni pure, in pixel CSS.
// Il pavimento diventa una griglia di pesi: i mobili e i muri costano carissimo (ma mai infinito, così una strada c'è sempre),
// targhette e gattini un poco. Poi A*, e la spezzata si tende come un filo.
const MURO = 400

/** Quanto occupa a terra ogni mobile, dal suo piede: [mezza larghezza, dietro, davanti] alla scala 1. */
export function ingombro(o, s) {
  if (o.foglio === 'tavole') return [62 * s, 36 * s, 5 * s]
  if (o.foglio === 'banchi') return [43 * s, 24 * s, 5 * s]
  return o.dietro ? [o.w * 0.4, 12 * s, 3 * s] : [o.w * 0.42, 14 * s, 3 * s]
}

/** `limiti(y)`: tra quali x c'è pavimento; `cima`: sopra questa altezza c'è la parete. La griglia nasce alla prima domanda. */
export function strade({ W, H, s, limiti, cima, posti, arredi, cerchi }) {
  const c = 9 * s, nx = Math.ceil(W / c), ny = Math.ceil(H / c)
  let pesi = null
  const zona = (x0, y0, x1, y1, v, duro) => {
    // Una casella è occupata se lo è il suo centro.
    const a = Math.max(0, Math.ceil(x0 / c - 0.5)), b = Math.min(nx - 1, Math.floor(x1 / c - 0.5)), d = Math.max(0, Math.ceil(y0 / c - 0.5)), e = Math.min(ny - 1, Math.floor(y1 / c - 0.5))
    for (let j = d; j <= e; j++) for (let i = a; i <= b; i++) { const k = j * nx + i; pesi[k] = duro ? Math.max(pesi[k], v) : pesi[k] + v }
  }
  const griglia = () => {
    if (pesi) return pesi
    pesi = new Float32Array(nx * ny).fill(1)
    for (const q of posti) {
      const y = q.y + q.targa, mezza = (q.lw || 90 * s) / 2 + 8 * s
      if (q.tipo === 'terra') { zona(q.x - 16 * s, q.y - 10 * s, q.x + 16 * s, q.y + 8 * s, 12); zona(q.x - mezza, y, q.x + mezza, y + 24 * s, 1); continue }
      // Davanti a un tavolo la targhetta coprirebbe chi passa; subito dietro c'è chi ci lavora.
      zona(q.x - mezza, y, q.x + mezza, y + 56 * s, 3); zona(q.x - mezza, y + 56 * s, q.x + mezza, y + 92 * s, 0.6)
      zona(q.x - 26 * s, q.y - 14 * s, q.x + 26 * s, q.y + 4 * s, 2)
    }
    for (const g of cerchi) zona(g.x - g.w / 2, g.y - g.h / 2, g.x + g.w / 2, g.y + g.h / 2, 0.7)
    for (const o of arredi) {
      const [m, su, giu] = ingombro(o, s)
      zona(o.x - m - 13 * s, o.y - su - 4 * s, o.x + m + 13 * s, o.y + giu + 6 * s, 0.8)
      zona(o.x - m - 4 * s, o.y - su - 3 * s, o.x + m + 4 * s, o.y + giu + 3 * s, MURO, true)
    }
    for (let j = 0; j < ny; j++) {
      const y = (j + 0.5) * c, [l, r] = limiti(y), fuori = y < cima || y > H - 8 * s
      for (let i = 0; i < nx; i++) { const x = (i + 0.5) * c; if (fuori || x < l + 6 * s || x > r - 6 * s) pesi[j * nx + i] = Math.max(pesi[j * nx + i], MURO) }
    }
    return pesi
  }
  const casella = (x, y) => Math.max(0, Math.min(ny - 1, Math.floor(y / c))) * nx + Math.max(0, Math.min(nx - 1, Math.floor(x / c)))
  const peso = (x, y) => griglia()[casella(x, y)]
  /** Quanto costa andare dritti da un punto all'altro. */
  const dritto = (x0, y0, x1, y1) => {
    const d = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(d / (c * 0.4)))
    let tot = 0
    for (let i = 0; i < n; i++) { const q = (i + 0.5) / n; tot += peso(x0 + (x1 - x0) * q, y0 + (y1 - y0) * q) }
    return (tot / n) * d
  }

  /** I punti da toccare per andare da `da` ad `a` (compreso `a`, escluso `da`). */
  function via(da, a) {
    griglia()
    const inizio = casella(...da), fine = casella(...a)
    if (inizio === fine) return [[a[0], a[1]]]
    const g = new Float64Array(nx * ny).fill(Infinity), prima = new Int32Array(nx * ny).fill(-1), fatto = new Uint8Array(nx * ny), fx = fine % nx, fy = (fine / nx) | 0
    const stima = (k) => { const dx = Math.abs((k % nx) - fx), dy = Math.abs(((k / nx) | 0) - fy); return (dx + dy - 0.5858 * Math.min(dx, dy)) * c }
    // Un mucchio binario: chiavi e punteggi in due liste parallele.
    const mk = [], mv = []
    const metti = (k, v) => { let i = mk.length; mk.push(k); mv.push(v); while (i) { const p = (i - 1) >> 1; if (mv[p] <= v) break; mk[i] = mk[p]; mv[i] = mv[p]; i = p } mk[i] = k; mv[i] = v }
    const togli = () => {
      const r = mk[0], k = mk.pop(), v = mv.pop(), n = mk.length
      if (n) { let i = 0; for (;;) { let f = 2 * i + 1; if (f >= n) break; if (f + 1 < n && mv[f + 1] < mv[f]) f++; if (mv[f] >= v) break; mk[i] = mk[f]; mv[i] = mv[f]; i = f } mk[i] = k; mv[i] = v }
      return r
    }
    g[inizio] = 0; metti(inizio, stima(inizio))
    while (mk.length) {
      const k = togli()
      if (k === fine) break
      if (fatto[k]) continue
      fatto[k] = 1
      const i = k % nx, j = (k / nx) | 0
      for (let dj = -1; dj < 2; dj++) for (let di = -1; di < 2; di++) {
        const x = i + di, y = j + dj, n = y * nx + x
        if ((!di && !dj) || x < 0 || y < 0 || x >= nx || y >= ny || fatto[n]) continue
        // In diagonale non si taglia lo spigolo di un mobile.
        const p = di && dj ? Math.max(pesi[n], pesi[j * nx + x], pesi[y * nx + i]) * 1.4142 : pesi[n], v = g[k] + ((p + pesi[k] * (di && dj ? 1.4142 : 1)) / 2) * c
        if (v < g[n]) { g[n] = v; prima[n] = k; metti(n, v + stima(n)) }
      }
    }
    const passi = []
    for (let k = fine; k >= 0; k = prima[k]) passi.push([((k % nx) + 0.5) * c, (((k / nx) | 0) + 0.5) * c, g[k]])
    passi.reverse()
    passi[0] = [da[0], da[1], 0]; passi[passi.length - 1] = [a[0], a[1], g[fine]]
    // Si tende il filo: da ogni punto si va dritti il più lontano possibile, se non costa di più.
    const punti = []
    for (let i = 0; i < passi.length - 1;) {
      let j = i + 1
      for (let k = i + 2, no = 0; k < passi.length && no < 10; k++) if (dritto(passi[i][0], passi[i][1], passi[k][0], passi[k][1]) <= (passi[k][2] - passi[i][2]) * 1.06 + c * 0.5) { j = k; no = 0 } else no++
      punti.push([passi[j][0], passi[j][1]]); i = j
    }
    return punti
  }
  return { via, peso }
}
