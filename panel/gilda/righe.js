// Un titolo su due righe al massimo. Funzioni pure: chi chiama dice quanto è largo un testo.
// Le righe si decidono qui e non nel CSS, così il palco sa quante sono prima di mettere giù i tavoli.
const grafemi = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null
const parole = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('zh', { granularity: 'word' }) : null
const LARGO = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\u3000-\u303f\uff00-\uffef]/u
const CHIUDE = /^[\p{Pe}\p{Pf}，。、：；！？…,.:;!?%»”’ー々]/u, APRE = /[\p{Ps}\p{Pi}«“‘]$/u, LEGATO = /^[的了着过们吗呢吧]/u
/** Dopo questi segni si può andare a capo anche senza spazio: indirizzi, percorsi, nomi con i trattini. */
const SNODO = /[/\\\-_?&=#@+|~.]$/u

/** Dove si può andare a capo: `{ i, brutto }`, con `brutto` in larghezze di carattere (0 = tra due parole). */
function snodi(testo, pezzi) {
  const confini = new Set(parole ? Array.from(parole.segment(testo), (x) => x.index) : [])
  const v = []
  for (let k = 1; k < pezzi.length; k++) {
    const i = pezzi[k], prima = testo.slice(pezzi[k - 1], i), dopo = testo.slice(i, pezzi[k + 1])
    if (/^\s/u.test(dopo) || CHIUDE.test(dopo) || APRE.test(prima)) continue
    if (/\s$/u.test(prima)) v.push({ i, brutto: 0 })
    else if (LARGO.test(prima) || LARGO.test(dopo)) v.push({ i, brutto: confini.has(i) || !parole ? (LEGATO.test(dopo) ? 1 : 0) : 1.4 })
    else if (SNODO.test(prima) && !SNODO.test(dopo) && !(/\.$/u.test(prima) && /^\d/u.test(dopo))) v.push({ i, brutto: prima === '.' ? 2.5 : 0.5 })
  }
  return v
}

/**
 * Un titolo pronto da spezzare: `largo` per intero su una riga, `spezza(max)` le sue due righe in `max` pixel.
 * `misura(testo)` dà i pixel, `corpo` è la grandezza del carattere.
 */
export function titolo(testo, misura, corpo) {
  const pezzi = grafemi ? Array.from(grafemi.segment(testo), (x) => x.index) : Array.from(testo).reduce((v, c) => [...v, v.at(-1) + c.length], [0]).slice(0, -1)
  const largo = misura(testo), larghi = new Map()
  const fino = (i) => { let w = larghi.get(i); if (w === undefined) larghi.set(i, (w = misura(testo.slice(0, i).trimEnd()))); return w }
  const dopo = (i) => { let w = larghi.get(-i); if (w === undefined) larghi.set(-i, (w = misura(testo.slice(i)))); return w }
  const buoni = snodi(testo, pezzi), memoria = new Map()
  // Una riga con un carattere solo è peggio di due righe poco pari.
  const orfana = (i) => pezzi.filter((k) => k >= i).length < 2 || Array.from(testo.slice(0, i).trimEnd()).length < 2
  const costo = (c) => (c.brutto + (orfana(c.i) ? 40 : 0)) * corpo
  const pari = (v) => { let m = null, meglio = Infinity; for (const c of v) { const q = Math.max(fino(c.i), dopo(c.i)) + costo(c); if (q < meglio) { meglio = q; m = c } } return m }
  const righe = (i, tronco, max) => ({ righe: [testo.slice(0, i).trimEnd(), testo.slice(i)], unione: /\s$/u.test(testo.slice(0, i)) ? ' ' : '', tronco, w: Math.min(max, Math.max(fino(i), dopo(i))) })

  function calcola(max) {
    // Una parola che da sola non entra in una riga si taglia dove capita; le altre no.
    const tagli = [0, ...buoni.map((c) => c.i), testo.length], v = buoni.slice()
    for (let k = 1; k < tagli.length; k++) if (misura(testo.slice(tagli[k - 1], tagli[k]).trimEnd()) > max) for (const i of pezzi) if (i > tagli[k - 1] && i < tagli[k] && !/^\s/u.test(testo.slice(i))) v.push({ i, brutto: 3 })
    const intero = pari(v.filter((c) => fino(c.i) <= max && dopo(c.i) <= max))
    if (intero) return righe(intero.i, false, max)
    // Non ci sta: la prima riga più piena che si può, i puntini in fondo alla seconda.
    let m = null, meglio = -Infinity
    for (const c of v) { const w = fino(c.i); if (w <= max && w - costo(c) > meglio) { meglio = w - costo(c); m = c } }
    return righe(m ? m.i : pezzi[1] ?? testo.length, true, max)
  }
  const libero = pari(buoni)
  return {
    largo, intera: libero ? Math.max(fino(libero.i), dopo(libero.i)) : largo,
    spezza(max) { const k = Math.round(max * 4); let r = memoria.get(k); if (!r) { if (memoria.size > 40) memoria.clear(); memoria.set(k, (r = calcola(max))) } return r }
  }
}
