// La bacheca: chi ha bisogno di te, e la risposta lì dove leggi la domanda. Sta sotto la barra in alto, e senza richieste non c'è.
//
// `Risposta` è il pezzo che fa rispondere: lo usano la bacheca e il libro (libro.js). Quello che si scrive o si sceglie
// sta in `bozze`, per id della richiesta, non nella pagina: un quadro nuovo ogni pochi secondi non cancella niente, le due
// viste mostrano la stessa bozza, e un invio già partito da una non riparte dall'altra.
//
// Niente innerHTML: ogni testo entra come testo.
import { testo as parole } from './testi.js'
import { chiaveBozza } from './dati.js'

// Un nome lunghissimo non riempie la casella dove si scrive.
const corto = (n) => { const c = [...String(n ?? '')]; return c.length > 22 ? c.slice(0, 21).join('') + '…' : c.join('') }
const lista = (v) => (Array.isArray(v) ? v : [])
const numero = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const frase = (v) => (typeof v === 'string' ? v.trim() : '')

/* ——— Mattoni della pagina ——— */

/** Un elemento: `attr` sono attributi (`on…` ascolta, false e null si saltano), i figli nodi o testo. */
export function el(tag, attr = {}, ...figli) {
  const n = document.createElement(tag)
  for (const [k, v] of Object.entries(attr)) {
    if (v === null || v === undefined || v === false) continue
    if (k.startsWith('on')) n.addEventListener(k.slice(2), v)
    else n.setAttribute(k, v === true ? '' : v)
  }
  if (tag === 'button' && !attr.type) n.type = 'button'
  n.append(...figli.filter((f) => f !== null && f !== undefined && f !== false && f !== ''))
  return n
}
export function svg(vista, classe, ...tratti) {
  const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg')
  s.setAttribute('viewBox', vista); s.setAttribute('class', classe); s.setAttribute('aria-hidden', 'true')
  for (const [tag, attr] of tratti) {
    const n = document.createElementNS(NS, tag)
    for (const [k, v] of Object.entries(attr)) n.setAttribute(k, v)
    s.append(n)
  }
  return s
}
export const scrivi = (n, s) => { if (n.textContent !== s) n.textContent = s }
const FRECCE = { sinistra: 'M10 3 5 8l5 5', destra: 'M6 3l5 5-5 5', su: 'M3 10l5-5 5 5', giu: 'M3 6l5 5 5-5' }
const freccia = (verso) => svg('0 0 16 16', 'gb-freccia', ['path', { d: FRECCE[verso] }])
/** Il segno di spunta, da penna. */
const spunta = () => svg('0 0 16 16', 'gr-spunta', ['path', { d: 'M3 8.6 6.6 12 13 4.4' }])

/** Cambia il contenuto di `n` senza perdere il fuoco: torna sullo stesso tasto (`data-k`), o su `ripiego` (sempre, se è `altro` contenuto). */
export function ridisegna(n, figli, ripiego, altro = false) {
  const f = document.activeElement, dentro = f && f !== n && n.contains(f)
  const k = dentro ? f.dataset.k : '', inizio = dentro ? f.selectionStart : null, fine = dentro ? f.selectionEnd : null
  n.replaceChildren(...figli)
  if (!dentro) return
  const nuovo = k && !altro && [...n.querySelectorAll('[data-k]')].find((x) => x.dataset.k === k && !x.disabled)
  if (nuovo) {
    nuovo.focus({ preventScroll: true })
    if (typeof inizio === 'number' && nuovo.setSelectionRange) nuovo.setSelectionRange(inizio, fine)
  } else ripiego?.focus({ preventScroll: true })
}

/** Un ritratto in un canvas: vale l'ultimo chiesto, uno alla volta, e se l'immagine non c'è il canvas si nasconde. */
export function ritrai(tela, azioni, p, v, posa, busto = false) {
  const k = `${p}/${v}/${posa}/${busto}`
  if (tela._k === k) return tela._fila
  tela._k = k
  tela._fila = Promise.resolve(tela._fila).then(async () => {
    if (tela._k !== k) return true
    try {
      await azioni.ritratto(tela, p, v, posa, busto)
      tela.classList.remove('manca')
      return true
    } catch {
      tela.classList.add('manca')
      if (tela._k === k) tela._k = ''
      return false
    }
  })
  return tela._fila
}
/** La posa di un ritratto dallo stato. */
export const POSA = { lavoro: 8, aspetta: 6, errore: 7, finito: 11, riposo: 12 }

/** Un testo che può essere lungo: poche righe, e «mostra tutto» solo se serve. */
export class Lungo {
  constructor(classe, onAperto) {
    this.p = el('div', { class: 'gl-lungo ' + classe })
    this.b = el('button', { class: 'g-filo', 'data-k': 'lungo:' + classe, hidden: true, onclick: () => { this.apri(!this.aperto); onAperto?.(this.aperto) } })
    this.el = el('div', { class: 'gl-lungo-tutto' }, this.p, this.b)
    this.aperto = false
    new ResizeObserver(() => this.misura()).observe(this.p)
  }
  misura() {
    const serve = this.aperto || this.p.scrollHeight > this.p.clientHeight + 2
    if (this.b.hidden === serve) this.b.hidden = !serve
  }
  apri(si) {
    this.aperto = si
    this.p.classList.toggle('aperto', si)
    this.b.setAttribute('aria-expanded', String(si))
    if (this.t) scrivi(this.b, si ? this.t.meno : this.t.tutto)
    this.misura()
  }
  mostra(s, t, aperto = this.aperto) {
    this.t = t
    this.el.hidden = !s
    scrivi(this.p, s)
    this.apri(aperto)
  }
}

/* ——— Le bozze ——— */

const bozze = new Map()
function bozza(r) {
  const id = chiaveBozza(r)
  let b = bozze.get(id)
  if (!b) bozze.set(id, (b = { passo: 0, giro: 0, firma: null, aperto: false, scelte: new Map(), fatte: new Map(), testi: new Map(), esiti: new Map(), viste: new Set() }))
  allinea(b, r)
  return b
}
const etichette = (q, scelte) => scelte.map((i) => lista(q?.opzioni)[i]?.etichetta).filter(Boolean).join(', ')
const avvisa = (b) => { for (const v of [...b.viste]) v.disegna() }
const quanti = (r) => Math.max(1, lista(r.quesiti).length)
const inCorso = (b) => [...b.esiti.values()].some((e) => e.stato === 'invio')
/** This question has its answer: sent from here, or before. */
const risposta = (e) => e?.stato === 'inviata' || e?.stato === 'gia'
const finita = (b, r) => Array.from({ length: quanti(r) }, (_, i) => risposta(b.esiti.get(i))).every(Boolean)
/** The options of a question that did go out, in order: those the worker remembers and those this page knows of (`fatte`). */
const mandate = (b, r, qi) => [...new Set([...(r.inviate?.[qi]?.scelte || []), ...(b.fatte.get(qi) || [])])].sort((x, y) => x - y)
/** These options of a question that takes several are out: they stop being ticked, and are never sent again. */
function segnaFatte(b, qi, fatte) {
  if (!fatte.length) return
  b.fatte.set(qi, new Set([...(b.fatte.get(qi) || []), ...fatte]))
  for (const o of fatte) b.scelte.get(qi)?.delete(o)
}
/**
 * The option in doubt did arrive. Only that one: what was to leave after it never did, so it stays ticked and waits for
 * the person to press again. With nothing left the question has its answer.
 */
function arrivataUna(b, r, qi, e) {
  segnaFatte(b, qi, [e.quale])
  const fuori = mandate(b, r, qi)
  if (e.carico.scelte.some((o) => !fuori.includes(o))) b.esiti.delete(qi)
  else b.esiti.set(qi, { ...e, stato: 'inviata', quando: Date.now(), detto: etichette(lista(r.quesiti)[qi], fuori) })
  // The button to send the others comes up near the pointer: a click meant for "It arrived" must not land on it.
  for (const v of b.viste) v.fermaFino = Date.now() + 400
}
/** La stessa richiesta con un'altra domanda: le scelte di prima non valgono più. Il testo scritto resta. */
function allinea(b, r) {
  const firma = JSON.stringify([r.tipo, r.chiave, r.titolo, r.contesto, r.quesiti, r.item?.evento, r.tipo === 'attesa' ? r.da : null])
  if (b.firma !== null && b.firma !== firma) { b.scelte.clear(); b.fatte.clear(); b.esiti.clear(); b.passo = 0 }
  b.firma = firma
  b.passo = Math.min(b.passo, quanti(r) - 1)
  // What the worker remembers as sent did go out, from any window: it wins over a failure or a doubt of this one.
  // Where several options can be chosen the others can still go: `controlli` marks the sent ones.
  for (const [i, s] of Object.entries(r.inviate || {})) {
    const qi = Number(i), q = lista(r.quesiti)[qi], e = b.esiti.get(qi), stato = e?.stato
    if (q.multi && stato === 'forse' && s.scelte.includes(e.quale)) arrivataUna(b, r, qi, e)
    if (q.multi || stato === 'invio' || risposta({ stato })) continue
    b.esiti.set(qi, { stato: 'inviata', quando: s.quando, detto: etichette(q, s.scelte), verso: s.verso, carico: { scelte: s.scelte, testo: '' } })
  }
}
/** Le assenze brevi non cancellano ciò che si stava scrivendo su un'altra pagina. */
function conserva(richieste, orfana, ora) {
  const vive = new Map(richieste.map(r => [chiaveBozza(r), r])), assenti = []
  for (const [id, b] of bozze) {
    if ((orfana && id === chiaveBozza(orfana)) || [...b.viste].some(v => v.libera)) continue
    if (b.assente != null && ora - b.assente >= 30 * 60000) { bozze.delete(id); continue }
    if (vive.has(id)) { b.assente = null; allinea(b, vive.get(id)); continue }
    if (inCorso(b)) continue
    // Nor do they forget a send in doubt, or which of several options went out: it could be sent twice.
    if (![...b.testi.values()].some(frase) && !b.fatte.size && ![...b.esiti.values()].some((e) => e.stato === 'forse')) { bozze.delete(id); continue }
    b.assente ??= ora
    assenti.push([id, b.assente])
  }
  for (const [id] of assenti.sort((a, b) => a[1] - b[1]).slice(0, -40)) bozze.delete(id)
}

const MAC = /mac|iphone|ipad/i.test(globalThis.navigator?.platform || '')
const NON_TITOLI = /^(AskUserQuestion|ExitPlanMode|request_user_input)$/i

export class Risposta {
  /**
   * `manda(richiesta, invio)` spedisce: `invio` è `{ q, scelte, testo, copia? }`. `prossima`: cosa fa il tasto dopo l'invio (o null).
   * `libera`: una casella per messaggi, che dopo l'invio torna vuota.
   */
  constructor(azioni, { manda, prossima = () => null, libera = false } = {}) {
    Object.assign(this, { azioni, prossima, libera })
    this.manda = manda || ((richiesta, x) => azioni.rispondi({ richiesta, ...x }))
    this.passi = el('div', { class: 'gr-passi', hidden: true })
    this.voceItem = el('p', { class: 'gr-voce', hidden: true })
    this.domanda = el('p', { class: 'gr-domanda', tabindex: '-1' })
    this.contesto = new Lungo('gr-contesto', (si) => { this.b.aperto = si })
    this.corpo = el('div', { class: 'gr-corpo' })
    this.voce = el('p', { class: 'g-nascosto', role: 'status' })
    this.el = el('div', { class: 'gr' + (libera ? ' libera' : '') }, libera ? null : el('div', { class: 'gr-chiede' }, this.passi, this.voceItem, this.domanda, this.contesto.el), this.corpo, this.voce)
  }
  /** `sparita`: non aspetta più, ma c'è un testo scritto: si legge e si copia, non si manda. */
  mostra(r, lingua, { ora = Date.now(), sparita = false, scarta = null } = {}) {
    const b = bozza(r)
    b.assente = null
    if (this.b !== b) { this.stacca(); this.b = b; b.viste.add(this); this.firma = '' }
    Object.assign(this, { r, t: parole(lingua), lingua, ora, sparita, scarta })
    this.disegna()
  }
  stacca() { this.b?.viste.delete(this); this.b = null; this.area = null; this.pagina = null }
  butta() { this.stacca(); this.el.remove() }

  disegna() {
    const { b, r, t } = this
    if (!b) return
    const qi = b.passo, q = lista(r.quesiti)[qi], n = quanti(r), e = b.esiti.get(qi), T = t.risposta
    const domanda = frase(q?.testo) || (NON_TITOLI.test(frase(r.titolo)) ? frase(r.contesto) : frase(r.titolo)) || t.tipi[r.tipo] || ''
    if (!this.libera) {
      scrivi(this.domanda, domanda)
      // The item the answer is for, with its number and its whole title: the same two the message carries.
      const voce = frase(r.item?.titolo)
      this.voceItem.hidden = !voce || voce === domanda
      scrivi(this.voceItem, voce ? [numero(r.item.numero), voce].filter((x) => x !== null).join(' · ') : '')
      const resto = []
      for (const s of [frase(r.titolo), frase(r.contesto)]) if (s && !NON_TITOLI.test(s) && !domanda.includes(s) && !resto.some((x) => x.includes(s))) resto.push(s)
      if (resto.length === 2 && resto[1].startsWith(resto[0].replace(/…$/, ''))) resto.shift()
      this.contesto.mostra(resto.join('\n'), T, b.aperto)
    }
    // `ricevuta`: who really got what left from this question. `null`: something left, and nobody knows who got it.
    const partita = risposta(e) || e?.stato === 'forse' || numero(r.ferma) !== null, sua = r.inviate?.[qi]?.verso
    this.ricevuta = partita ? (q?.multi && e?.stato !== 'forse' ? sua || e?.verso : e?.verso || sua) || null : undefined
    this.chat = this.ricevuta || r.destino
    this.nome = r.modo === 'scelta' ? corto(this.ricevuta?.nome) : corto(r.chi)
    this.presa = numero(r.ferma) === null ? '' : T.nonPresa(t.durata(this.ora - r.ferma), this.nome)
    const firma = this.impronta(), quale = JSON.stringify([chiaveBozza(r), b.firma, r.item?.impronta, qi, this.sparita]), altra = this.quale !== quale
    // La domanda sotto il puntatore è cambiata: il secondo clic di un doppio clic non deve rispondere a quella nuova.
    // The same when it has just appeared, or come back: the click was meant for what was there before.
    if (altra || !this.pagina) { this.pagina = {}; this.fermaFino = Date.now() + 400; this.quale = quale }
    if (altra || firma !== this.firma) {
      this.firma = firma
      this.passi.hidden = n < 2
      if (n > 1) ridisegna(this.passi, this.navigatore(n, qi), this.domanda)
      ridisegna(this.corpo, this.controlli(q, qi, e, this.tardi(e)), this.libera ? null : this.domanda, altra)
      const detto = e ? { invio: T.invio, inviata: T.inviata, gia: T.gia + ': ' + (e.detto || '') + '. ' + T.giaDice, forse: [T.forse, this.inDubbio(q, e), T.forseDice(this.altrove())].filter(Boolean).join(' '), errore: [T.errore, this.inDubbio(q, e)].filter(Boolean).join(' ') + ': ' + (e.motivo || T.senzaMotivo), copiata: T.copiata, spento: T.spento }[e.stato] : ''
      if (e || this.voce.textContent) scrivi(this.voce, detto || '')
    } else if (this.area && this.area !== document.activeElement && this.area.value !== (b.testi.get(qi) || '')) this.area.value = b.testi.get(qi) || ''
    this.segna()
  }
  tardi(e) { return risposta(e) && numero(this.r.mandata) === null && this.ora - e.quando > 60000 }
  /** Tutto quello che, cambiando, fa rifare i comandi. Quello che si scrive e si spunta non c'è. */
  impronta() {
    const { b, r } = this
    return JSON.stringify([r.id, r.modo, r.tipo, r.chi, r.verso, this.presa, this.nome, this.chat, Boolean(r.apri), b.passo, r.quesiti, r.inviate, [...b.fatte].map(([i, s]) => [i, ...s]), this.lingua, this.sparita, this.tardi(b.esiti.get(b.passo)), Boolean(this.prossima()), [...b.esiti].map(([i, x]) => [i, x.stato, x.motivo, x.attivo])])
  }
  /** Si ricomincia a scrivere: la nota dell'invio di prima se ne va, senza rifare la casella (chi scrive in cinese sta componendo). */
  dimentica(qi) {
    if (!['inviata', 'copiata'].includes(this.b.esiti.get(qi)?.stato)) return
    this.b.esiti.delete(qi)
    for (const v of this.b.viste) { v.corpo.querySelector('.gr-nota.bene')?.remove(); v.firma = v.impronta() }
  }
  /** Scelte e testo: cambiano a ogni tocco, e non rifanno niente. */
  segna() {
    const { b, t } = this, scelte = b.scelte.get(b.passo) || new Set()
    for (const o of this.corpo.querySelectorAll('[role="checkbox"]')) o.setAttribute('aria-checked', String(scelte.has(Number(o.dataset.o)) || this.mandata(b.passo, Number(o.dataset.o))))
    const m = this.corpo.querySelector('.gr-manda')
    if (!m || b.esiti.get(b.passo)?.stato === 'invio') return
    const multi = m.dataset.multi !== undefined
    const n = multi ? this.daMandare(b.passo, [...scelte]).length : 0
    if (multi) scrivi(m, t.risposta.mandaN(n))
    m.setAttribute('aria-disabled', String(multi ? !n : !frase(b.testi.get(b.passo))))
  }
  /** Already sent, among the options of a question that takes more than one. */
  mandata(qi, i) { return mandate(this.b, this.r, qi).includes(i) }
  /** What is left to send of these options, in order. */
  daMandare(qi, scelte) { return scelte.filter((i) => !this.mandata(qi, i)).sort((x, y) => x - y) }
  /** The option an outcome is about, where several leave one after the other. */
  inDubbio(q, e) { return q?.multi && Number.isInteger(e?.quale) ? '“' + etichette(q, [e.quale]) + '”' : '' }
  navigatore(n, qi) {
    const T = this.t.risposta, vai = (i) => () => { this.b.passo = i; avvisa(this.b) }
    const gemme = Array.from({ length: n }, (_, i) => el('i', { class: (i === qi ? 'qui ' : '') + (risposta(this.b.esiti.get(i)) ? 'fatta' : '') }))
    return [
      el('button', { class: 'g-freccia', 'data-k': 'passo-', 'aria-label': T.passoPrima, title: T.passoPrima, disabled: qi === 0, onclick: vai(qi - 1) }, freccia('sinistra')),
      el('span', { class: 'gr-passo' }, T.passo(qi + 1, n)),
      n <= 8 ? el('span', { class: 'gr-gemme', 'aria-hidden': 'true' }, ...gemme) : null,
      el('button', { class: 'g-freccia', 'data-k': 'passo+', 'aria-label': T.passoDopo, title: T.passoDopo, disabled: qi === n - 1, onclick: vai(qi + 1) }, freccia('destra'))
    ].filter(Boolean)
  }
  /** The bot whose chat got the choice, or would get it, when that is not the chat of the item. */
  altrove() { return this.r.modo === 'scelta' && this.chat?.altrove && this.chat.apri ? corto(this.chat.nome) : '' }
  tastoChat(principale, scritta) {
    const altrove = scritta ? '' : this.altrove(), apri = altrove ? this.chat.apri : this.r.apri
    if (!apri) return null
    return el('button', { class: 'g-tasto' + (principale ? '' : ' piano'), 'data-k': 'chat', onclick: () => this.azioni.apri(apri) }, scritta || (altrove ? this.t.risposta.apriDi(altrove) : this.t.risposta.apri))
  }
  controlli(q, qi, e, tardi) {
    const { r, b, t, pagina } = this, T = t.risposta, opzioni = lista(q?.opzioni), invio = e?.stato === 'invio'
    this.area = null
    if (this.sparita) return [this.casella(qi, true), el('div', { class: 'gr-nota' }, e?.stato === 'forse' ? T.sparitaForse : T.sparita), el('div', { class: 'gr-azioni' }, el('button', { class: 'g-tasto piano', 'data-k': 'scarta', onclick: () => this.scarta?.() }, T.scarta))]
    if (e?.stato === 'spento') return this.spento(qi, e)
    if (risposta(e) && !this.libera) {
      const poi = finita(b, r) && this.prossima(), gia = e.stato === 'gia'
      // An option is taken once: the worker would not send another one, so only a text can be answered again.
      const ancora = !tardi && !gia && !this.presa && !this.altrove() ? null : r.modo === 'messaggio' ? el('button', { class: 'g-tasto piano', 'data-k': 'rifai', onclick: () => { b.giro++; b.esiti.delete(qi); avvisa(b) } }, T.rifai) : this.tastoChat(false)
      return [el('div', { class: 'gr-inviata' }, spunta(), el('div', {}, el('b', {}, gia ? T.gia : T.inviata), e.detto ? el('q', {}, e.detto) : null, el('span', {}, gia ? T.giaDice : this.presa || (tardi ? T.ancora : T.inviataDice(this.nome))))),
        poi || ancora ? el('div', { class: 'gr-azioni' }, poi ? el('button', { class: 'g-tasto', 'data-k': 'prossima', onclick: poi }, T.prossima) : null, ancora) : null].filter(Boolean)
    }
    const pezzi = [], forse = e?.stato === 'forse', chiusa = r.modo === 'apri' || (r.modo === 'scelta' && !opzioni.length)
    if (chiusa || r.modo === 'messaggio') {
      if (opzioni.length) pezzi.push(el('ul', { class: 'gr-lette', 'aria-label': T.opzioni }, ...opzioni.map((o, i) => el('li', { class: q.consigliata === i ? 'consigliata' : null }, this.scritta(o, q.consigliata === i)))))
      if (chiusa) {
        const perche = !r.apri ? T.senzaChat : r.tipo === 'errore' ? T.soloLiErrore : opzioni.length || ['domanda', 'permesso', 'piano'].includes(r.tipo) ? T.soloLi : T.soloLiTesto
        pezzi.push(el('div', { class: 'gr-nota' }, perche), r.apri ? el('div', { class: 'gr-azioni' }, this.tastoChat(true, r.tipo === 'errore' ? T.apri : T.apriRispondi)) : null)
        return pezzi.filter(Boolean)
      }
    }
    if (r.modo === 'scelta') {
      pezzi.push(el('div', { class: 'gr-opzioni', role: 'group', 'aria-label': q.multi ? T.piu : T.opzioni }, ...opzioni.map((o, i) => el('button', {
        class: 'gr-op' + (q.consigliata === i ? ' consigliata' : '') + (invio && e.scelte.includes(i) ? ' parte' : ''), 'data-k': 'o:' + i, 'data-o': i, 'aria-disabled': invio || forse || (q.multi && this.mandata(qi, i)) ? 'true' : null,
        ...(q.multi ? { role: 'checkbox', 'aria-checked': 'false' } : {}),
        onclick: () => pagina === this.pagina && (q.multi ? this.tocca(qi, i) : this.clic(qi, { scelte: [i], testo: '' }))
      }, el('i', { class: 'gr-gemma', 'aria-hidden': 'true' }), this.scritta(o, q.consigliata === i)))))
      const fuori = q.multi ? mandate(b, r, qi) : []
      if (fuori.length) pezzi.push(el('div', { class: 'gr-nota bene' }, spunta(), T.inviata + ': ' + etichette(q, fuori)), this.presa && el('div', { class: 'gr-nota' }, this.presa))
    } else pezzi.push(this.casella(qi, forse, invio))
    if (forse) return [...pezzi, ...this.dubbio(q, qi, e)]
    if (e?.stato === 'errore') pezzi.push(el('div', { class: 'gr-nota errore' }, el('span', {}, el('b', {}, T.errore), ' ', this.inDubbio(q, e), ' ', e.motivo || T.senzaMotivo), el('button', { class: 'g-filo', 'data-k': 'riprova', onclick: () => pagina === this.pagina && this.clic(qi, e.carico) }, T.riprova)))
    if (e?.stato === 'copiata') pezzi.push(el('div', { class: 'gr-nota bene' }, T.copiata))
    if (e?.stato === 'inviata') pezzi.push(el('div', { class: 'gr-nota bene' }, spunta(), T.inviata))
    const scrive = r.modo === 'messaggio', multi = r.modo === 'scelta' && q.multi
    pezzi.push(el('div', { class: 'gr-azioni' },
      scrive || multi ? el('button', { class: 'g-tasto gr-manda', 'data-k': 'manda', 'data-multi': multi ? '' : null, 'aria-disabled': invio ? 'true' : 'false', onclick: () => pagina === this.pagina && (multi ? this.spedisciScelte(qi) : this.spedisciTesto(qi)) }, invio ? T.invio : this.libera ? t.libro.manda : T.manda) : null,
      el('span', { class: 'gr-aiuto' }, invio && !scrive && !multi ? T.invio : scrive ? (MAC ? T.tasti : T.tastiCtrl) : multi ? T.piuVerso(corto(r.verso)) : T.unClic(typeof r.verso === 'string' ? corto(r.verso) : null)),
      this.libera ? null : this.tastoChat(false)))
    return pezzi
  }
  /** Orca did not say how it ended: only the person can look in the chat and tell. Until then nothing goes out again. */
  dubbio(q, qi, e) {
    const { b, pagina } = this, T = this.t.risposta, se = (fa) => () => { if (pagina === this.pagina && Date.now() >= this.fermaFino && b.esiti.get(qi) === e) fa() }
    const resto = q?.multi ? this.daMandare(qi, e.carico.scelte).filter((o) => o !== e.quale) : []
    // The menu has changed since: sent again, it would go to another bot.
    const cambiato = this.r.modo === 'scelta' && this.r.verso && this.ricevuta && this.r.verso !== this.ricevuta.nome
    const arrivata = () => {
      b.giro++
      if (q?.multi) arrivataUna(b, this.r, qi, e)
      else b.esiti.set(qi, { ...e, stato: 'inviata', quando: Date.now() })
      if (frase(b.testi.get(qi)) === frase(e.detto)) b.testi.delete(qi)
      avvisa(b)
    }
    return [el('div', { class: 'gr-nota errore' }, el('span', {}, el('b', {}, T.forse), ' ', this.inDubbio(q, e), ' ', T.forseDice(this.altrove()), resto.length ? ' ' + T.forseResto(etichette(q, resto)) : null, cambiato ? ' ' + T.rimandaA(corto(this.r.verso)) : null)),
      el('div', { class: 'gr-azioni' }, this.tastoChat(false),
        el('button', { class: 'g-tasto piano', 'data-k': 'arrivata', onclick: se(arrivata) }, T.arrivata),
        el('button', { class: 'g-tasto piano', 'data-k': 'rimanda', onclick: se(() => this.spedisci(qi, { ...e.carico, conferma: true })) }, T.rimanda))]
  }
  scritta(o, consigliata) {
    return el('span', { class: 'gr-scritta' }, el('span', { class: 'gr-etichetta' }, o.etichetta, consigliata ? el('em', {}, this.t.risposta.consigliata) : null), frase(o.dettaglio) && o.dettaglio !== o.etichetta ? el('small', {}, o.dettaglio) : null)
  }
  casella(qi, ferma, invio = false) {
    const T = this.t.risposta, s = this.libera ? this.t.libro.segnaposto(corto(this.r.chi)) : T.segnaposto(corto(this.r.chi))
    const a = this.area = el('textarea', {
      class: 'gr-testo', rows: '2', maxlength: '4000', 'data-k': 'testo', placeholder: s, 'aria-label': this.libera ? s : T.scrivi, readonly: ferma || invio,
      oninput: () => { if (a !== this.area || ferma) return; this.b.testi.set(qi, a.value); this.dimentica(qi); avvisa(this.b) },
      onkeydown: (e) => { if (!ferma && a === this.area && e.key === 'Enter' && (e.metaKey || e.ctrlKey) && !e.isComposing) { e.preventDefault(); this.spedisciTesto(qi) } }
    })
    a.value = this.b.testi.get(qi) || ''
    return a
  }
  async attiva(qi, e) {
    const { b, pagina } = this
    if (this.sparita || b?.esiti.get(qi) !== e || e.attivo === 'corso') return
    e.attivo = 'corso'; avvisa(b)
    let si = false
    try { si = await this.azioni.attivaInvio() } catch { /* Resta spento, e lo si dice. */ }
    if (b.esiti.get(qi) !== e) return
    if (!si) { e.attivo = 'no'; avvisa(b); return }
    b.esiti.delete(qi)
    if (this.b === b && this.pagina === pagina && !this.sparita && b.passo === qi) return this.spedisci(qi, e.carico)
    avvisa(b)
  }
  spento(qi, e) {
    const T = this.t.risposta, pagina = this.pagina
    return [el('div', { class: 'gr-spento' }, el('b', {}, T.spento), el('span', {}, T.spentoDice), e.attivo === 'no' ? el('span', { class: 'gr-male' }, T.nonAttivato) : null),
      el('div', { class: 'gr-azioni' },
        el('button', { class: 'g-tasto', 'data-k': 'attiva', 'aria-disabled': e.attivo === 'corso' ? 'true' : null, onclick: () => pagina === this.pagina && Date.now() >= this.fermaFino && this.attiva(qi, e) }, e.attivo === 'corso' ? T.attivando : T.attiva),
        el('button', { class: 'g-tasto piano', 'data-k': 'copia', onclick: () => pagina === this.pagina && this.spedisci(qi, { ...e.carico, copia: true }) }, T.copia))]
  }
  tocca(qi, i) {
    const b = this.b, s = b.scelte.get(qi) || new Set()
    if (['invio', 'forse'].includes(b.esiti.get(qi)?.stato) || this.mandata(qi, i) || Date.now() < (this.fermaFino || 0)) return
    if (!s.delete(i)) s.add(i)
    b.scelte.set(qi, s)
    for (const v of b.viste) v.segna()
  }
  spedisciScelte(qi) { const scelte = this.daMandare(qi, [...(this.b.scelte.get(qi) || [])]); if (scelte.length) this.clic(qi, { scelte, testo: '' }) }
  spedisciTesto(qi) { const s = frase(this.b.testi.get(qi)); if (s) this.clic(qi, { scelte: [], testo: s }) }
  clic(qi, carico) { if (Date.now() >= (this.fermaFino || 0)) this.spedisci(qi, carico) }
  /** Una volta sola: finché parte, e dopo che è partita, gli altri clic non fanno niente. */
  async spedisci(qi, carico) {
    const { b, r } = this
    if (!b || this.sparita || b.passo !== qi || r.modo === 'apri') return
    const prima = b.esiti.get(qi)?.stato
    if (prima === 'invio' || (prima === 'forse' && !carico.conferma) || (risposta({ stato: prima }) && !this.libera)) return
    const q = lista(r.quesiti)[qi]
    if (q?.multi) carico = { ...carico, scelte: this.daMandare(qi, carico.scelte) }
    const invio = { stato: 'invio', scelte: carico.scelte }
    b.esiti.set(qi, invio)
    avvisa(b)
    let x
    try { x = await this.manda(r, { q: qi, ...carico, giro: b.giro }) } catch (err) { x = { stato: 'errore', motivo: frase(err?.message) } }
    if (b.esiti.get(qi) !== invio) return
    const stato = ['inviata', 'gia', 'forse', 'copiata', 'spento'].includes(x?.stato) ? x.stato : 'errore'
    if (q?.multi) segnaFatte(b, qi, lista(x?.fatte))
    const dette = q?.multi && stato === 'inviata' ? [...new Set([...mandate(b, r, qi), ...carico.scelte])].sort((x, y) => x - y) : carico.scelte
    b.esiti.set(qi, { stato, motivo: frase(x?.motivo), quale: x?.quale, verso: x?.verso, carico, quando: Date.now(), detto: frase(x?.detto) || carico.testo || etichette(q, dette) })
    if (stato === 'inviata') {
      if (frase(b.testi.get(qi)) === carico.testo) b.testi.delete(qi)
      // Più domande: si passa alla prima ancora senza risposta.
      const n = quanti(r), dopo = Array.from({ length: n }, (_, i) => (qi + 1 + i) % n).find((i) => !risposta(b.esiti.get(i)))
      if (dopo !== undefined && b.passo === qi) b.passo = dopo
    }
    avvisa(b)
  }
}

/* ——— La bacheca ——— */

export class Bacheca {
  /** `radice`: dove sta. `azioni`: quello che i tasti fanno (rispondi, apri, scegli, ritratto, attivaInvio). */
  constructor(radice, azioni) {
    Object.assign(this, { radice, azioni, richieste: [], tenuta: null, id: null, visti: new Set(), ridotta: false })
    const vai = (d) => () => this.vai(this.posto() + d)
    this.titolo = el('b', { class: 'gb-titolo' })
    this.breve = el('span', { class: 'gb-breve' })
    this.capo = el('button', { class: 'gb-capo', 'data-k': 'gb:capo', onclick: () => this.riduci(!this.ridotta) },
      el('span', { class: 'gb-segno', 'aria-hidden': 'true' }, '!'), el('span', { class: 'gb-dice' }, this.titolo, this.breve))
    this.meno = el('button', { class: 'g-freccia', 'data-k': 'gb:-', onclick: vai(-1) }, freccia('sinistra'))
    this.piu = el('button', { class: 'g-freccia', 'data-k': 'gb:+', onclick: vai(1) }, freccia('destra'))
    this.conta = el('span', { class: 'gb-conta' })
    this.pagine = el('span', { class: 'gb-pagine' }, this.meno, this.conta, this.piu)
    this.piega = el('button', { class: 'g-freccia gb-piega', 'data-k': 'gb:piega', onclick: () => this.riduci(!this.ridotta) }, freccia('su'))
    this.tela = el('canvas', { width: '232', height: '232', 'aria-hidden': 'true' })
    this.rombo = el('span', { class: 'gb-rombo' }, el('span', {}, this.tela))
    this.chi = el('button', { class: 'gb-chi', 'data-k': 'gb:chi', onclick: () => { const r = this.adesso(); if (r?.chiave) azioni.scegli(r.chiave) } })
    this.tipo = el('b'); this.dove = el('span', { class: 'gb-dove' }); this.attesa = el('span', { class: 'gb-attesa' })
    this.risposta = new Risposta(azioni, { prossima: () => { const i = this.seguente(); return i < 0 ? null : () => { this.vai(i); this.risposta.domanda.focus({ preventScroll: true }) } } })
    this.foglio = el('div', { class: 'gb-foglio' }, el('div', { class: 'gb-carta' },
      el('div', { class: 'gb-testa' }, this.rombo, el('div', { class: 'gb-chi-dove' }, this.chi, el('p', { class: 'gb-riga' }, this.tipo, this.attesa, this.dove))),
      this.risposta.el))
    this.voce = el('p', { class: 'g-nascosto', role: 'status' })
    this.el = el('section', { class: 'g-bacheca' }, el('div', { class: 'gb' }, el('div', { class: 'gb-nastro' }, this.capo, this.pagine, this.piega), this.foglio, this.voce))
  }
  posto() { return this.richieste.findIndex((r) => r.id === this.id) }
  /** `tenuta`: the request on show whose choices have all just gone out. It counts no more, but it stays until one asks for the next. */
  adesso() { return this.richieste[this.posto()] || this.tenuta || this.orfana || null }
  /** La prossima ancora da rispondere, girando. -1: nessuna. */
  seguente() {
    const n = this.richieste.length, i = this.posto()
    for (let d = 1; d < n + (i < 0 ? 1 : 0); d++) { const j = (i + d + n) % n, r = this.richieste[j]; if (!finita(bozza(r), r)) return j }
    return -1
  }
  vai(i) {
    const n = this.richieste.length
    if (!n) return
    const r = this.richieste[(i + n) % n]
    this.orfana = this.tenuta = null
    this.id = r.id
    this.disegna()
  }
  riduci(si) { this.ridotta = si; this.disegna() }

  /** `richieste` e `stato.mandate`: quelle di scena(). `stato`: `{ lingua, ora, attori, mandate }` (attori: elenco, o Map per chiave; serve per il ritratto). */
  mostra(richieste, stato = {}) {
    const prima = this.adesso(), posto = Math.max(0, this.posto())
    this.richieste = lista(richieste).filter((r) => r && typeof r.id === 'string')
    this.stato = stato
    const vivi = new Set(this.richieste.map((r) => r.id))
    const mandate = lista(stato.mandate)
    this.tenuta = (prima && !vivi.has(prima.id) && mandate.find((r) => r.id === prima.id)) || null
    if (this.tenuta) this.orfana = null
    else if (prima && !vivi.has(prima.id)) {
      // Se ne va mentre ci stavi scrivendo: il testo non si butta via da solo.
      const b = bozze.get(chiaveBozza(prima)), scritto = b && [...b.testi.values()].some(frase) && !inCorso(b)
      this.orfana = scritto ? prima : null
      if (!scritto) this.id = null
    } else if (this.id && vivi.has(this.id)) this.orfana = null
    if (!this.orfana && !this.tenuta && !vivi.has(this.id)) this.id = this.richieste[Math.min(posto, this.richieste.length - 1)]?.id ?? null
    conserva([...this.richieste, ...mandate], this.orfana, stato.ora ?? Date.now())
    const nuove = this.richieste.filter((r) => !this.visti.has(r.id))
    this.visti = vivi
    if (nuove.length) {
      scrivi(this.voce, nuove.length === 1 ? parole(stato.lingua).bacheca.nuova(nuove[0].chi) : parole(stato.lingua).bacheca.titolo(this.richieste.length))
      this.el.classList.remove('chiama'); void this.el.offsetWidth; this.el.classList.add('chiama')
    }
    this.disegna()
  }
  disegna() {
    const r = this.adesso()
    if (!r) { this.risposta.stacca(); this.el.remove(); return }
    if (this.el.parentNode !== this.radice) this.radice.append(this.el)
    const { lingua, ora = Date.now() } = this.stato || {}, t = parole(lingua), B = t.bacheca, n = this.richieste.length, i = this.posto()
    const etichetta = (b, s) => { if (b.title !== s) { b.title = s; b.setAttribute('aria-label', s) } }
    this.el.setAttribute('aria-label', B.nome); this.el.lang = lingua || 'en'
    this.el.classList.toggle('ridotta', this.ridotta)
    scrivi(this.titolo, n ? B.titolo(n) : this.tenuta ? B.mandata : B.nome)
    scrivi(this.breve, this.ridotta ? [r.chi, frase(lista(r.quesiti)[0]?.testo) || frase(r.titolo)].filter(Boolean).join(': ') : '')
    this.capo.setAttribute('aria-expanded', String(!this.ridotta))
    etichetta(this.piega, this.ridotta ? B.apri : B.riduci); etichetta(this.meno, B.prima); etichetta(this.piu, B.dopo)
    this.pagine.hidden = this.ridotta || n + (this.orfana || this.tenuta ? 1 : 0) < 2
    scrivi(this.conta, B.posto(i < 0 ? '–' : i + 1, n))
    this.foglio.hidden = this.ridotta
    if (this.ridotta) { this.risposta.stacca(); return }
    const attori = this.stato?.attori, a = attori instanceof Map ? attori.get(r.chiave) : lista(attori).find((x) => x.chiave === r.chiave)
    this.rombo.hidden = !a
    if (a) ritrai(this.tela, this.azioni, a.personaggio, a.variante, r.tipo === 'errore' ? POSA.errore : POSA.aspetta, true)
    scrivi(this.chi, r.chi || a?.nome || t.tipi[r.tipo])
    this.chi.disabled = !r.chiave
    this.chi.title = r.chiave ? `${r.chi} · ${B.dettagli}` : r.chi
    this.foglio.classList.toggle('errore', r.tipo === 'errore')
    scrivi(this.tipo, t.tipi[r.tipo] || ''); scrivi(this.dove, r.dove || ''); this.dove.title = r.dove || ''
    const da = numero(r.da)
    scrivi(this.attesa, da === null || r === this.tenuta ? '' : r.tipo === 'errore' ? t.fa(Math.max(0, ora - da)) : B.attende(t.durata(ora - da)))
    this.risposta.mostra(r, lingua, { ora, sparita: r === this.orfana, scarta: () => { bozze.delete(chiaveBozza(r)); this.orfana = null; this.id = this.richieste[0]?.id ?? null; this.disegna() } })
  }
}
