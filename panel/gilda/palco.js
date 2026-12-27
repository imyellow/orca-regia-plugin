// Il palco: dove sta ogni cosa, per qualunque larghezza. Funzioni pure, in pixel CSS.
// La scena è un posto solo, grande e aperto. Se servono più file di quante ne tiene l'immagine, il pavimento continua:
// sotto la parete di fondo si attaccano altri pezzi dello stesso posto (arte/<scena>-v2.webp), e in basso si richiude.
import { strade } from './strade.js'

/**
 * Le scene. Le misure sono frazioni dell'immagine: `campo` il pavimento libero ([y, da x, a x]), `su` dove comincia,
 * `fine` dove si può attaccare il seguito, `luoghi` dove si va a fare qualcosa, `onde` ciò che si muove, `luci`.
 */
export const SCENE = {
  taverna: {
    v: { campo: [[0.25,0.2,0.8],[0.32,0.15,0.85],[0.5,0.12,0.88],[0.74,0.1,0.9],[0.8,0.17,0.85],[0.88,0.3,0.62],[0.95,0.34,0.6]], su: 0.232, giu: 0.915, lato: 0.115, fine: 0.75, luoghi: [['fuoco', 0.43, 0.245], ['fuoco', 0.58, 0.245], ['banco', 0.7, 0.245], ['bacheca', 0.33, 0.25]], onde: [[0.505, 0.176, 0.042, 0.026, 'fiamma'], [0.17, 0.1, 0.03, 0.03, 'lume'], [0.83, 0.108, 0.03, 0.03, 'lume'], [0.31, 0.122, 0.025, 0.025, 'lume'], [0.045, 0.262, 0.03, 0.03, 'lume'], [0.965, 0.262, 0.03, 0.03, 'lume']], luci: [[0.505, 0.18, 0.4, 1, 'fuoco'], [0.165, 0.1, 0.16, 0.6], [0.315, 0.122, 0.14, 0.5], [0.41, 0.122, 0.14, 0.5], [0.6, 0.122, 0.14, 0.5], [0.83, 0.108, 0.16, 0.6], [0.045, 0.262, 0.2, 0.7], [0.905, 0.205, 0.18, 0.6], [0.965, 0.262, 0.2, 0.7]] },
    h: { campo: [[0.235,0.18,0.65],[0.28,0.18,0.82],[0.42,0.13,0.86],[0.6,0.09,0.92],[0.7,0.09,0.92],[0.77,0.2,0.84],[0.92,0.28,0.71]], su: 0.222, giu: 0.93, lato: 0.125, fine: 0.74, luoghi: [['fuoco', 0.45, 0.245], ['fuoco', 0.56, 0.245], ['banco', 0.7, 0.29], ['banco', 0.77, 0.295], ['bacheca', 0.34, 0.25]], onde: [[0.503, 0.15, 0.036, 0.036, 'fiamma'], [0.415, 0.08, 0.022, 0.09, 'stoffa'], [0.604, 0.08, 0.022, 0.09, 'stoffa'], [0.55, 0.065, 0.032, 0.06, 'foglie'], [0.097, 0.24, 0.02, 0.035, 'lume'], [0.93, 0.235, 0.02, 0.035, 'lume']], luci: [[0.503, 0.165, 0.3, 1, 'fuoco'], [0.097, 0.24, 0.14, 0.7], [0.262, 0.075, 0.12, 0.6], [0.456, 0.06, 0.1, 0.5], [0.655, 0.075, 0.12, 0.6], [0.93, 0.235, 0.14, 0.7], [0.684, 0.15, 0.09, 0.5], [0.846, 0.158, 0.09, 0.5]] },
    tono: [0.86, 0.79, 0.78], polvere: [1, 0.78, 0.45], porta: { v: [0.2, 0.235], h: [0.2, 0.24] }
  },
  piazza: {
    v: { campo: [[0.305,0.27,0.83],[0.38,0.17,0.87],[0.5,0.05,0.95],[0.72,0.05,0.95],[0.8,0.22,0.76],[0.86,0.32,0.6]], su: 0.29, giu: 0.84, lato: 0.1, fine: 0.7, luoghi: [['fiori', 0.27, 0.32], ['fiori', 0.8, 0.32], ['porta', 0.4, 0.31]], onde: [[0.5, 0.06, 0.5, 0.062, 'stoffa'], [0.13, 0.12, 0.13, 0.1, 'foglie'], [0.6, 0.11, 0.045, 0.1, 'foglie'], [0.18, 0.28, 0.06, 0.05, 'foglie'], [0.93, 0.34, 0.08, 0.06, 'foglie'], [0.2, 0.9, 0.25, 0.09, 'foglie']], luci: [[0.315, 0.232, 0.16, 0.7], [0.46, 0.23, 0.16, 0.7], [0.735, 0.235, 0.16, 0.7], [0.855, 0.235, 0.12, 0.5]] },
    h: { campo: [[0.29,0.2,0.8],[0.36,0.13,0.89],[0.5,0.07,0.94],[0.74,0.07,0.94],[0.82,0.16,0.85],[0.9,0.3,0.6]], su: 0.285, giu: 0.88, lato: 0.1, fine: 0.76, luoghi: [['fiori', 0.24, 0.31], ['fiori', 0.73, 0.31], ['porta', 0.3, 0.3], ['porta', 0.76, 0.31]], onde: [[0.5, 0.075, 0.5, 0.075, 'stoffa'], [0.06, 0.08, 0.1, 0.12, 'foglie'], [0.42, 0.13, 0.03, 0.13, 'foglie'], [0.66, 0.13, 0.03, 0.13, 'foglie'], [0.9, 0.15, 0.03, 0.15, 'foglie'], [0.94, 0.3, 0.06, 0.06, 'foglie']], luci: [[0.262, 0.215, 0.13, 0.7], [0.358, 0.205, 0.12, 0.6], [0.684, 0.165, 0.13, 0.7], [0.735, 0.2, 0.1, 0.5]] },
    tono: [0.98, 0.93, 0.88], polvere: [1, 0.86, 0.6], fuori: true, porta: { v: [0.38, 0.295], h: [0.29, 0.29] }
  },
  biblio: {
    v: { campo: [[0.275,0.2,0.8],[0.35,0.18,0.82],[0.5,0.13,0.88],[0.65,0.1,0.9],[0.83,0.13,0.87],[0.93,0.32,0.7]], su: 0.262, giu: 0.915, lato: 0.12, fine: 0.82, luoghi: [['cielo', 0.62, 0.29], ['mappamondo', 0.74, 0.3], ['scaffale', 0.36, 0.29]], onde: [[0.51, 0.13, 0.1, 0.1, 'luna'], [0.17, 0.18, 0.03, 0.03, 'lume'], [0.38, 0.16, 0.025, 0.025, 'lume'], [0.62, 0.16, 0.025, 0.025, 'lume'], [0.02, 0.48, 0.03, 0.03, 'lume'], [0.975, 0.48, 0.03, 0.03, 'lume']], luci: [[0.51, 0.12, 0.34, 0.9, 'luna'], [0.17, 0.18, 0.13, 0.5], [0.11, 0.225, 0.14, 0.5], [0.38, 0.16, 0.12, 0.5], [0.62, 0.16, 0.12, 0.5], [0.89, 0.225, 0.14, 0.5], [0.02, 0.48, 0.18, 0.6], [0.975, 0.48, 0.18, 0.6]] },
    h: { campo: [[0.315,0.24,0.68],[0.37,0.17,0.85],[0.5,0.13,0.87],[0.62,0.13,0.86],[0.76,0.12,0.87],[0.85,0.21,0.8],[0.94,0.28,0.73]], su: 0.3, giu: 0.92, lato: 0.13, fine: 0.84, luoghi: [['cielo', 0.66, 0.34], ['mappamondo', 0.77, 0.36], ['scaffale', 0.36, 0.34]], onde: [[0.528, 0.13, 0.07, 0.13, 'luna'], [0.155, 0.21, 0.02, 0.03, 'lume'], [0.422, 0.14, 0.018, 0.028, 'lume'], [0.63, 0.14, 0.018, 0.028, 'lume'], [0.105, 0.34, 0.02, 0.03, 'lume'], [0.905, 0.355, 0.02, 0.03, 'lume']], luci: [[0.528, 0.13, 0.26, 0.9, 'luna'], [0.155, 0.21, 0.1, 0.5], [0.422, 0.14, 0.09, 0.5], [0.63, 0.14, 0.09, 0.5], [0.105, 0.34, 0.12, 0.6], [0.905, 0.355, 0.12, 0.6], [0.027, 0.5, 0.13, 0.6], [0.972, 0.48, 0.13, 0.6]] },
    tono: [0.76, 0.79, 0.95], polvere: [0.6, 0.78, 1], porta: { v: [0.27, 0.27], h: [0.3, 0.33] }
  }
}
export const NOMI_SCENE = Object.keys(SCENE)
const DIM = { v: [1024, 1536], h: [1536, 1024] }

/** Il banco di ogni mestiere (cella di banchi.webp). */
export const BANCO = { codice: 0, ricerca: 1, server: 2, dati: 3, revisione: 4, prova: 5, rilascio: 6, riparo: 6, disegno: 7, testi: 8, soldi: 9, piano: 10, posta: 11, generico: 0 }

/** Il seguito del pavimento: quanto è lungo un pezzo, e quanto si sovrappone al precedente (frazioni della sua altezza). */
const SEGUE = { sfuma: 0.16, lati: [0.15, 0.85] }

/**
 * L'immagine a tutta larghezza, senza deformarla. `lungo`: non basta, il pavimento va continuato. `basso`: si taglia un
 * pezzo di parete in alto (`via` pixel), per far vedere subito chi c'è quando sopra la scena sta la bacheca.
 */
export function taglio(tipo, W, lungo = false, basso = false) {
  const v = W >= 620 ? 'h' : 'v', [iw, ih] = DIM[v], k = W / iw, dati = SCENE[tipo][v]
  return { tipo, v, k, iw, ih, w: W, h: ih * k, lungo, via: basso ? Math.round(dati.su * ih * k * 0.45) : 0, dati }
}
/** I pezzi da disegnare per una scena alta H: ognuno entra in dissolvenza (`da`…`a`) sopra quello prima. */
export function strati(t, H) { return pezzi(t, H + t.via).map((z) => ({ ...z, y: z.y - t.via, da: z.da - t.via, a: z.a - t.via })) }
function pezzi(t, H) {
  const f = t.dati.fine, v = [{ nome: `${t.tipo}-${t.v}`, y: 0, h: Math.min(H, t.h), v0: 0, v1: Math.min(1, H / t.h), da: -2, a: -1 }]
  if (!t.lungo || H <= t.h) return v
  const coda = (1 - f) * t.h, sf = SEGUE.sfuma * t.h
  // In basso torna il fondo della prima immagine: i barili e i fiori in primo piano chiudono la stanza.
  let y = f * t.h - sf * 0.6
  for (let i = 0; y < H - coda + sf * 0.6; i++) {
    v.push({ nome: `${t.tipo}-${t.v}2`, y, h: t.h, v0: 0, v1: 1, da: y, a: y + sf, specchio: i % 2 === 1 })
    y += t.h - sf
  }
  v[0].h = (f + SEGUE.sfuma) * t.h; v[0].v1 = f + SEGUE.sfuma
  v.push({ nome: `${t.tipo}-${t.v}`, y: H - coda, h: coda, v0: f, v1: 1, da: H - coda, a: H - coda + sf * 0.75 })
  return v
}

const dorme = (a) => a.stato === 'riposo'
const caso = (seme, n) => { const x = Math.imul((seme ^ (n * 0x9e3779b1)) >>> 0, 0x85ebca6b); return ((x ^ (x >>> 13)) >>> 0) / 4294967296 }
const semeDi = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0 }
const stringi = (v, a, b) => Math.max(a, Math.min(b, v))

/** Il pavimento libero all'altezza y: tra quali x si può stare senza finire su scaffali, banconi e botti. */
export function libero(t, y) {
  const c = t.dati.campo, f = (y + t.via) / t.h, W = t.w
  if (t.lungo && f > t.dati.fine) return [W * SEGUE.lati[0], W * SEGUE.lati[1]]
  let a = c[0], b = c[0]
  for (const p of c) { if (p[0] <= f) a = b = p; else { b = p; break } }
  const m = b[0] > a[0] ? (f - a[0]) / (b[0] - a[0]) : 0, x = (i) => (a[i] + (b[i] - a[i]) * m) * W
  return [Math.max(8, x(1)), Math.min(W - 8, x(2))]
}
function largoTra(t, y0, y1) {
  let a = 0, b = t.w
  for (let i = 0; i <= 4; i++) { const [l, r] = libero(t, y0 + ((y1 - y0) * i) / 4); a = Math.max(a, l); b = Math.min(b, r) }
  return [a, b]
}

/* ——— Quanto posto prende ognuno. Misure alla scala 1, dal piede del suo tavolo. ——— */
const GATTINO = { w: 70, h: 66 }, DOMANDA = 72
/** Un agente col suo tavolo e, davanti, i gattini che ha chiamato: `su` sopra il piede, `giu` sotto (targhetta e gattini). */
function unita(a, capo = false) {
  const n = a.piccoli?.length || 0, col = n < 5 ? n : n < 9 ? 4 : n < 16 ? 5 : 6, file = n ? Math.ceil(n / col) : 0
  return { a, capo, col, file, w: Math.max(capo ? 140 : 104, col * GATTINO.w + (n ? 16 : 0)), su: (capo ? 138 : 97) + (a.stato === 'aspetta' ? DOMANDA : 0), giu: 40 + (n ? file * GATTINO.h + 12 : 0) }
}
const somma = (v) => v.reduce((n, x) => n + x.w, 0)

/**
 * Una squadra vista dall'alto: chi l'ha mandata al centro, gli altri intorno. Dà le file, dall'alto in basso; in ognuna
 * le unità da sinistra a destra. `C` è la larghezza che c'è, `forma` quanti stanno ai lati e se qualcuno sta dietro.
 */
export function anello(capo, membri, C, forma) {
  const file = [], resto = membri.map((a) => unita(a)).sort((x, y) => Number(x.file > 0) - Number(y.file > 0))
  if (capo) {
    const c = unita(capo, true), sin = [], des = []
    let w = c.w
    // Ai lati va chi non ha gattini: la fila del capo resta bassa.
    while (resto.length && !resto[0].file && sin.length + des.length < forma.lati && w + resto[0].w <= C) { const u = resto.shift(); w += u.w; (sin.length > des.length ? des : sin).push(u) }
    // Uno solo di lato sta da una parte: si lascia dove il conto dei posti lo mette, purché non resti da solo nella squadra.
    file.push({ u: [...sin.reverse(), c, ...des], centro: true })
    if (forma.dietro && resto.length > 2) {
      const d = []
      let q = 0
      const max = Math.ceil(resto.filter((u) => !u.file).length / 2)
      while (d.length < max && !resto[0].file && q + resto[0].w <= C) { const u = resto.shift(); q += u.w; d.push(u) }
      if (d.length) file.unshift({ u: d, dietro: true })
    }
  }
  while (resto.length) {
    // File equilibrate: mai cinque sopra e uno solo sotto.
    const tot = somma(resto), righe = Math.ceil(tot / C), giusto = righe > 1 ? Math.min(C, (tot / righe) * 1.18) : C, f = []
    let q = 0
    while (resto.length && (!f.length || q + resto[0].w <= giusto)) { const u = resto.shift(); q += u.w; f.push(u) }
    file.push({ u: f })
  }
  let h = 0
  for (const f of file) { f.w = somma(f.u); f.su = Math.max(...f.u.map((u) => u.su)); f.giu = Math.max(...f.u.map((u) => u.giu)); f.y = h + f.su; h += f.su + f.giu + 6 }
  return { file, w: Math.max(150, ...file.map((f) => f.w)), h }
}

function prepara(gruppi) {
  const squadre = [], pausa = []
  for (const g of gruppi) {
    const svegli = g.attori.filter((a) => !dorme(a)), capoSveglio = g.capo && (!dorme(g.capo) || svegli.length || g.capo.piccoli?.length)
    if (!svegli.length && !capoSveglio) { for (const a of [g.capo, ...g.attori]) if (a) pausa.push({ a, g }); continue }
    // Chi dorme resta con la sua squadra se è piccola; se no va a sedersi con gli altri che riposano.
    const con = g.capo && g.attori.length <= 10 ? g.attori : svegli
    for (const a of g.attori) if (!con.includes(a)) pausa.push({ a, g })
    // Una squadra enorme si divide: il capo resta con la prima parte.
    for (let i = 0; i === 0 || i < con.length; i += 24) squadre.push({ g, capo: i ? null : g.capo || null, attori: con.slice(i, i + 24), parte: i })
  }
  return { squadre, pausa }
}

const TITOLO = 27, COPPIA = { w: 196, h: 112 }
/** Mette tutto in fila su una stanza larga W alla scala `s`: dice quanto è alta. */
function prova({ squadre, pausa, t, s, forma }) {
  const su = t.dati.su * t.h - t.via + 30 * s, file = []
  let y = su
  const c = squadre.slice(), p = pausa.slice()
  while (c.length) {
    // Il pavimento si stringe o si allarga scendendo: si rifà il conto sull'altezza che la fila occupa davvero.
    let [a, b] = largoTra(t, y + 60 * s, y + 260 * s), C = Math.max(208, (b - a) / s)
    let an = anello(c[0].capo, c[0].attori, C, forma);
    [a, b] = largoTra(t, y + 60 * s, y + (TITOLO + an.h) * s)
    if ((b - a) / s < C) { C = Math.max(208, (b - a) / s); an = anello(c[0].capo, c[0].attori, C, forma) }
    const fila = [{ q: c.shift(), an }]
    let usate = an.w, h = an.h
    for (let i = 0; i < c.length;) {
      const resto = C - usate - 28
      if (resto < 150) break
      const bn = anello(c[i].capo, c[i].attori, resto, forma)
      if (bn.w > resto || bn.h > h * 1.2) { i++; continue }
      fila.push({ q: c[i], an: bn }); usate += bn.w + 28; h = Math.max(h, bn.h); c.splice(i, 1)
    }
    h += TITOLO
    // Quel che avanza di lato è un angolo per chi riposa: niente mezzo pavimento vuoto.
    const col = p.length ? Math.floor((C - usate - 16) / COPPIA.w) : 0, giu = Math.floor(h / COPPIA.h)
    if (col > 0 && giu > 0) {
      const m = p.splice(0, Math.min(p.length, col * giu * 2)), colonne = Math.min(col, Math.ceil(m.length / 2))
      fila.push({ pausa: m, colonne, an: { w: colonne * COPPIA.w, h: Math.ceil(m.length / 2 / colonne) * COPPIA.h } }); usate += colonne * COPPIA.w + 16
    }
    file.push({ y, h: h * s, fila, usate }); y += h * s
  }
  while (p.length) {
    const h = COPPIA.h * s, [a, b] = largoTra(t, y + h * 0.4, y + h), n = Math.max(1, Math.floor((b - a) / (COPPIA.w * s)))
    const m = p.splice(0, n * 2), colonne = Math.ceil(m.length / 2)
    file.push({ y, h, fila: [{ pausa: m, colonne, an: { w: colonne * COPPIA.w, h: COPPIA.h } }], usate: colonne * COPPIA.w }); y += h
  }
  return { file, s, t, su, fondo: y }
}

const FORME = { stretto: [{ lati: 2, dietro: false }, { lati: 2, dietro: true }, { lati: 0, dietro: false }], largo: [{ lati: 4, dietro: false }, { lati: 6, dietro: false }, { lati: 2, dietro: false }, { lati: 2, dietro: true }] }
const ARREDO = { taverna: [7, 5, 6, 8, 5], piazza: [7, 6, 7, 5, 7], biblio: [10, 8, 10, 7, 8] }

/**
 * Dispone squadre e attori. `alt`: l'altezza visibile. Le figure crescono finché tutto si vede senza scorrere; se non ci
 * sta, restano a misura leggibile e il posto si allunga. `misura(attore, s, tipo)`: quanto è larga la sua targhetta per intero.
 */
export function disponi({ gruppi, W, alt = 700, prima = 'taverna', basso = false, misura = null, misuraCartello = null }) {
  W = Math.max(260, W)
  const pronti = prepara(gruppi), base = W < 360 ? 0.84 : 0.96, forme = W < 620 ? FORME.stretto : FORME.largo
  const breve = taglio(prima, W, false, basso), lunga = taglio(prima, W, true, basso), intera = breve.h - breve.via
  // Quanto serve sotto l'ultima fila: poco se l'immagine è tagliata, di più se si vedono i barili in primo piano.
  const altezza = (p) => p.fondo + (p.t.lungo ? 0.07 * p.t.h + 16 * p.s : 14 * p.s)
  const tenta = (s, forma) => { const p = prova({ ...pronti, t: breve, s, forma }); return altezza(p) <= intera && alt <= intera ? p : prova({ ...pronti, t: lunga, s, forma }) }
  let scelto = null
  for (let s = stringi(W / 460, base, 1.75); s > base - 0.09 && !scelto; s -= 0.04) for (const forma of forme) { const p = tenta(s, forma); if (altezza(p) <= alt + 1) { scelto = p; break } }
  if (!scelto) for (const s of [base, base * 0.92]) for (const forma of forme) { const p = tenta(s, forma); if (!scelto || altezza(p) < altezza(scelto) * 0.93) scelto = p }
  const { file, s, t, su } = scelto, H = Math.round(Math.max(alt, altezza(scelto))), scena = { tipo: prima, t, H, su }
  const posti = new Map(), arredi = [], cartelli = [], fili = [], cerchi = [], pieni = []
  const occupa = (x, y, w, h) => pieni.push([x - w / 2, y - h, x + w / 2, y])

  const siede = (m, cx, y, w, colonne) => {
    const coppie = Math.ceil(m.length / 2), giro = w / colonne
    m.forEach(({ a: at, g }, i) => {
      const n = Math.floor(i / 2), c = n % colonne, r = Math.floor(n / colonne), sm = semeDi(m[n * 2].a.chiave), qui = Math.min(colonne, coppie - r * colonne)
      const mx = cx + (c - (qui - 1) / 2) * giro + (caso(sm, 1) - 0.5) * Math.max(0, giro - COPPIA.w * s) * 0.7
      const terra = y + (r + 1) * COPPIA.h * s - 40 * s + (caso(sm, 2) - 0.5) * 10 * s, solo = m.length - n * 2 === 1
      if (!(i % 2)) { const tx = mx + (solo ? 32 * s : 0); arredi.push({ foglio: 'arredi', i: sm % 5 === 0 ? 5 : sm & 1, x: tx, y: terra + 10 * s, w: 58 * s }); occupa(tx, terra + 12 * s, 62 * s, 60 * s) }
      const x = mx + (solo ? -22 * s : (i % 2 ? 49 : -49) * s), sedia = [3, 9, 3, 4][Math.floor(caso(at.seme, 5) * 4)], yy = terra + (caso(at.seme, 3) - 0.5) * 8 * s
      arredi.push({ foglio: 'arredi', i: sedia, x, y: yy - 3 * s, w: (sedia === 4 ? 58 : sedia === 9 ? 52 : 32) * s, dietro: true, di: at.chiave })
      // `lato`: da che parte sta l'amico con cui divide il tavolino.
      posti.set(at.chiave, { x, y: yy, terra: yy + 6 * s, tipo: 'sedia', scena, g, a: at, targa: 4 * s, lato: solo ? 1 : i % 2 ? -1 : 1, tavolo: m[n * 2].a.chiave }); occupa(x, yy + 30 * s, 96 * s, 92 * s)
    })
  }
  const mette = (u, x, y, q) => {
    const a = u.a, sm = semeDi(q.g.id + q.parte)
    if (u.capo) {
      const w = 124 * s
      arredi.push({ foglio: 'tavole', i: sm % 3 === 0 ? 1 : sm % 3 === 1 ? 0 : 2, x, y, w, di: a.chiave })
      posti.set(a.chiave, { x, y: y - 47 * s, terra: y, tipo: 'tavola', scena, g: q.g, a, targa: 49 * s }); occupa(x, y + 38 * s, w, 170 * s)
    } else {
      arredi.push({ foglio: 'banchi', i: BANCO[a.mestiere] ?? 0, x, y, w: 86 * s, di: a.chiave })
      posti.set(a.chiave, { x, y: y - 15 * s, terra: y, tipo: 'banco', scena, g: q.g, a, targa: 17 * s }); occupa(x, y + 38 * s, 100 * s, 132 * s)
      if (q.capo) fili.push({ da: q.capo.chiave, a: a.chiave })
    }
    const pic = a.piccoli || []
    if (!pic.length) return
    // I gattini stanno in un cerchio di luce davanti a chi li ha chiamati, a file sfalsate.
    const gh = GATTINO.h * s, y0 = y + 38 * s, cw = (u.col * GATTINO.w + 22) * s
    cerchi.push({ di: a.chiave, x, y: y0 + (u.file * gh) / 2 + 3 * s, w: cw, h: u.file * gh + 6 * s, seme: a.seme })
    pic.forEach((m, i) => {
      const r = Math.floor(i / u.col), qui = Math.min(u.col, pic.length - r * u.col), passo = Math.min(GATTINO.w + (qui < 3 ? 8 : 0), (u.w - 6) / qui) * s
      const kx = x + (i % u.col - (qui - 1) / 2) * passo, ky = y0 + (r + 1) * gh - 17 * s + (caso(m.seme, 2) - 0.5) * 5 * s
      posti.set(m.chiave, { x: kx, y: ky, terra: ky + 2 * s, tipo: 'terra', scena, g: q.g, a: m, targa: 1 * s })
    })
    occupa(x, y0 + u.file * gh, cw, u.file * gh)
  }

  // Quel che avanza in altezza si divide: un po' sopra, il resto tra le file.
  const avanza = Math.max(0, H - altezza(scelto)), tra = Math.min(avanza / (file.length + 1), 54 * s), sopra = Math.min((avanza - tra * (file.length - 1)) * 0.36, 90 * s)
  file.forEach((r, ri) => {
    const y = r.y + sopra + tra * ri, [a, b] = largoTra(t, y + Math.min(60 * s, r.h * 0.4), y + r.h), largo = b - a
    const agio = Math.max(0, largo - r.usate * s), vuoto = agio / (r.fila.length + 1)
    // Con una squadra sola il posto è al centro, appena spostato; se sono di più, lo spazio si divide tra loro.
    let x = r.fila.length > 1 ? a + vuoto : a + agio / 2
    if (agio === 0) x = Math.max(4, Math.min((a + b) / 2 - (r.usate * s) / 2, W - 4 - r.usate * s))
    r.fila.forEach((f) => {
      const w = f.an.w * s
      let cx = x + w / 2
      x += w + (r.fila.length > 1 ? vuoto : 0) + (f.pausa ? 16 : 28) * s * (agio ? 0.5 : 1)
      if (f.pausa) {
        // Un tavolino solo per fila: si va a zig-zag, non in colonna.
        if (r.fila.length === 1 && f.colonne === 1) cx += (ri % 2 ? 1 : -1) * Math.max(0, Math.min(70 * s, (largo - w) / 2)) * 0.75
        const alto = f.an.h * s, largoQui = r.fila.length > 1 ? w : Math.min(largo, w * 1.35)
        return siede(f.pausa, cx, y + (r.h - alto) * 0.55, largoQui, f.colonne)
      }
      const { q, an } = f, sm = semeDi(q.g.id + q.parte), cima = y + Math.max(0, r.h - (an.h + TITOLO) * s) * (0.15 + caso(sm, 2) * 0.4)
      cartelli.push({ g: q.g, parte: q.parte, x: cx - w / 2, y: cima, w, n: q.attori.filter((m) => m.stato !== 'riposo' && m.stato !== 'finito').length + (q.capo && q.capo.stato === 'lavoro' ? 1 : 0) })
      occupa(cx, cima + 20 * s, w, 22 * s)
      an.file.forEach((fila, fi) => {
        const yf = cima + (TITOLO + fila.y) * s, [l, d] = libero(t, yf), manca = Math.max(0, (d - l) - fila.w * s)
        // Le file si aprono un poco a ventaglio; con una squadra di fianco ognuna resta nella sua corsia.
        const apri = r.fila.length > 1 ? Math.max(0, w - fila.w * s) : Math.min(manca, w * 0.3), passo = Math.min(apri / Math.max(1, fila.u.length), 30 * s)
        const totale = fila.w * s + passo * (fila.u.length - 1)
        let ux = cx - totale / 2
        // Il capo resta al centro della sua squadra, anche con un lato solo.
        if (fila.centro && fila.u.length % 2 === 0 && fila.w + 104 <= an.w) ux += (fila.u.length / 2 > fila.u.findIndex((u) => u.capo) ? 52 : -52) * s
        if (r.fila.length === 1) ux = stringi(ux, Math.max(4, Math.min(l, W - 4 - totale)), Math.max(4, d - totale))
        const meta = ux + totale / 2
        fila.u.forEach((u, i) => {
          const px = ux + (u.w * s) / 2, lontano = Math.min(1.6, Math.abs(px - meta) / (110 * s)), sm2 = u.a.seme
          ux += u.w * s + passo
          // Davanti chi sta all'estremo piega verso il capo; dietro, il contrario. E nessuno è allineato al millimetro.
          const arco = u.capo ? 0 : fila.dietro ? lontano * 5 : fila.centro ? 3 : -lontano * 5
          mette(u, px + (u.capo ? 0 : (caso(sm2, 1) - 0.5) * 7 * s), yf + (arco + (u.capo ? 0 : (caso(sm2, 2) - 0.5) * (fila.u.length > 1 ? 9 : 4))) * s, q)
        })
      })
    })
  })

  // Lungo i lati, un po' di roba vera: piante, casse, candelabri. Mai in mezzo alla sala, mai addosso a qualcuno.
  const idee = ARREDO[prima]
  for (let i = 0; i < 26; i++) {
    const yy = su + 40 * s + ((i >> 1) + caso(i + 5, 3) * 0.7) * 74 * s
    if (yy > H - 46 * s) break
    if (caso(i, 4) > (yy + t.via > t.dati.fine * t.h ? 0.3 : 0.55)) continue
    const [l, d] = libero(t, yy), w = [44, 40, 42, 40, 42][i % 5] * s, xx = i % 2 ? d - w * (0.35 + caso(i, 8) * 0.3) : l + w * (0.35 + caso(i, 7) * 0.3)
    const q = [xx - w / 2 - 6 * s, yy - w - 4 * s, xx + w / 2 + 6 * s, yy + 5 * s]
    if (pieni.some((z) => q[0] < z[2] && q[2] > z[0] && q[1] < z[3] && q[3] > z[1])) continue
    pieni.push(q); arredi.push({ foglio: 'arredi', i: idee[i % idee.length], x: xx, y: yy, w })
  }

  // Ogni targhetta prende la larghezza del suo nome, finché non tocca quella del vicino: lo spazio che a uno avanza va all'altro.
  const tutti = [...posti.values()], alta = (p) => (p.tipo === 'terra' ? 15 : 33) * s
  const solita = (p) => (p.tipo === 'tavola' ? 128 : p.tipo === 'terra' ? 84 : 104) * s
  for (const p of tutti) { p.intera = misura ? misura(p.a, s, p.tipo) : solita(p); p.vuole = Math.max(44 * s, Math.min(p.intera, 230 * s)) }
  for (const p of tutti) {
    let largo = p.vuole
    const y0 = p.y + p.targa, y1 = y0 + alta(p)
    for (const o of tutti) if (o !== p) {
      const q0 = o.y + o.targa, dx = Math.abs(o.x - p.x)
      if (y0 < q0 + alta(o) && q0 < y1) {
        const d = dx - 2 * s, parte = d * (p.tipo === o.tipo ? 1 : p.tipo === 'tavola' ? 1.12 : o.tipo === 'tavola' ? 0.88 : 1)
        largo = Math.min(largo, Math.max(44 * s, parte, 2 * d - o.vuole))
      }
      // Oltre la misura solita, mai addosso a un altro gatto o al suo tavolo.
      if (y0 < o.terra && o.y - (o.tipo === 'terra' ? 42 : 64) * s < y1) largo = Math.min(largo, Math.max(solita(p), 2 * (dx - (o.tipo === 'terra' ? 20 : 40) * s)))
    }
    const bordo = 2 * Math.min(p.x - 2, W - 2 - p.x)
    p.lw = Math.min(largo, bordo); p.lm = Math.min(p.intera, bordo)
    if (p.a.stato !== 'aspetta') continue
    // La pergamena: larga finché non tocca quella di un vicino che aspetta anche lui, e mai fuori dai bordi.
    let dw = 176 * (0.5 + 0.5 * s)
    for (const o of tutti) if (o !== p && o.a.stato === 'aspetta' && Math.abs(o.y - p.y) < 66 * s) dw = Math.min(dw, Math.max(84 * s, Math.abs(o.x - p.x) - 4))
    p.dw = dw; p.dx = Math.max(0, dw / 2 + 5 - p.x) - Math.max(0, p.x + dw / 2 + 5 - W)
  }
  // Anche il cartello di una squadra prende il posto che gli serve, finché ai lati non trova un gatto, una targhetta o un altro cartello.
  for (const c of cartelli) {
    c.intera = misuraCartello ? misuraCartello(c.g, c.n, s) : c.w
    const cx = c.x + c.w / 2, y1 = c.y + 20 * s
    let largo = Math.min(Math.max(c.intera, c.w), 2 * Math.min(cx - 4, W - 4 - cx))
    const urta = (x, mezza, ya, yb) => { if (ya < y1 && yb > c.y) largo = Math.min(largo, Math.max(c.w, 2 * (Math.abs(x - cx) - mezza - 3 * s))) }
    for (const o of cartelli) if (o !== c) urta(o.x + o.w / 2, Math.abs(o.x + o.w / 2 - cx) / 2, o.y, o.y + 20 * s)
    for (const q of tutti) { urta(q.x, 34 * s, q.y - 66 * s, q.terra); urta(q.x, q.lw / 2, q.y + q.targa, q.y + q.targa + alta(q)); if (q.dw) urta(q.x + q.dx, q.dw / 2, q.y - 146 * s, q.y - 60 * s) }
    c.x = cx - largo / 2; c.w = largo
  }
  const luoghi = t.dati.luoghi.map(([che, x, y]) => ({ che, x: x * W, y: y * t.h - t.via })), por = SCENE[prima].porta[t.v]
  const vie = strade({ W, H, s, limiti: (y) => libero(t, y), cima: Math.min(su, ...luoghi.map((l) => l.y - 4 * s)), posti: tutti, arredi, cerchi })
  for (const q of tutti) q.strade = vie
  return { H, s, W, t, scena, strade: vie, strati: strati(t, H), posti, arredi, cartelli, fili, cerchi, luoghi, porta: [por[0] * W, por[1] * t.h - t.via] }
}
