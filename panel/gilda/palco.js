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

const dorme = (a) => a.stato === 'riposo', finito = (a) => a.stato === 'finito'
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
/** `min`: quanto si stringono in due colonne quelli dei comandi, se non c'è altro posto. */
const GATTINO = { w: 70, h: 66, min: 48 }, DOMANDA = 72
/** I caratteri delle targhette, gli stessi di gilda.css (.g-nome), e quanto può essere largo un titolo (in caratteri interi). */
export const CORPO = { tavola: 11.5, banco: 10.5, sedia: 10.5, terra: 9.5 }
const TITOLO_MAX = 14.8, lettera = (s) => 0.6 + 0.4 * s
/** Quanto è alta una targhetta di un agente col titolo su `n` righe, più la riga del modello e del tempo. */
export const altaTarga = (tipo, n, s) => (tipo === 'terra' ? 15 * s : n > 1 ? CORPO[tipo] * lettera(s) * (n * 1.3 + 1.215) + 2 : 33 * s)
/** Quanto scende in più, alla scala 1, chi ha il titolo su due righe. */
const scende = (tipo, s) => Math.max(0, altaTarga(tipo, 2, s) - 33 * s) / s

/**
 * Le targhette prima di sapere dove vanno, misurate una volta alla scala 1: il titolo su una riga e il bordo intorno;
 * `due` è la larghezza del titolo su due righe (`null` per chi sta sempre su una: bot e gattini).
 */
function metro(gruppi, misura) {
  const m = new Map()
  if (misura) for (const g of gruppi) for (const a of [g.capo, ...g.attori]) if (a) {
    const tipo = a === g.capo ? 'tavola' : 'banco', v = misura(a, 1, tipo)
    m.set(a.chiave, typeof v === 'object' ? { nome: v.nome, bordo: v.bordo, due: v.nome > 60 ? v.spezza(TITOLO_MAX * CORPO[tipo]).w : null } : { nome: v - 16, bordo: 16, due: null })
  }
  return m
}
/** Un titolo che nel posto solito non sta su una riga, e non per una lettera o due (quelle le aggiusta il carattere, vedi teatro.js). */
const stretto = (x, solita, s) => Boolean(x) && x.due !== null && x.nome * lettera(s) + x.bordo > solita * s * 1.04

/** In quante colonne stanno `n` gattini, se c'è posto. */
const colonnePer = (n) => (n < 5 ? n : n < 9 ? 4 : n < 16 ? 5 : 6)
/**
 * Un agente col suo tavolo e, davanti, i gattini che ha chiamato: `su` sopra il piede, `giu` sotto (targhetta e gattini).
 * The kittens of background commands (`compiti`) do not count here: they get their room afterwards, see `accogli`.
 */
function unita(a, capo, { m, s }) {
  const tutti = a.piccoli || [], n = tutti.filter((k) => !k.comando).length, col = colonnePer(n), file = n ? Math.ceil(n / col) : 0
  // Un titolo lungo va su due righe: la targhetta (`tag`, quanto è larga) scende di più.
  const x = m.get(a.chiave), due = stretto(x, capo ? 128 : 104, s), piu = due ? scende(capo ? 'tavola' : 'banco', s) : 0
  // A un titolo corto, a cui manca poco per stare su una riga, si cerca prima quel poco. La riga sotto non conta: il tempo
  // che passa non deve spostare i tavoli.
  const larga = (v) => (v * lettera(s) + x.bordo) / s, tag = !x ? 0 : due && larga(x.nome) > (capo ? 160 : 130) ? larga(x.due) : larga(x.nome)
  return { a, capo, col, file, compiti: tutti.length > n, due, piu, tag, w: Math.max(capo ? 140 : 104, col * GATTINO.w + (n ? 16 : 0)), su: (capo ? 138 : 97) + (a.stato === 'aspetta' ? DOMANDA : 0), giu: 40 + piu + (n ? file * GATTINO.h + 12 : 0) }
}
/** Quanto si devono scostare due vicini perché le loro targhette ci stiano intere. Ai due capi della fila possono sporgere. */
const scosta = (a, b) => (a.due || b.due || a.tag > a.w || b.tag > b.w ? Math.max(0, (a.tag + b.tag) / 2 + 8 - (a.w + b.w) / 2) : 0)
const somma = (v) => v.reduce((n, x) => n + x.w, 0), comoda = (v) => v.reduce((n, x, i) => n + x.w + (i ? scosta(v[i - 1], x) : 0), 0)

/**
 * Una squadra vista dall'alto: chi l'ha mandata al centro, gli altri intorno. Dà le file, dall'alto in basso; in ognuna
 * le unità da sinistra a destra. `C` è la larghezza che c'è, `forma` quanti stanno ai lati e se qualcuno sta dietro.
 */
function anello(capo, membri, C, forma, come) {
  const file = [], larga = come.agio ? comoda : somma, resto = membri.map((a) => unita(a, false, come)).sort((x, y) => Number(x.file > 0) - Number(y.file > 0))
  if (capo) {
    const c = unita(capo, true, come), sin = [], des = []
    // Ai lati va chi non ha gattini: la fila del capo resta bassa.
    while (resto.length && !resto[0].file && sin.length + des.length < forma.lati && larga(sin.length > des.length ? [...sin.toReversed(), c, ...des, resto[0]] : [resto[0], ...sin.toReversed(), c, ...des]) <= C) (sin.length > des.length ? des : sin).push(resto.shift())
    // Uno solo di lato sta da una parte: si lascia dove il conto dei posti lo mette, purché non resti da solo nella squadra.
    file.push({ u: [...sin.reverse(), c, ...des], centro: true })
    if (forma.dietro && resto.length > 2) {
      const d = []
      const max = Math.ceil(resto.filter((u) => !u.file).length / 2)
      while (d.length < max && !resto[0].file && larga([...d, resto[0]]) <= C) d.push(resto.shift())
      if (d.length) file.unshift({ u: d, dietro: true })
    }
  }
  while (resto.length) {
    // File equilibrate: mai cinque sopra e uno solo sotto.
    const tot = larga(resto), righe = Math.ceil(tot / C), coppia = come.agio ? larga(resto.slice(0, 2)) : 0, giusto = righe > 1 ? Math.min(C, Math.max((tot / righe) * 1.18, coppia)) : C, f = []
    while (resto.length && (!f.length || larga([...f, resto[0]]) <= giusto)) f.push(resto.shift())
    file.push({ u: f })
  }
  let h = 0
  for (const f of file) { f.w = larga(f.u); f.su = Math.max(...f.u.map((u) => u.su)); f.giu = Math.max(...f.u.map((u) => u.giu)); f.y = h + f.su; h += f.su + f.giu + 6 }
  return { file, w: Math.max(150, ...file.map((f) => f.w)), h }
}

function prepara(gruppi) {
  const squadre = [], pausa = []
  for (const g of gruppi) {
    // Who still has kittens at work stays at a desk with them: an armchair has no room for a circle.
    const svegli = g.attori.filter((a) => !dorme(a) || a.piccoli?.length), capoSveglio = g.capo && (!dorme(g.capo) || g.tiene || svegli.length || g.capo.piccoli?.length)
    if (!svegli.length && !capoSveglio) { for (const a of [g.capo, ...g.attori]) if (a) pausa.push({ a, g }); continue }
    // Chi dorme resta con la sua squadra se è piccola; se no va a sedersi con gli altri che riposano.
    let con = g.capo && g.attori.length <= 10 ? g.attori : svegli
    for (const a of g.attori) if (!con.includes(a)) pausa.push({ a, g })
    // Una squadra enorme si divide: il capo resta con la prima parte, e con lui chi non ha finito.
    if (con.length > 24) con = [...con.filter((a) => !finito(a)), ...con.filter(finito)]
    for (let i = 0; i === 0 || i < con.length; i += 24) squadre.push({ g, capo: i ? null : g.capo || null, attori: con.slice(i, i + 24), parte: i })
  }
  return { squadre, pausa }
}

const TITOLO = 27, COPPIA = { w: 196, h: 112 }
/** Chi riposa con un titolo lungo abbassa la targhetta: tutti i tavolini si distanziano uguale. */
const giuSedie = (pausa, m, s) => (pausa.some(({ a }) => stretto(m.get(a.chiave), 98, s)) ? scende('sedia', s) : 0)
/** Mette tutto in fila su una stanza larga W alla scala `s`: dice quanto è alta. */
function prova({ squadre, pausa, t, s, forma, m, agio }) {
  const come = { m, s, agio }
  const piu = giuSedie(pausa, m, s), coppiaH = COPPIA.h + piu
  const su = t.dati.su * t.h - t.via + 30 * s, file = []
  let y = su
  const c = squadre.slice(), p = pausa.slice()
  while (c.length) {
    // Il pavimento si stringe o si allarga scendendo: si rifà il conto sull'altezza che la fila occupa davvero.
    let [a, b] = largoTra(t, y + 60 * s, y + 260 * s), C = Math.max(208, (b - a) / s)
    let an = anello(c[0].capo, c[0].attori, C, forma, come);
    [a, b] = largoTra(t, y + 60 * s, y + (TITOLO + an.h) * s)
    if ((b - a) / s < C) { C = Math.max(208, (b - a) / s); an = anello(c[0].capo, c[0].attori, C, forma, come) }
    const fila = [{ q: c.shift(), an }]
    let usate = an.w, h = an.h
    for (let i = 0; i < c.length;) {
      const resto = C - usate - 28
      if (resto < 150) break
      const bn = anello(c[i].capo, c[i].attori, resto, forma, come)
      if (bn.w > resto || bn.h > h * 1.2) { i++; continue }
      fila.push({ q: c[i], an: bn }); usate += bn.w + 28; h = Math.max(h, bn.h); c.splice(i, 1)
    }
    h += TITOLO
    // Quel che avanza di lato è un angolo per chi riposa: niente mezzo pavimento vuoto.
    const col = p.length ? Math.floor((C - usate - 16) / COPPIA.w) : 0, giu = Math.floor(h / coppiaH)
    if (col > 0 && giu > 0) {
      const m = p.splice(0, Math.min(p.length, col * giu * 2)), colonne = Math.min(col, Math.ceil(m.length / 2))
      fila.push({ pausa: m, colonne, an: { w: colonne * COPPIA.w, h: Math.ceil(m.length / 2 / colonne) * coppiaH } }); usate += colonne * COPPIA.w + 16
    }
    file.push({ y, h: h * s, fila, usate, C }); y += h * s
  }
  while (p.length) {
    const h = coppiaH * s, [a, b] = largoTra(t, y + h * 0.4, y + h), n = Math.max(1, Math.floor((b - a) / (COPPIA.w * s)))
    const m = p.splice(0, n * 2), colonne = Math.ceil(m.length / 2)
    file.push({ y, h, fila: [{ pausa: m, colonne, an: { w: colonne * COPPIA.w, h: coppiaH } }], usate: colonne * COPPIA.w }); y += h
  }
  return { file, s, t, su, fondo: y, piu, coppiaH, agio }
}

/**
 * Fin dove può allargarsi, tra `l` e `d`, il cerchio di ognuno in una fila: fino a metà strada dal vicino che ne ha uno
 * anche lui, e mai meno del suo posto. Chi non ne ha non conta: sotto la sua targhetta il pavimento è libero.
 */
function spazi(u, xs, l, d, s) {
  const chi = u.flatMap((x, i) => (x.file || x.compiti ? [i] : [])), mezzo = (i) => (u[i].w / 2) * s
  const confine = (i, j) => stringi((xs[i] + xs[j]) / 2, xs[i] + mezzo(i), xs[j] - mezzo(j))
  const v = new Map(chi.map((i, n) => [i, [Math.min(n ? confine(chi[n - 1], i) : l, xs[i] - mezzo(i)), Math.max(n < chi.length - 1 ? confine(i, chi[n + 1]) : d, xs[i] + mezzo(i))]]))
  return u.map((_, i) => v.get(i))
}
/**
 * Room for the kittens of background commands. Commands come and go all the time, so the seats are given as if there were
 * none (`p`): nobody changes squad, row or neighbour for one that starts or ends. Their kittens take the free floor in
 * front of whoever started them, also under the neighbours' desks, and only the rows below move down.
 * `conta`: which kittens are given room.
 */
function accogli(p, { s, t, m, conta }) {
  const come = { m, s }, larga = p.agio ? comoda : somma
  const piu = giuSedie(p.file.flatMap((r) => r.fila.flatMap((f) => f.pausa || [])), m, s), coppiaH = COPPIA.h + piu, su = t.dati.su * t.h - t.via + 30 * s
  let y = su
  const file = p.file.map((r) => {
    const fila = r.fila.map((f) => {
      if (f.pausa) return { ...f, an: { w: f.an.w, h: Math.ceil(f.pausa.length / 2 / f.colonne) * coppiaH } }
      const file = f.an.file.map((q) => { const u = q.u.map((x) => unita(x.a, x.capo, come)); return { ...q, u, w: larga(u) } })
      return { ...f, an: { file, w: Math.max(150, ...file.map((q) => q.w)) } }
    })
    const usate = fila.reduce((n, f, i) => n + f.an.w + (i ? (f.pausa ? 16 : 28) : 0), 0), [a, b] = largoTra(t, y + 60 * s, y + (r.h / p.s) * s), C = Math.max(208, (b - a) / s)
    for (const { an, pausa } of fila) if (!pausa) {
      const corsia = fila.length > 1 ? an.w + Math.max(0, C - usate) / (fila.length + 1) : Math.max(C, an.w)
      let h = 0
      for (const q of an.file) {
        let x = -somma(q.u) / 2
        const posti = spazi(q.u, q.u.map((u) => { x += u.w; return x - u.w / 2 }), -corsia / 2, corsia / 2, 1), sotto = Math.max(...q.u.map((u) => u.piu))
        q.u.forEach((u, i) => {
          const n = u.compiti ? u.a.piccoli.filter(conta).length : 0
          if (!n) return
          const w = posti[i][1] - posti[i][0]
          u.col = Math.min(colonnePer(n), Math.max(1, Math.floor((w - 22) / GATTINO.w), Math.min(2, Math.floor((w - 6) / GATTINO.min))))
          u.file = Math.ceil(n / u.col); u.sotto = sotto + 2; u.giu = 40 + u.sotto + u.file * GATTINO.h + 12
        })
        q.su = Math.max(...q.u.map((u) => u.su)); q.giu = Math.max(...q.u.map((u) => u.giu)); q.y = h + q.su; h += q.su + q.giu + 6
      }
      an.h = h
    }
    const h = (Math.max(...fila.map((f) => f.an.h + (f.pausa ? 0 : TITOLO)))) * s, qui = { y, h, fila, usate, C }
    y += h
    return qui
  })
  return { file, s, t, su, fondo: y, piu, coppiaH, agio: p.agio }
}

/** Quanto è alto un cartello, alla scala 1: una riga, o due. */
const CARTELLO = { una: 20, due: 34 }
/**
 * Il posto dei cartelli. Ognuno chiede quel che gli serve per il titolo intero e sta al centro della sua squadra; se il
 * vicino di fila, un gatto o un muro lo tocca si sposta di lato, senza lasciare la squadra. Se non basta va su due righe:
 * prima il conto sotto il titolo, poi il titolo spezzato. Solo quando non c'è altro il titolo si taglia (`tronco`).
 * `misura(gruppo, n, s)`: `{ una, sotto, due, spezza(w) }`, le larghezze delle tre forme (teatro.js); o un numero solo.
 */
function appendi(cartelli, { s, W, tutti, alta, misura }) {
  const GIOCO = 4 * s, righe = new Map()
  for (const c of cartelli) {
    const v = misura ? misura(c.g, c.n, s) : c.w, cx = c.x + c.w / 2
    // Sopra i gatti della sua squadra il cartello ha già il suo posto; per il resto si ferma prima di quel che trova.
    const libero = (h) => {
      let a = 4, b = W - 4
      for (const q of tutti) {
        const suo = q.g === c.g ? c.w / 2 : 0
        const urta = (x, mezza, ya, yb) => { if (ya < c.y + h && yb > c.y) { if (x < cx) a = Math.max(a, Math.min(x + mezza + 3 * s, cx - suo)); else b = Math.min(b, Math.max(x - mezza - 3 * s, cx + suo)) } }
        const [m, su] = q.tipo === 'tavola' ? [48, 84] : q.tipo === 'banco' ? [44, 76] : q.tipo === 'terra' ? [28, 50] : [34, 66]
        urta(q.x, m * s, q.y - su * s, q.y)
        if (q.tipo === 'tavola' || q.tipo === 'banco') urta(q.x, (q.tipo === 'tavola' ? 62 : 43) * s, q.y, q.terra)
        urta(q.x, q.lw / 2, q.y + q.targa, q.y + q.targa + alta(q))
        if (q.dw) urta(q.x + q.dx, q.dw / 2, q.y - 146 * s, q.y - 60 * s)
      }
      return [a, b]
    }
    const x = { c, cx, corsia: c.w / 2, k: 0, forme: typeof v === 'number' ? [v] : [v.una, v.sotto, v.due], v, limiti: [libero(CARTELLO.una * s), libero(CARTELLO.due * s)] }
    x.w = x.forme[0]
    righe.has(c.fila) ? righe.get(c.fila).push(x) : righe.set(c.fila, [x])
  }
  for (const r of righe.values()) {
    r.sort((p, q) => p.cx - q.cx)
    // Da sinistra e da destra: i due modi di farci stare tutti; a metà strada nessuno si sposta più del vicino. `null`: non ci stanno.
    const metti = () => {
      const lo = [], hi = [], sin = [], des = [], n = r.length
      const lim = (x) => { const [a, b] = x.limiti[x.k ? 1 : 0], d = x.cx - x.w / 2, m = Math.min(x.w / 4, x.corsia * 0.75); return [Math.max(a, d - m), Math.min(b - x.w, d + m), d] }
      for (let i = 0; i < n; i++) lo[i] = Math.max(lim(r[i])[0], i ? lo[i - 1] + r[i - 1].w + GIOCO : -Infinity)
      for (let i = n - 1; i >= 0; i--) { hi[i] = Math.min(lim(r[i])[1], i < n - 1 ? hi[i + 1] - GIOCO - r[i].w : Infinity); if (lo[i] > hi[i] + 0.01) return null }
      for (let i = 0; i < n; i++) sin[i] = Math.min(hi[i], Math.max(lim(r[i])[2], lo[i], i ? sin[i - 1] + r[i - 1].w + GIOCO : lo[i]))
      for (let i = n - 1; i >= 0; i--) des[i] = Math.max(lo[i], Math.min(lim(r[i])[2], hi[i], i < n - 1 ? des[i + 1] - GIOCO - r[i].w : hi[i]))
      return sin.map((x, i) => (x + des[i]) / 2)
    }
    const prende = (x, k) => { x.k = k; x.w = x.forme[k] }
    const piu = (x) => x.forme.findIndex((w, k) => k > x.k && w < x.w)
    let p
    while (!(p = metti())) {
      const x = r.filter((x) => piu(x) > 0).sort((a, b) => b.w - a.w)[0]
      if (!x) break
      prende(x, piu(x))
    }
    if (p) for (const x of r) {
      // Chi era il più largo non è sempre chi dava fastidio: chi può torna a una riga.
      const k = x.k
      for (let prova = 0; prova < k; prova++) { prende(x, prova); const q = metti(); if (q) { p = q; break } prende(x, k) }
    } else {
      // Nessuna forma basta: si accorciano i più larghi, tutti alla stessa misura.
      const intere = r.map((x) => x.w), stringe = (max) => r.forEach((x, i) => { x.w = Math.min(intere[i], max) })
      let a = 60 * s, b = Math.max(...intere)
      for (let i = 0; i < 12; i++) { const m = (a + b) / 2; stringe(m); if (metti()) a = m; else b = m }
      stringe(a); p = metti() || r.map((x) => x.cx - x.w / 2)
      r.forEach((x, i) => { if (x.w < intere[i]) x.k = 2 })
    }
    r.forEach((x, i) => {
      const { c, v, k } = x
      const d = k === 2 && v.spezza ? v.spezza(x.w) : null
      Object.assign(c, { x: p[i], w: x.w, righe: k === 1 ? { righe: [v.nome, ''], unione: '' } : d, tronco: Boolean(d?.tronco) })
    })
  }
}

const FORME = { stretto: [{ lati: 2, dietro: false }, { lati: 2, dietro: true }, { lati: 0, dietro: false }], largo: [{ lati: 4, dietro: false }, { lati: 6, dietro: false }, { lati: 2, dietro: false }, { lati: 2, dietro: true }] }
const ARREDO = { taverna: [7, 5, 6, 8, 5], piazza: [7, 6, 7, 5, 7], biblio: [10, 8, 10, 7, 8] }

/**
 * Dispone squadre e attori. `alt`: l'altezza visibile. Le figure crescono finché tutto si vede senza scorrere; se non ci
 * sta, restano a misura leggibile e il posto si allunga. `misura(attore, s, tipo)`: quanto è larga la sua targhetta per intero;
 * di chi può avere il titolo su due righe dà invece `{ nome, sotto, bordo, intera, spezza(max) }` (vedi righe.js).
 */
export function disponi({ gruppi, W, alt = 700, prima = 'taverna', basso = false, misura = null, misuraCartello = null }) {
  W = Math.max(260, W)
  const pronti = { ...prepara(gruppi), m: metro(gruppi, misura) }, base = W < 360 ? 0.84 : 0.96, forme = W < 620 ? FORME.stretto : FORME.largo
  const breve = taglio(prima, W, false, basso), lunga = taglio(prima, W, true, basso), intera = breve.h - breve.via
  // Quanto serve sotto l'ultima fila: poco se l'immagine è tagliata, di più se si vedono i barili in primo piano.
  const altezza = (p) => p.fondo + (p.t.lungo ? 0.07 * p.t.h + 16 * p.s : 14 * p.s)
  const tenta = (s, forma, agio) => { const p = prova({ ...pronti, t: breve, s, forma, agio }); return altezza(p) <= intera && alt <= intera ? p : prova({ ...pronti, t: lunga, s, forma, agio }) }
  const cerca = (agio, minima) => { for (let s = stringi(W / 460, base, 1.75); s > minima; s -= 0.04) for (const forma of forme) { const p = tenta(s, forma, agio); if (altezza(p) <= alt + 1) return p } }
  const bassa = (agio, scale) => { let v = null; for (const s of scale) for (const forma of forme) { const p = tenta(s, forma, agio); if (!v || altezza(p) < altezza(v) * 0.93) v = p } return v }
  // Quante file, su cento, non hanno posto per i loro titoli: solo se ce n'è si danno posti più larghi, e solo se costa poco
  // (gatti appena più piccoli, o una sala un po' più lunga: al massimo un quinto, meno se le file strette sono poche).
  const strette = (p) => { const v = p.file.flatMap((r) => r.fila.flatMap((q) => (q.an.file || []).map((f) => comoda(f.u) > (r.fila.length > 1 ? q.an.w : r.C) + 1))); return v.filter(Boolean).length / Math.max(1, v.length) }
  let scelto = cerca(false, base - 0.09)
  if (scelto) scelto = (strette(scelto) && cerca(true, Math.max(base - 0.09, scelto.s - 0.09))) || scelto
  else {
    scelto = bassa(false, [base, base * 0.92])
    const q = strette(scelto), p = q && bassa(true, [scelto.s]), h = altezza(scelto)
    if (p && altezza(p) <= (h > alt + 1 ? h * (1 + Math.min(0.2, q * 0.6)) : alt + 1)) scelto = p
  }
  if (pronti.squadre.some((q) => [q.capo, ...q.attori].some((a) => a?.piccoli?.some((k) => k.comando)))) {
    // The figures get a little smaller while that shows everybody, as for anything else that takes room; if not, the hall gets
    // longer. For a command just started (`fresco`) nobody changes size: many last seconds, and the whole hall would shrink and grow.
    const con = (s, conta) => { const p = accogli(scelto, { s, t: breve, m: pronti.m, conta }); return altezza(p) <= intera && alt <= intera ? p : accogli(scelto, { s, t: lunga, m: pronti.m, conta }) }
    let s = scelto.s
    const minima = Math.min(s, base - 0.09) - 0.001, sta = () => altezza(con(s, (k) => !k.fresco)) <= alt + 1
    while (s > minima && !sta()) s -= 0.04
    scelto = con(s > minima ? s : Math.min(scelto.s, base), () => true)
  }
  const { file, s, t, su, piu: piuGiu, coppiaH } = scelto, H = Math.round(Math.max(alt, altezza(scelto))), scena = { tipo: prima, t, H, su }
  const posti = new Map(), arredi = [], cartelli = [], fili = [], cerchi = [], pieni = []
  const occupa = (x, y, w, h) => pieni.push([x - w / 2, y - h, x + w / 2, y])

  const siede = (m, cx, y, w, colonne) => {
    const coppie = Math.ceil(m.length / 2), giro = w / colonne
    m.forEach(({ a: at, g }, i) => {
      const n = Math.floor(i / 2), c = n % colonne, r = Math.floor(n / colonne), sm = semeDi(m[n * 2].a.chiave), qui = Math.min(colonne, coppie - r * colonne)
      const mx = cx + (c - (qui - 1) / 2) * giro + (caso(sm, 1) - 0.5) * Math.max(0, giro - COPPIA.w * s) * 0.7
      const terra = y + (r + 1) * coppiaH * s - (40 + piuGiu) * s + (caso(sm, 2) - 0.5) * 10 * s, solo = m.length - n * 2 === 1
      if (!(i % 2)) { const tx = mx + (solo ? 32 * s : 0); arredi.push({ foglio: 'arredi', i: sm % 5 === 0 ? 5 : sm & 1, x: tx, y: terra + 10 * s, w: 58 * s }); occupa(tx, terra + 12 * s, 62 * s, 60 * s) }
      const x = mx + (solo ? -22 * s : (i % 2 ? 49 : -49) * s), sedia = [3, 9, 3, 4][Math.floor(caso(at.seme, 5) * 4)], yy = terra + (caso(at.seme, 3) - 0.5) * 8 * s
      arredi.push({ foglio: 'arredi', i: sedia, x, y: yy - 3 * s, w: (sedia === 4 ? 58 : sedia === 9 ? 52 : 32) * s, dietro: true, di: at.chiave })
      // `lato`: da che parte sta l'amico con cui divide il tavolino.
      posti.set(at.chiave, { x, y: yy, terra: yy + 6 * s, tipo: 'sedia', scena, g, a: at, targa: 4 * s, due: stretto(pronti.m.get(at.chiave), 98, s), lato: solo ? 1 : i % 2 ? -1 : 1, tavolo: m[n * 2].a.chiave }); occupa(x, yy + 30 * s, 96 * s, 92 * s)
    })
  }
  /** `giro`: where the circle of whoever has background commands goes, `[from, to, height]`; for the others it is right in front. */
  const mette = (u, x, y, q, giro) => {
    const a = u.a, sm = semeDi(q.g.id + q.parte)
    if (u.capo) {
      const w = 124 * s
      arredi.push({ foglio: 'tavole', i: sm % 3 === 0 ? 1 : sm % 3 === 1 ? 0 : 2, x, y, w, di: a.chiave })
      posti.set(a.chiave, { x, y: y - 47 * s, terra: y, tipo: 'tavola', scena, g: q.g, a, targa: 49 * s, due: u.due }); occupa(x, y + (38 + u.piu) * s, w, (170 + u.piu) * s)
    } else {
      arredi.push({ foglio: 'banchi', i: BANCO[a.mestiere] ?? 0, x, y, w: 86 * s, di: a.chiave })
      posti.set(a.chiave, { x, y: y - 15 * s, terra: y, tipo: 'banco', scena, g: q.g, a, targa: 17 * s, due: u.due }); occupa(x, y + (38 + u.piu) * s, 100 * s, (132 + u.piu) * s)
      if (q.capo) fili.push({ da: q.capo.chiave, a: a.chiave })
    }
    const pic = a.piccoli || []
    if (!pic.length) return
    // I gattini stanno in un cerchio di luce davanti a chi li ha chiamati, a file sfalsate.
    const gh = GATTINO.h * s, y0 = giro ? giro[2] : y + (38 + u.piu) * s, cw = giro ? Math.min((u.col * GATTINO.w + 22) * s, giro[1] - giro[0]) : (u.col * GATTINO.w + 22) * s, cx = giro ? stringi(x, giro[0] + cw / 2, giro[1] - cw / 2) : x
    cerchi.push({ di: a.chiave, x: cx, y: y0 + (u.file * gh) / 2 + 3 * s, w: cw, h: u.file * gh + 6 * s, seme: a.seme })
    pic.forEach((m, i) => {
      const r = Math.floor(i / u.col), qui = Math.min(u.col, pic.length - r * u.col), passo = giro ? Math.min(GATTINO.w * s, (cw - 6 * s) / u.col) : Math.min(GATTINO.w + (qui < 3 ? 8 : 0), (u.w - 6) / qui) * s
      const kx = cx + (i % u.col - (qui - 1) / 2) * passo, ky = y0 + (r + 1) * gh - 17 * s + (caso(m.seme, 2) - 0.5) * 5 * s
      posti.set(m.chiave, { x: kx, y: ky, terra: ky + 2 * s, tipo: 'terra', scena, g: q.g, a: m, targa: 1 * s })
    })
    occupa(cx, y0 + u.file * gh, cw, u.file * gh)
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
      cartelli.push({ g: q.g, parte: q.parte, fila: ri, x: cx - w / 2, y: cima, w, n: q.attori.filter((m) => m.stato !== 'riposo' && m.stato !== 'finito').length + (q.capo && q.capo.stato === 'lavoro' ? 1 : 0) })
      occupa(cx, cima + 20 * s, w, 22 * s)
      an.file.forEach((fila, fi) => {
        const yf = cima + (TITOLO + fila.y) * s, [l, d] = libero(t, yf), manca = Math.max(0, (d - l) - fila.w * s)
        // Le file si aprono un poco a ventaglio; con una squadra di fianco ognuna resta nella sua corsia.
        const apri = r.fila.length > 1 ? Math.max(0, w - fila.w * s) : Math.min(manca, w * 0.3), passo = Math.min(apri / Math.max(1, fila.u.length), 30 * s)
        // Chi ha una targhetta larga si scosta dal vicino, fin dove c'è pavimento.
        const base = somma(fila.u) * s, largo1 = r.fila.length > 1 ? w : d - l, vuoti = fila.u.slice(1).map((u, i) => Math.max(passo, scosta(fila.u[i], u) * s)), chiesti = vuoti.reduce((n, x) => n + x, 0)
        const quota = chiesti > passo * vuoti.length + 0.01 ? Math.min(1, Math.max(0, largo1 - base) / chiesti) : 1
        const totale = base + chiesti * quota
        let ux = cx - totale / 2
        // Il capo resta al centro della sua squadra, anche con un lato solo.
        if (fila.centro && fila.u.length % 2 === 0 && fila.w + 104 <= an.w) ux += (fila.u.length / 2 > fila.u.findIndex((u) => u.capo) ? 52 : -52) * s
        if (r.fila.length === 1) ux = stringi(ux, Math.max(4, Math.min(l, W - 4 - totale)), Math.max(4, d - totale))
        const meta = ux + totale / 2, dove = []
        fila.u.forEach((u, i) => {
          const px = ux + (u.w * s) / 2, lontano = Math.min(1.6, Math.abs(px - meta) / (110 * s)), sm2 = u.a.seme
          ux += u.w * s + (vuoti[i] ?? 0) * quota
          // Davanti chi sta all'estremo piega verso il capo; dietro, il contrario. E nessuno è allineato al millimetro.
          const arco = u.capo ? 0 : fila.dietro ? lontano * 5 : fila.centro ? 3 : -lontano * 5
          dove.push([px + (u.capo ? 0 : (caso(sm2, 1) - 0.5) * 7 * s), yf + (arco + (u.capo ? 0 : (caso(sm2, 2) - 0.5) * (fila.u.length > 1 ? 9 : 4))) * s])
        })
        // The circles come after the desks: each one takes the free floor between its neighbours, inside the lane of its squad.
        const giu = Math.max(...fila.u.map((u) => (u.compiti ? u.file * GATTINO.h : 0))), y0 = yf + 40 * s, corsia = w / 2 + (r.fila.length > 1 ? vuoto / 2 : W)
        const [fl, fd] = giu ? largoTra(t, y0, y0 + giu * s) : [0, 0], posto = giu ? spazi(fila.u, dove.map((p) => p[0]), Math.max(fl, cx - corsia), Math.min(fd, cx + corsia), s) : []
        fila.u.forEach((u, i) => mette(u, ...dove[i], q, u.compiti ? [...posto[i], y0 + u.sotto * s] : null))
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

  const tutti = [...posti.values()], alta = (p) => altaTarga(p.tipo, p.due ? 2 : 1, s), mezzo = (p) => 2 * Math.min(p.x - 2, W - 2 - p.x)
  // La pergamena di chi aspetta: larga finché non tocca quella di un vicino che aspetta anche lui, e mai fuori dai bordi.
  for (const p of tutti) if (p.a.stato === 'aspetta') {
    let dw = 176 * (0.5 + 0.5 * s)
    for (const o of tutti) if (o !== p && o.a.stato === 'aspetta' && Math.abs(o.y - p.y) < 66 * s) dw = Math.min(dw, Math.max(84 * s, Math.abs(o.x - p.x) - 4))
    // Con la targhetta di una squadra di fianco si fa a metà.
    for (const o of tutti) if (o !== p && o.tipo !== 'terra' && o.y + o.targa < p.y - 80 * s && o.y + o.targa + alta(o) > p.y - 150 * s) dw = Math.min(dw, Math.max(84 * s, 2 * (Math.abs(o.x - p.x) - 52 * s)))
    p.dw = dw; p.dx = Math.max(0, dw / 2 + 5 - p.x) - Math.max(0, p.x + dw / 2 + 5 - W)
  }
  // Ogni targhetta prende la larghezza che le serve, finché non tocca quella del vicino: lo spazio che a uno avanza va all'altro.
  const solita = (p) => (p.tipo === 'tavola' ? 128 : p.tipo === 'terra' ? 84 : 104) * s, massima = (p) => TITOLO_MAX * CORPO[p.tipo] * lettera(s)
  for (const p of tutti) {
    const v = misura ? misura(p.a, s, p.tipo) : solita(p)
    p.titolo = typeof v === 'object' ? v : null
    p.intera = p.titolo ? Math.ceil(Math.max(v.nome, v.sotto) + v.bordo) : v
    // Su due righe chiede solo quel che gli serve; se poi avanza posto, un titolo corto torna su una.
    p.vuole = p.lw = Math.max(44 * s, p.due ? Math.max(v.sotto, v.spezza(massima(p)).w) + v.bordo + 1 : Math.min(p.intera, 230 * s))
  }
  const posto = (p, chiede, altrui) => {
    let largo = chiede
    const y0 = p.y + p.targa, y1 = y0 + alta(p)
    for (const o of tutti) if (o !== p) {
      const q0 = o.y + o.targa, dx = Math.abs(o.x - p.x)
      if (y0 < q0 + alta(o) && q0 < y1) largo = Math.min(largo, altrui(o, dx - 2 * s))
      // Oltre la misura solita, mai addosso a un altro gatto, al suo tavolo o alla sua domanda.
      if (y0 < o.terra && o.y - (o.tipo === 'terra' ? 42 : 64) * s < y1) largo = Math.min(largo, Math.max(solita(p), 2 * (dx - (o.tipo === 'terra' ? 20 : 40) * s)))
      if (o.dw && y0 < o.y - 80 * s && o.y - 150 * s < y1) largo = Math.min(largo, Math.max(60 * s, 2 * (Math.abs(o.x + o.dx - p.x) - o.dw / 2 - 2 * s)))
    }
    return Math.min(largo, mezzo(p))
  }
  for (const p of tutti) p.lw = posto(p, p.vuole, (o, d) => Math.max(44 * s, d * (p.tipo === o.tipo ? 1 : p.tipo === 'tavola' ? 1.12 : o.tipo === 'tavola' ? 0.88 : 1), 2 * d - o.vuole))
  for (const p of tutti) {
    p.lm = Math.min(p.intera, mezzo(p))
    if (!p.due) continue
    const v = p.titolo
    if (p.intera <= massima(p) + v.bordo && posto(p, p.intera, (o, d) => 2 * d - o.lw) >= p.intera) { p.lw = p.intera; p.due = false; continue }
    const r = p.righe = v.spezza(p.lw - v.bordo)
    p.lw = Math.min(p.lw, Math.ceil(Math.max(r.w, v.sotto) + v.bordo)); p.lm = Math.min(Math.ceil(Math.max(r.tronco ? v.intera : r.w, v.sotto) + v.bordo + 1), mezzo(p))
  }
  appendi(cartelli, { s, W, tutti, alta, misura: misuraCartello })
  const luoghi = t.dati.luoghi.map(([che, x, y]) => ({ che, x: x * W, y: y * t.h - t.via })), por = SCENE[prima].porta[t.v]
  const vie = strade({ W, H, s, limiti: (y) => libero(t, y), cima: Math.min(su, ...luoghi.map((l) => l.y - 4 * s)), posti: tutti, arredi, cerchi })
  for (const q of tutti) q.strade = vie
  return { H, s, W, t, scena, strade: vie, strati: strati(t, H), posti, arredi, cartelli, fili, cerchi, luoghi, porta: [por[0] * W, por[1] * t.h - t.via] }
}
