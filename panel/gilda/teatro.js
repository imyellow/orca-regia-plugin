// Il teatro: mette insieme palco, attori e motore, e sopra ci stende le targhette (HTML, leggibili e premibili).
import { disponi, libero, SCENE, CORPO } from './palco.js'
import { titolo } from './righe.js'
import { Attore } from './attori.js'
import { Vita } from './vita.js'
import { creaMotore } from './motore.js'

const ARTE = new URL('./arte/', import.meta.url).href
const CELLA = 232, PIEDI = 222, LATO = CELLA * 4
const FOGLI = { banchi: { col: 4, rig: 3, w: 256, h: 176 }, arredi: { col: 4, rig: 3, w: 192, h: 208 }, tavole: { col: 2, rig: 2, w: 320, h: 256 } }
const LUCE = { fuoco: [1, 0.56, 0.22], luna: [0.42, 0.62, 1], lampada: [1, 0.72, 0.36] }
export const GATTI = 19
const CUCCIOLI = 6
/** Per ogni posa del secondo foglio, quella del primo che le somiglia di più. */
const RIPIEGO = [0, 1, 2, 3, 4, 5, 4, 4, 6, 5, 6, 11, 15, 12, 4, 11]

const immagini = new Map()
/** Un'immagine di arte/, una volta sola. */
export function immagine(nome) {
  if (!immagini.has(nome)) immagini.set(nome, (async () => { const i = new Image(); i.src = ARTE + nome + '.webp'; await i.decode(); return i })().catch((e) => { immagini.delete(nome); throw e }))
  return immagini.get(nome)
}
/**
 * Un gatto con colori suoi: per ogni variante la tinta della stoffa e quanto tenerne di saturazione e di luce. La prima è
 * quella dipinta. Girando di sessanta gradi un blu così vivo verrebbero viola, verde e menta fosforescenti.
 */
const STOFFE = { 18: [null, [0.985, 0.95, 0.84], [0.4, 0.82, 0.62], [0.125, 0.9, 0.97], [0.775, 0.72, 0.84], [0, 0, 0.95]] }
/**
 * I colori alternativi: girano solo le tinte dei vestiti; pelo, cuoio e oro (dal rosso-arancio al giallo) restano.
 * `p` sono i punti RGBA, cambiati sul posto. Il `gatto` che ha colori suoi cambia solo la stoffa blu.
 */
export function tingi(p, v, gatto) {
  if (!v) return
  const giro = v / 6, sua = STOFFE[gatto]?.[v]
  for (let i = 0; i < p.length; i += 4) {
    if (p[i + 3] < 8) continue
    const r = p[i], g = p[i + 1], b = p[i + 2], M = Math.max(r, g, b), m = Math.min(r, g, b), s = M ? (M - m) / M : 0
    if (s < 0.22) continue
    let h = M === r ? ((g - b) / (M - m) + 6) % 6 : M === g ? (b - r) / (M - m) + 2 : (r - g) / (M - m) + 4
    h /= 6
    if (sua ? h < 0.5 || h > 0.8 : h > 0.025 && h < 0.17) continue
    h = sua ? sua[0] : (h + giro) % 1
    const alto = sua ? M * sua[2] : M, basso = sua ? alto * (1 - s * sua[1]) : m
    const k = (n) => { const q = (n + h * 6) % 6; return alto - (alto - basso) * Math.max(0, Math.min(q, 4 - q, 1)) }
    p[i] = k(5); p[i + 1] = k(3); p[i + 2] = k(1)
  }
}
function ritinto(img, v, gatto) {
  const c = document.createElement('canvas')
  c.width = img.width; c.height = img.height
  const x = c.getContext('2d', { willReadFrequently: true })
  x.drawImage(img, 0, 0)
  if (!v) return c
  const d = x.getImageData(0, 0, c.width, c.height)
  tingi(d.data, v, gatto)
  x.putImageData(d, 0, 0)
  return c
}
const vestiti = new Map()
export function gatto(p, v = 0, foglio = 'gatto') {
  const k = `${foglio}/${p}/${v}`
  if (!vestiti.has(k)) vestiti.set(k, immagine(`${foglio}-${String(p).padStart(2, '0')}`).then((i) => ritinto(i, v, p)).catch((e) => { vestiti.delete(k); throw e }))
  return vestiti.get(k)
}
/** Disegna un gatto in un canvas della pagina (schede, elenco dei personaggi). */
export async function ritratto(canvas, p, v, posa = 4, busto = false) {
  const g = await gatto(p, v), x = canvas.getContext('2d'), h = busto ? 128 : CELLA
  x.clearRect(0, 0, canvas.width, canvas.height); x.imageSmoothingQuality = 'high'
  const sx = (posa % 4) * CELLA, sy = Math.floor(posa / 4) * CELLA
  if (busto) x.drawImage(g, sx + 52, sy + 24, h, h, 0, 0, canvas.width, canvas.height)
  else x.drawImage(g, sx, sy, CELLA, CELLA, 0, 0, canvas.width, canvas.height)
}

/** Come si muove ogni parte viva del fondo: ampiezza x e y (in punti dell'immagine), velocità, fittezza. */
const ONDE = { fiamma: [3.2, 5, 7.5, 0.1], lume: [1.4, 2.2, 8, 0.1], stoffa: [2.4, 2, 1.7, 0.035], foglie: [2.2, 1.6, 1.25, 0.045], luna: [0.8, 0.8, 0.7, 0.03] }
const ALTO = { colomba: 46, topo: 26, libro: 40, farfalla: 18, gomitolo: 20 }

export class Teatro {
  /** `targa(attore, righe)` dà l'HTML della targhetta; `cartello(gruppo, n, righe)` quello di una squadra; `scegli(chiave)` un clic. */
  constructor(radice, { targa, cartello, scegli, visibile = () => innerHeight }) {
    Object.assign(this, { radice, targa, cartello, scegli, visibile })
    this.metro = document.createElement('canvas').getContext('2d'); this.misure = new Map(); this.titoli = new Map(); this.misura = this.misura.bind(this); this.misuraCartello = this.misuraCartello.bind(this)
    radice.classList.add('g-teatro')
    this.tela = document.createElement('canvas')
    this.tela.setAttribute('aria-hidden', 'true')
    this.sopra = document.createElement('div')
    this.sopra.className = 'g-sopra'
    radice.append(this.tela, this.sopra)
    this.m = creaMotore(this.tela)
    this.m.rinata = () => { this.tex.clear(); this.sporco = true }
    this.tex = new Map(); this.attori = new Map(); this.nodi = new Map(); this.cart = new Map(); this.grani = []
    this.vita = new Vita()
    this.scenaScelta = 'taverna'; this.gruppi = []; this.fermo = false; this.scelto = ''; this.filtro = null
    this.sopra.addEventListener('click', (e) => { const k = e.target.closest?.('[data-chi]')?.dataset.chi || this.sotto(e), a = this.attori.get(k); if (!a) return; if (!this.fermo) this.vita.saluta(a); this.scegli(k) })
    // Anche chi è in giro si può premere: lì non ha la targhetta, si guarda chi c'è sotto il puntatore.
    this.sopra.addEventListener('pointermove', (e) => { const c = e.target === this.sopra && this.sotto(e) ? 'pointer' : ''; if (this.sopra.style.cursor !== c) this.sopra.style.cursor = c })
    // Si aspetta il quadro dopo: cambiare l'altezza dentro l'osservatore lo farebbe scattare all'infinito.
    this.occhio = new ResizeObserver(() => { const w = radice.clientWidth; if (w === this.largo) return; this.largo = w; clearTimeout(this.rd); this.rd = setTimeout(() => this.ridisponi(true)) })
    this.occhio.observe(radice)
    this.batti = this.batti.bind(this)
    this.vai()
  }
  sotto(e) {
    const r = this.radice.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, s = this.p?.s || 1
    let k = '', z = -1
    for (const [c, a] of this.attori) if (a.fuori && !a.esce && Math.abs(a.x - x) < 22 * s && y < a.y + 4 * s && y > a.y - (a.d.piccolo ? 46 : 68) * s && a.y > z) { k = c; z = a.y }
    return k
  }
  vai() { if (!this.giro) { this.prima = performance.now(); this.sporco = true; if (this.p) this.quadro(0, this.prima / 1000); this.giro = requestAnimationFrame(this.batti) } }
  ferma() { cancelAnimationFrame(this.giro); this.giro = 0 }
  butta() { this.ferma(); clearTimeout(this.rd); this.occhio.disconnect(); this.m.butta(); this.radice.replaceChildren() }
  trama(nome, promessa) {
    if (this.tex.has(nome)) return this.tex.get(nome)
    this.tex.set(nome, null)
    promessa().then((i) => { this.tex.set(nome, this.m.carica(i)); this.sporco = true; if (!this.pronto) this.quadro(0, performance.now() / 1000) }).catch(() => setTimeout(() => this.tex.delete(nome), 4000))
    return null
  }
  /** Il foglio di un attore: i gattini hanno il loro; dei grandi le mosse nuove stanno in un secondo foglio. */
  vestito(d, mosse) {
    if (d.piccolo) { const n = d.seme % CUCCIOLI; return this.trama(`c${n}`, () => immagine(`cucciolo-${n}`)) }
    const p = d.personaggio % GATTI, v = d.variante || 0
    return mosse ? this.trama(`m${p}/${v}`, () => gatto(p, v, 'mosse')) : this.trama(`g${p}/${v}`, () => gatto(p, v))
  }
  /** `tutti`: every agent there is, by key, also those that have no place in the hall. `dalVivo`: who leaves, leaves now, in front of the person. */
  mostra(gruppi, tutti, dalVivo) { this.gruppi = gruppi; this.tutti = tutti; this.dalVivo = dalVivo; this.ridisponi(false) }
  scena(nome) { if (SCENE[nome] && nome !== this.scenaScelta) { this.scenaScelta = nome; this.vita.cambia(); this.ridisponi(true) } }
  /** Una risposta appena mandata a qualcuno: la colomba gliela porta. */
  posta(chiave) { const a = this.attori.get(chiave); if (a && !this.fermo) this.vita.colomba(a) }

  /** Un messaggio che un agente ha mandato davvero a un altro. Di chi non è in scena si sa solo che ha scritto. */
  recapita(da, a) { const b = this.attori.get(a); if (b && !this.fermo) this.vita.recapita(this.attori.get(da), b) }

  ridisponi(diColpo) {
    const W = this.radice.clientWidth
    if (!W) return
    const primaVolta = !this.p, p = this.p = disponi({ gruppi: this.gruppi, W, alt: this.visibile(), prima: this.scenaScelta, basso: this.basso, misura: this.misura, misuraCartello: this.misuraCartello })
    p.scena.libero = (y) => libero(p.t, y)
    this.radice.style.height = p.H + 'px'
    this.radice.style.setProperty('--s', p.s)
    this.m.misura(W, p.H, devicePixelRatio || 1)
    const vivi = new Set(), nuovi = [], cambiati = []
    for (const [chiave, posto] of p.posti) {
      vivi.add(chiave)
      posto.libero = p.scena.libero
      const dati = posto.a
      let a = this.attori.get(chiave)
      if (!a) {
        this.attori.set(chiave, (a = new Attore(dati, posto, p.s, primaVolta || this.fermo || !this.pronto ? null : dati.piccolo ? 'magia' : dati.stato === 'riposo' ? 'qui' : p.porta)))
        if (!primaVolta && !this.fermo) nuovi.push(a)
      } else {
        const ora = a.cambia(dati)
        if (ora) cambiati.push(a)
        if (a.esce) { a.esce = false; a.alfa = Math.max(a.alfa, 0.1) }
        a.sposta(posto, p.s, diColpo || this.fermo)
      }
    }
    if (!this.fermo && !diColpo) {
      const capo = (a) => this.attori.get(a.d.padre || a.d.capo)
      this.vita.p = p; this.vita.s = p.s; this.vita.attori = this.attori
      for (const a of nuovi) if (a.d.piccolo) this.vita.scoppio(a.x, a.y - 22 * p.s, 12, [[1, 0.85, 0.5], [0.6, 0.85, 1]], 56, p.s)
      for (const a of cambiati) if (a.d.stato === 'finito') this.vita.finito(a, capo(a))
    }
    // Chi se ne stava già andando trova la strada tra i tavoli nuovi.
    for (const [k, a] of this.attori) if (!vivi.has(k) && a.esce && a.fila.length) { a.posto = { ...a.posto, strade: p.strade }; a.fila = a.strada(p.porta) }
    for (const [k, a] of this.attori) if (!vivi.has(k) && !a.esce) {
      const chi = this.tutti?.get(k)
      if (this.fermo || (chi && !this.dalVivo)) { this.togli(k); continue }
      if (a.d.piccolo) this.vita.scoppio(a.x, a.y - 22 * p.s, 14, [[1, 0.85, 0.5], [1, 1, 0.9]], 50, p.s)
      a.esci(p.porta, chi && !chi.partito)
    }
    // Le immagini si chiedono subito, senza aspettare il primo quadro: appena la pagina si vede, la scena c'è.
    for (const n of new Set([...p.strati.map((z) => z.nome), 'banchi', 'arredi', 'tavole', 'emo', 'vita', 'cerchio'])) this.trama(n, () => immagine(n))
    for (const { a } of p.posti.values()) this.vestito(a)
    this.mosse()
    // Le targhette seguono il tavolo che scivola; quando cambia la finestra, no.
    this.sopra.classList.toggle('g-scivola', !diColpo && !primaVolta && !this.fermo)
    this.targhette()
    if (diColpo || !this.grani.length || this.granoH !== p.H) this.polvere()
    this.sporco = true
    // Cambiare misura svuota la tela: si ridisegna subito, senza aspettare il prossimo quadro (che a finestra coperta può non arrivare).
    this.quadro(0, performance.now() / 1000)
  }
  /** Le mosse nuove si caricano a scena aperta: prima contano i gatti seduti. */
  mosse() { if (this.pronto && !this.fermo) for (const { a } of this.p.posti.values()) if (!a.piccolo) this.vestito(a, true) }
  togli(k) { this.attori.delete(k); this.nodi.get(k)?.remove(); this.nodi.delete(k) }
  lungo(testo, font) {
    const id = font + '|' + testo
    let w = this.misure.get(id)
    if (w === undefined) {
      if (this.misure.size > 1500) this.misure.clear()
      this.metro.font = font; w = this.metro.measureText(testo).width; this.misure.set(id, w)
    }
    return w
  }
  misuraCartello(g, n, s) {
    const { righe } = this.cartello(g, n), px = 12 * (0.6 + 0.4 * s), st = this.stileCartello ||= getComputedStyle(this.radice)
    // The same sizes as .g-cartello in gilda.css: the letter-spacing, 14px on each side, 7px between the pieces.
    const largo = (x, corpo, famiglia) => this.lungo(x, `600 ${corpo.toFixed(2)}px ${famiglia}`) + x.length * 0.03 * px
    const intitola = (x) => largo(x, px, st.getPropertyValue('--titoli')), conto = largo(righe.conto, px * 0.86, st.fontFamily), corona = righe.corona ? 1.25 * px + 5 : 0
    const id = 'cartello|' + px.toFixed(2) + '|' + righe.nome
    let t = this.titoli.get(id)
    if (!t) { if (this.titoli.size > 500) this.titoli.clear(); this.titoli.set(id, (t = titolo(righe.nome, intitola, px))) }
    const lato = Math.max(corona, conto + 7), bordo = 29
    return { una: Math.ceil(corona + t.largo + 7 + conto + bordo), sotto: Math.ceil(Math.max(corona + t.largo, conto) + bordo), due: Math.ceil(t.intera + lato + bordo), nome: righe.nome, spezza: (w) => t.spezza(w - lato - bordo) }
  }
  /**
   * Quanto è larga una targhetta scritta per intero: gli stessi caratteri di gilda.css (.g-nome). Se il titolo può andare
   * su due righe dà anche le parti (`nome`, `sotto`, il `bordo` intorno) e come si spezza.
   */
  misura(d, s, tipo) {
    const { righe } = this.targa(d), px = (d.piccolo ? CORPO.terra : CORPO[tipo]) * (0.6 + 0.4 * s)
    const lungo = (testo, peso, corpo) => this.lungo(testo, `${peso} ${corpo.toFixed(2)}px ${this.lettere}`)
    this.lettere ||= getComputedStyle(this.radice).fontFamily
    const nome = lungo(righe.nome, d.piccolo ? 500 : 600, px) + (righe.faccia ? 1.4 * px + 4 : 0)
    // Il tempo conta sempre quanto la sua forma più larga: «9m» che diventa «10m» non deve spostare nessuno. Cinque punti tra un pezzo e l'altro.
    const pezzi = righe.sotto.map((x) => lungo(x, 400, px * 0.9))
    if (righe.tempo) pezzi.push(Math.max(...righe.tempo.map((x) => lungo(x, 400, px * 0.9))))
    if (righe.zampe) pezzi.push(2.6 * px)
    const sotto = pezzi.reduce((n, x) => n + x + 5, -5)
    const bordo = (d.piccolo ? 8 : d.stato === 'aspetta' ? 18 : 14) + 2
    if (!righe.due) return Math.ceil(Math.max(nome, sotto) + bordo)
    const id = px.toFixed(2) + '|' + righe.nome
    let t = this.titoli.get(id)
    if (!t) { if (this.titoli.size > 500) this.titoli.clear(); this.titoli.set(id, (t = titolo(righe.nome, (x) => { this.metro.font = `600 ${px.toFixed(2)}px ${this.lettere}`; return this.metro.measureText(x).width }, px))) }
    return { nome, sotto, bordo, spezza: t.spezza, intera: t.intera }
  }
  targhette() {
    for (const [k, a] of this.attori) {
      let n = this.nodi.get(k)
      if (!n) {
        n = document.createElement('button')
        n.type = 'button'; n.className = 'g-att'; n.dataset.chi = k; n.dataset.k = 'g:' + k
        this.nodi.set(k, n); this.sopra.append(n)
      }
      // La targhetta sta al posto, non sul gatto: chi fa due passi si ritrova sempre dal suo tavolo.
      const q = a.posto, g = `translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px)`
      if (n._g !== g) { n._g = g; n.style.transform = g }
      n.style.zIndex = Math.round(q.y) + (a.d.stato === 'aspetta' ? 50000 : 0); n.style.setProperty('--giu', q.targa.toFixed(1) + 'px')
      const due = a.posto.righe, h = this.targa(a.d, due)
      if (n._h !== h.html) { n._h = h.html; n.innerHTML = h.html }
      if (n.getAttribute('aria-label') !== h.dice) { n.setAttribute('aria-label', h.dice); n.title = h.dice }
      const spento = this.filtro && a.d.stato !== this.filtro
      n.className = `g-att g-${a.d.stato} g-${a.posto.tipo}${k === this.scelto ? ' scelto' : ''}${spento ? ' spento' : ''}${a.esce ? ' esce' : ''}${a.d.piccolo ? ' g-piccolo' : ''}${a.d.comando ? ' g-comando' : ''}${a.fuori ? ' g-via' : ''}${due ? ' g-due' : ''}${due?.tronco ? ' g-tronco' : ''}`
      // Se manca lo spazio di una o due lettere si stringe appena il carattere: i puntini ne occuperebbero di più.
      const { lw = 100, lm = lw, intera = lw } = a.posto, stretta = due ? 1 : lw / intera
      n.style.setProperty('--lw', Math.floor(lw) + 'px'); n.style.setProperty('--lm', Math.ceil(lm) + 'px')
      // Larga quanto il suo posto, anche quando il tempo scritto è più corto: così il fondo non si allarga e si stringe.
      n.style.setProperty('--li', a.d.piccolo ? 0 : Math.floor(Math.min(lw, intera)) + 'px')
      n.style.setProperty('--fn', stretta < 1 && stretta >= 0.86 ? (stretta - 0.005).toFixed(3) : 1)
      n.style.setProperty('--dw', (a.posto.dw || 170).toFixed(0) + 'px'); n.style.setProperty('--dx', (a.posto.dx || 0).toFixed(0) + 'px')
      n.tabIndex = a.esce ? -1 : 0
    }
    const usati = new Set()
    this.p.cartelli.forEach((c) => {
      const k = c.g.id + '/' + c.parte
      usati.add(k)
      let n = this.cart.get(k)
      if (!n) { n = document.createElement('div'); n.className = 'g-cartello'; this.cart.set(k, n); this.sopra.prepend(n) }
      const { html: h, righe } = this.cartello(c.g, c.n, c.righe), dice = c.tronco ? righe.nome : ''
      if (n._h !== h) { n._h = h; n.innerHTML = h }
      // Only a title that is cut has something more to say to the pointer.
      if (n.title !== dice) n.title = dice
      n.classList.toggle('g-tagliato', c.tronco)
      n.style.cssText = `left:${c.x}px;top:${c.y}px;width:${c.w}px`
    })
    for (const [k, n] of this.cart) if (!usati.has(k)) { n.remove(); this.cart.delete(k) }
  }
  polvere() {
    const p = this.p, n = Math.min(110, Math.round((p.W * p.H) / 16000) + 18)
    this.granoH = p.H
    this.grani = Array.from({ length: n }, (_, i) => this.grano({ brace: i < 16 && p.t.dati.luci[0]?.[4] === 'fuoco' }, true))
  }
  /** Il filo tra chi ha mandato e chi lavora: lucine che corrono sul pavimento, dal capo al suo agente. */
  scie(t) {
    const s = this.p.s
    this.scia = []
    for (const f of this.p.fili) {
      const a = this.attori.get(f.da), b = this.attori.get(f.a)
      if (!a || !b || b.esce || !['lavoro', 'aspetta', 'errore'].includes(b.d.stato)) continue
      const c = b.d.stato === 'errore' ? [1, 0.25, 0.18] : b.d.stato === 'aspetta' ? [1, 0.68, 0.16] : [1, 0.8, 0.46], ax = a.posto.x, ay = a.posto.terra - 6 * s, bx = b.posto.x, by = b.posto.terra - 4 * s
      const n = Math.max(9, Math.min(26, Math.round(Math.hypot(bx - ax, by - ay) / (13 * s)))), corsa = (t * 0.42 + a.fase + b.fase) % 1, arco = (by > ay ? 1 : -1) * 9 * s
      for (let i = 1; i < n; i++) {
        const q = i / n, d = Math.abs(((q - corsa + 1.5) % 1) - 0.5), v = Math.max(0, 1 - d * 5)
        this.scia.push({ x: ax + (bx - ax) * q, y: ay + (by - ay) * q + Math.sin(q * Math.PI) * arco, r: (2.4 + v * 5) * s, c, a: 0.26 + v * 0.9 })
      }
    }
  }
  grano(g, subito) {
    const p = this.p, t = p.t, r = Math.random
    if (g.brace) {
      const l = t.dati.luci[0]
      Object.assign(g, { x: l[0] * t.w + (r() - 0.5) * 40 * p.s, y: l[1] * t.h - t.via + 12, vx: (r() - 0.5) * 14, vy: -18 - r() * 26, r: 1.2 + r() * 1.6, c: [1, 0.55, 0.2], vita: 1.5 + r() * 2 })
    } else Object.assign(g, { x: r() * p.W, y: (0.08 + r() * 0.88) * p.H, vx: (r() - 0.5) * 7, vy: -2 - r() * 5, r: 1.1 + r() * 2.2, c: SCENE[p.scena.tipo].polvere, vita: 5 + r() * 7 })
    g.t = subito ? r() * g.vita : 0
    return g
  }
  batti(ora) {
    this.giro = requestAnimationFrame(this.batti)
    // Trenta quadri al secondo bastano al passo di questi gatti, e scaldano la metà.
    const dt = (ora - this.prima) / 1000
    if (dt < 0.031 || !this.p) return
    this.prima = ora
    if (this.fermo && !this.sporco) return
    this.sporco = false
    this.quadro(Math.min(dt, 0.1), ora / 1000)
  }
  quadro(dt, t) {
    const p = this.p, s = p.s, figure = [], tipo = p.scena.tipo
    const r = this.radice.getBoundingClientRect(), vista = [-r.top, innerHeight - r.top]
    if (vista[1] < -50 || vista[0] > p.H + 50) return
    const tono = tonoDi(tipo), foglio = (nome) => this.trama(nome, () => immagine(nome))
    // Una cella di un foglio 4×4 disegnata sopra la scena, coi suoi colori: fumetti e animali.
    const cella = (nome, i, x, y, w, z, altro) => figure.push({ tex: foglio(nome), x: x - w / 2, y: y - w, w, h: w, base: y, z, u0: (i % 4) / 4, u1: ((i % 4) + 1) / 4, v0: Math.floor(i / 4) / 4, v1: (Math.floor(i / 4) + 1) / 4, alfa: 1, tono, ...altro })
    if (!this.fermo && dt) this.vita.passa(dt, t, { attori: this.attori, p })
    for (const a of p.arredi) {
      const [ox, oy] = (a.di && this.attori.get(a.di)?.scarto()) || [0, 0]
      const f = FOGLI[a.foglio], h = (a.w * f.h) / f.w, c = a.i % f.col, q = Math.floor(a.i / f.col)
      figure.push({ tex: foglio(a.foglio), x: a.x + ox - a.w / 2, y: a.y + oy - h + 4 * s, w: a.w, h, base: a.y + oy + 1 * s, z: a.dietro ? a.y - 1 : a.y + 0.5, u0: c / f.col, u1: (c + 1) / f.col, v0: q / f.rig, v1: (q + 1) / f.rig, alfa: 1, ombra: true, tono })
    }
    for (const [k, a] of this.attori) {
      if (this.fermo) { a.alfa = 1; a.salto = a.trema = 0; a.emote = null; const P = a.P, m = { lavoro: P.scrive[0], aspetta: P.saluta, errore: P.disperato, finito: P.festa, riposo: P.seduto }[a.d.stato]; a.posa = m ?? P.fermo } else a.passa(dt, t)
      if (a.esce && (a.alfa <= 0 || this.fermo)) { this.togli(k); continue }
      const lato = (a.d.piccolo ? 60 : a.posto.tipo === 'tavola' ? 90 : 82) * s
      let mosse = a.posa > 15, posa = a.posa, tex = this.vestito(a.d, mosse)
      // Finché il secondo foglio non c'è, si ripiega su una posa del primo.
      if (mosse && !tex) { mosse = false; posa = RIPIEGO[posa - 16]; tex = this.vestito(a.d) }
      const i = posa % 16, c = i % 4, q = Math.floor(i / 4)
      // Respirano: un filo più alti e più bassi, ognuno col suo tempo.
      const soffio = this.fermo || a.fila.length ? 1 : 1 + 0.011 * Math.sin((t + a.fase) * 2.3), alto = lato * soffio, su = (PIEDI / CELLA) * alto
      const spento = this.filtro && a.d.stato !== this.filtro, alfa = Math.max(0, a.alfa) * (spento ? 0.32 : 1)
      figure.push({ tex, x: a.x - lato / 2 + a.trema, y: a.y - su - a.salto, w: lato, h: alto, base: a.y - 1.5 * s, z: a.y, u0: (a.verso < 0 ? c + 1 : c) / 4, u1: (a.verso < 0 ? c : c + 1) / 4, v0: q / 4, v1: (q + 1) / 4, alfa, ombra: true, tono, tinta: k === this.scelto ? [1, 0.93, 0.7, 0.1 + 0.07 * Math.sin(t * 5)] : null })
      const m = a.emote
      if (m && !spento) {
        // Il fumetto salta fuori, dondola e svanisce salendo.
        const nasce = Math.min(1, m.t / 0.18), va = Math.max(0, (m.t - m.per + 0.35) / 0.35), g = (nasce < 1 ? nasce * 1.15 : 1 + 0.05 * Math.sin(m.t * 6)) * (a.d.piccolo ? 17 : 23) * s
        cella('emo', m.n, a.x - (a.d.piccolo ? 0 : 15 * s), a.y - lato * 0.8 - a.salto - va * 9 * s, g, a.y + 400, { alfa: alfa * (1 - va), piana: true })
      }
      const n = this.nodi.get(k)
      if (n && n._via !== a.fuori) { n._via = a.fuori; n.classList.toggle('g-via', a.fuori) }
    }
    if (this.fermo) this.scia = []
    else {
      this.scie(t)
      for (const v of this.vita.voli) {
        const w = (ALTO[v.che] || 30) * s, aria = v.che !== 'topo' && v.che !== 'gomitolo', entra = Math.min(1, v.t / 0.4, (v.vita - v.t) / 0.4)
        cella('vita', v.posa || 0, v.x, v.y, w, aria ? v.y + 900 : v.y, { alfa: Math.max(0, Math.min(1, entra)), ombra: !aria, ...(v.verso < 0 && { u0: ((v.posa % 4) + 1) / 4, u1: (v.posa % 4) / 4 }) })
      }
    }
    figure.sort((a, b) => a.z - b.z)
    const luci = [], k = p.t.k
    // Le luci dell'immagine stanno dove sta il pezzo che le mostra: quelle in fondo tornano col primo piano.
    for (const [lx, ly, lr, li, che] of p.t.dati.luci) {
      if (p.t.lungo && ly > p.t.dati.fine) continue
      const i = luci.length, f = this.fermo || che === 'luna' ? 1 : 1 + 0.1 * Math.sin(t * 9 + i * 2.1) + 0.07 * Math.sin(t * 23 + i * 5)
      luci.push({ x: lx * p.t.w, y: ly * p.t.h - p.t.via, r: lr * p.t.w * 1.5, i: li * f * (SCENE[tipo].fuori ? tono.lampade : 1), c: LUCE[che || 'lampada'] })
    }
    // Chi ti aspetta ha una luce sua, calda, che respira: si vede da lontano.
    const cerchi = [], cer = this.tex.get('cerchio')
    for (const a of this.attori.values()) if (a.d.stato === 'aspetta') {
      luci.unshift({ x: a.x, y: a.y - 30 * s, r: 88 * s, i: 0.95 + 0.4 * Math.sin(t * 4), c: [1, 0.7, 0.2] })
      if (!a.d.piccolo && !a.fuori) { const w = (a.posto.tipo === 'tavola' ? 178 : 126) * s, h = w * 0.46; cerchi.push({ tex: cer, x: a.posto.x - w / 2, y: a.posto.terra - 6 * s - h / 2, w, h, gira: this.fermo ? 0 : t * 0.3, c: [1, 0.62, 0.12], alfa: 0.5 + 0.22 * Math.sin(t * 4) }) }
    } else if (a.d.stato === 'errore') luci.unshift({ x: a.x, y: a.y - 30 * s, r: 74 * s, i: 0.8 + 0.4 * Math.sin(t * 7), c: [1, 0.2, 0.15] })
    for (const c of p.cerchi) {
      const a = this.attori.get(c.di)
      if (!a || a.esce) continue
      const w = c.w * 1.08, h = Math.max(c.h * 1.1, w * 0.4)
      cerchi.push({ tex: cer, x: c.x - w / 2, y: c.y - h / 2, w, h, gira: this.fermo ? 0 : t * 0.14 + (c.seme % 7), c: [1, 0.78, 0.4], alfa: ((SCENE[tipo].fuori ? 0.62 : 0.34) + 0.08 * Math.sin(t * 1.7 + (c.seme % 5))) * (this.filtro && this.filtro !== 'lavoro' ? 0.3 : 1) })
      luci.push({ x: c.x, y: c.y, r: w * 0.62, i: 0.34, c: [1, 0.76, 0.4] })
    }
    if (!this.fermo) for (const g of this.grani) {
      g.t += dt
      if (g.t > g.vita) this.grano(g)
      g.x += (g.vx + Math.sin(t + g.r * 9) * 4) * dt; g.y += g.vy * dt
      g.a = Math.sin((g.t / g.vita) * Math.PI) * (g.brace ? 0.9 : 0.34)
    }
    // La scena si apre quando ci sono il fondo, i banchi e tutti i gatti: niente sedie vuote. Se qualcosa tarda, si apre lo stesso.
    this.attesa ??= t
    if (!this.pronto && this.tex.get(p.strati[0].nome) && (t - this.attesa > 2.5 || (this.tex.get('banchi') && [...p.posti.values()].every(({ a }) => this.vestito(a))))) { this.pronto = true; this.radice.classList.add('g-pronto'); this.mosse() }
    this.m.disegna({
      fondi: p.strati.map((z) => ({ tex: foglio(z.nome), y: z.y, h: z.h, u0: z.specchio ? 1 : 0, u1: z.specchio ? 0 : 1, v0: z.v0, v1: z.v1, da: z.da, a: z.a, tono, onde: z.nome.endsWith('2') ? [] : p.t.dati.onde.filter((o) => o[1] + o[3] > z.v0 && o[1] - o[3] < z.v1).map(([ox, oy, rx, ry, che]) => { const [ax, ay, v, f] = ONDE[che]; return { dove: [ox * p.t.w, z.y + (oy - z.v0) * p.t.h, rx * p.t.w, ry * p.t.h], come: [ax * k, ay * k, v, f / k] } }) })),
      cerchi, figure, luci, grani: this.fermo ? [] : this.grani.concat(this.scia || [], this.vita.schizzi), vista, tempo: this.fermo ? 0 : t
    })
  }
}
/** Il colore dell'aria: dentro è sempre sera; in piazza segue l'ora vera. */
function tonoDi(tipo) {
  const s = SCENE[tipo], t = s.tono.slice()
  if (!s.fuori) return t
  const o = new Date(), h = o.getHours() + o.getMinutes() / 60
  const notte = h < 5 || h >= 20 ? 1 : h < 7 ? (7 - h) / 2 : h > 17 ? (h - 17) / 3 : 0
  const n = [0.6, 0.64, 0.95], r = t.map((v, i) => v + (n[i] - v) * notte)
  r.lampade = 0.4 + notte
  return r
}
