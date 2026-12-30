// Il libro: la scheda di un agente, aperta su una pagina di pergamena. Stretto: sale dal basso; largo: è la pagina di destra.
// Non è modale: la sala resta viva, e un clic su un altro gatto cambia pagina.
//
// Ogni sezione si rifà solo quando cambiano i suoi dati; una riga senza dati non c'è. Le risposte sono quelle della
// bacheca (`Risposta`), con la stessa bozza.
import { testo as parole } from './testi.js'
import { MESTIERI, SCEGLIBILI, A_MANO } from './dati.js'
import { el, svg, scrivi, ridisegna, ritrai, POSA, Lungo, Risposta } from './bacheca.js'

const COLORI = 6, LARGO = 820
const lista = (v) => (Array.isArray(v) ? v : [])
const numero = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const frase = (v) => (typeof v === 'string' ? v.trim() : '')
const tieni = (...v) => v.filter(Boolean)

/** `claude-opus-5-6` si legge «Opus 5.6»; un id che non ha questa forma resta com'è. */
function nomeModello(id) {
  const m = /^(?:claude-)?(opus|sonnet|haiku|fable|mythos)-(\d{1,2})(?:-(\d{1,2}))?(?:-\d{8})?(\[1m\])?$/i.exec(id)
  return m ? `${m[1][0].toUpperCase()}${m[1].slice(1).toLowerCase()} ${m[2]}${m[3] ? '.' + m[3] : ''}${m[4] ? ' 1M' : ''}` : id
}
const gettoni = (n) => (n < 1000 ? String(n) : n < 1e6 ? Math.round(n / 1000) + 'K' : (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M')

/* I fregi, disegnati a penna: il cimasello in alto, l'angolo della pagina, il rosone in filigrana, il piedistallo. */
const cimasa = () => svg('0 0 240 26', 'gl-cimasa',
  ['path', { d: 'M4 20h84M152 20h84', class: 'filo' }], ['path', { d: 'M88 20c9 0 12-7 20-7M152 20c-9 0-12-7-20-7', class: 'filo' }],
  ['path', { d: 'M120 3c4 5 5 8 5 12s-2 6-5 8c-3-2-5-4-5-8s1-7 5-12Z' }], ['path', { d: 'M113 20c-6 1-11-2-13-8 6-1 11 2 13 8ZM127 20c6 1 11-2 13-8-6-1-11 2-13 8Z' }],
  ['path', { d: 'M4 20l4-3 4 3-4 3ZM236 20l-4-3-4 3 4 3Z' }])
const angolo = (dove) => svg('0 0 44 44', 'gl-angolo ' + dove,
  ['path', { d: 'M2 42V8c0-4 2-6 6-6h34M7 42V13c0-4 2-6 6-6h29', class: 'filo' }], ['path', { d: 'M7 7c8 0 14 4 15 13-8 0-14-5-15-13Z' }], ['path', { d: 'M20 7c4 3 8 3 12 0M7 20c3 4 3 8 0 12', class: 'filo' }])
const rosone = () => svg('-50 -50 100 100', 'gl-rosone', ...Array.from({ length: 12 }, (_, i) => ['path', { d: 'M0 0C9-14 9-32 0-47-9-32-9-14 0 0Z', class: 'filo', transform: `rotate(${i * 30})` }]), ['circle', { r: '30', class: 'filo' }], ['circle', { r: '48', class: 'filo' }])
const piedistallo = () => svg('0 0 120 44', 'gl-piedistallo',
  ['ellipse', { cx: '60', cy: '36', rx: '37', ry: '7.5', fill: '#3b1a10' }], ['path', { d: 'M27 25c2 6 5 8 5 11 0 4 13 7 28 7s28-3 28-7c0-3 3-5 5-11Z', fill: '#8e3324' }],
  ['path', { d: 'M32 35c0 4 13 7 28 7s28-3 28-7', fill: 'none', stroke: '#e2b45c', 'stroke-width': '2' }], ['path', { d: 'M38 30l5 5 5-4 6 5 6-4 6 4 6-5 5 4 5-5', fill: 'none', stroke: '#e2b45c', 'stroke-width': '1.4' }],
  ['ellipse', { cx: '60', cy: '18', rx: '46', ry: '12', fill: '#6d2519' }], ['ellipse', { cx: '60', cy: '15', rx: '46', ry: '12', fill: '#e2b45c' }],
  ['ellipse', { cx: '60', cy: '14.4', rx: '42', ry: '10', fill: '#b98a63' }], ['ellipse', { cx: '60', cy: '13.6', rx: '38', ry: '8.4', fill: '#efe0c2' }])
const croce = () => svg('0 0 16 16', 'gb-freccia', ['path', { d: 'M4 4l8 8M12 4l-8 8' }])

/** Una sezione: il titolo su una fascia d'inchiostro che sfuma, e sotto il contenuto. */
class Sezione {
  constructor(classe, ...figli) {
    this.titolo = el('h3')
    this.corpo = el('div', { class: 'gl-corpo' }, ...figli)
    this.el = el('section', { class: 'gl-sez ' + classe }, this.titolo, this.corpo)
    this.vedi(false)
  }
  vedi(si, titolo) { this.el.hidden = !si; if (titolo) scrivi(this.titolo, titolo) }
  /** Rifà il contenuto solo se `dati` è cambiato. `fa` dà i nodi; nessun nodo: la sezione non c'è. */
  rifai(titolo, dati, fa) {
    const firma = titolo + JSON.stringify(dati)
    if (firma === this.firma) return
    this.firma = firma
    const nodi = fa()
    this.vedi(nodi.length > 0, titolo)
    ridisegna(this.corpo, nodi, this.el.closest('[role="dialog"]'))
  }
}

export class Libro {
  /**
   * `radice`: il contenitore della sala (se ne misura la larghezza). `azioni`: come la bacheca, più `invia`, `cambiaGatto`
   * e, se c'è, `chiuso()`: il libro si è chiuso.
   */
  constructor(radice, azioni) {
    Object.assign(this, { radice, azioni, chiave: null, risposte: new Map() })
    this.nome = el('h2', { id: 'gl-nome' })
    this.sotto = el('p', { class: 'gl-dove' })
    this.stato = el('p', { class: 'gl-stato' })
    this.mestiere = el('p', { class: 'gl-mestiere' })
    this.tela = el('canvas', { width: '232', height: '232', 'aria-hidden': 'true' })
    this.x = el('button', { class: 'gl-chiudi', 'data-k': 'gl:chiudi', onclick: () => this.chiudi() }, croce())
    this.chiede = new Sezione('gl-chiede')
    this.testo = new Lungo('gl-compito'); this.richiesta = new Lungo('gl-richiesta')
    this.dettoTitolo = el('h4'); this.detto = el('div', { class: 'gl-detto' }, this.dettoTitolo, this.richiesta.el)
    this.vivo = el('div', { class: 'gl-vivo' })
    this.adesso = new Sezione('gl-adesso', this.testo.el, this.vivo, this.detto)
    this.scheda = new Sezione('gl-scheda')
    this.sub = new Sezione('gl-elenco'); this.compiti = new Sezione('gl-elenco'); this.pr = new Sezione('gl-pr'); this.item = new Sezione('gl-elenco'); this.avviati = new Sezione('gl-elenco'); this.auto = new Sezione('gl-elenco')
    this.scrive = new Risposta(azioni, { libera: true, manda: (r, { testo, copia, giro, conferma }) => azioni.invia({ attore: r.attore, testo, giro, conferma, ...(copia && { copia }) }) })
    this.messaggio = new Sezione('gl-messaggio', this.scrive.el)
    this.aiutoGatto = el('p', { class: 'gl-aiuto' })
    this.gatti = el('div', { class: 'gl-gatti', role: 'group' }); this.colori = el('div', { class: 'gl-colori', role: 'group' })
    this.gattoNome = el('span')
    this.gatto = el('details', { class: 'gl-sez gl-gatto', ontoggle: () => this.armadio() }, el('summary', { 'data-k': 'gl:gatto' }, this.gattoNome), el('div', { class: 'gl-corpo' }, this.aiutoGatto, this.gatti, this.colori))
    this.foglio = el('div', { class: 'gl-foglio' }, el('div', { class: 'gl-pagina' }, angolo('su'), angolo('su dx'),
      el('header', { class: 'gl-testa' }, el('div', { class: 'gl-figura' }, rosone(), piedistallo(), this.tela),
        el('div', { class: 'gl-titoli' }, cimasa(), this.nome, this.sotto, this.stato, this.mestiere)),
      this.chiede.el, this.adesso.el, this.scheda.el, this.pr.el, this.sub.el, this.compiti.el, this.avviati.el, this.item.el, this.auto.el, this.messaggio.el, this.gatto))
    this.vai = el('button', { class: 'g-tasto', 'data-k': 'gl:apri', onclick: () => this.a?.apri && azioni.apri(this.a.apri) })
    this.piede = el('footer', { class: 'gl-piede' }, this.vai)
    this.el = el('div', { class: 'g-libro', role: 'dialog', 'aria-labelledby': 'gl-nome', tabindex: '-1' }, el('div', { class: 'gl-legatura' }, this.foglio, this.x, this.piede))
    this.tasti = (e) => { if (e.key === 'Escape' && !e.defaultPrevented && !e.isComposing) { e.preventDefault(); this.chiudi() } }
    this.misura = this.misura.bind(this)
    this.occhio = new ResizeObserver(this.misura)
  }
  get aperto() { return this.chiave !== null }

  /** Sta sopra il suo contenitore, attaccato alla finestra. */
  misura() {
    const r = this.radice.getBoundingClientRect(), w = r.width || innerWidth, largo = w >= LARGO
    this.el.classList.toggle('largo', largo)
    this.casa.dataset.libro = largo ? 'largo' : 'basso'
    this.el.style.setProperty('--gl-x', Math.max(0, largo ? innerWidth - r.right : r.left) + 'px')
    this.el.style.setProperty('--gl-w', Math.min(w, innerWidth) + 'px')
  }

  /**
   * `contorno`: quello che dell'agente sta fuori dal suo attore, tutto facoltativo: `{ lingua, ora, dove, richieste, sub: [{ cosa, modello, da }],
   * compiti: [{ cosa, da }] (the background commands), altri: { agenti, comandi } (how many more of the two are at work),
   * avviati: [{ nome, stato, modello, da, chiave, apri }], item: [{ numero, titolo, stato }], automazioni: [{ nome, regola, attiva, prossima }] }`.
   */
  apri(attore, contorno = {}) {
    if (!attore) return
    const f = document.activeElement
    if (!this.aperto) {
      this.casa = this.radice.closest('.gilda') || this.radice
      this.tornaA = f && f !== document.body ? f : null
      this.radice.append(this.el)
      this.occhio.observe(this.radice)
      addEventListener('resize', this.misura)
      document.addEventListener('keydown', this.tasti)
      this.misura()
    } else if (!this.el.contains(f) && f !== document.body) this.tornaA = f
    if (this.chiave !== attore.chiave) {
      this.chiave = attore.chiave
      this.voluto = null
      this.testo.aperto = this.richiesta.aperto = false
      this.gatto.open = false
      for (const [id, r] of this.risposte) { r.butta(); this.risposte.delete(id) }
      this.foglio.scrollTop = 0
    }
    this.aggiorna(attore, contorno)
    this.el.focus({ preventScroll: true })
  }
  chiudi() {
    if (!this.aperto) return
    const chiave = this.chiave, dentro = this.el.contains(document.activeElement) || document.activeElement === document.body
    this.chiave = null
    this.occhio.disconnect()
    removeEventListener('resize', this.misura)
    document.removeEventListener('keydown', this.tasti)
    this.scrive.stacca()
    for (const [id, r] of this.risposte) { r.butta(); this.risposte.delete(id) }
    this.el.remove()
    delete this.casa.dataset.libro
    // Il gatto premuto può essere stato ridisegnato: si cerca quello con la stessa chiave.
    if (dentro) (this.tornaA?.isConnected ? this.tornaA : [...document.querySelectorAll('[data-chi]')].find((n) => n.dataset.chi === chiave))?.focus({ preventScroll: true })
    this.tornaA = null
    this.azioni.chiuso?.()
  }

  /** Dati nuovi per chi è in pagina. Di un altro agente non fa niente. */
  aggiorna(attore, contorno = {}) {
    if (!this.aperto || attore?.chiave !== this.chiave) return
    const c = contorno || {}, a = this.a = attore, ora = numero(c.ora) ?? Date.now(), t = this.t = parole(c.lingua), L = t.libro
    this.c = c
    this.el.lang = c.lingua || 'en'
    const richieste = lista(c.richieste).filter((r) => r && r.chiave === a.chiave)
    this.testata(a, c, ora)
    this.domande(a, richieste, c, ora)

    const testo = frase(a.testo) || frase(a.fa)
    this.testo.mostra(testo === frase(a.domanda) && richieste.length ? '' : testo, t.risposta)
    scrivi(this.dettoTitolo, L.richiesta)
    this.richiesta.mostra(frase(a.richiesta), t.risposta)
    this.detto.hidden = !frase(a.richiesta)
    this.corrente(a, L)
    this.adesso.vedi(!this.testo.el.hidden || !this.detto.hidden || this.vivo.childNodes.length > 0, a.stato === 'lavoro' ? L.adesso : L.compito)

    this.dati(a, c, ora, t)
    this.tiraPr(a.pr, t)
    this.elenchi(a, c, ora, t)

    const scrive = a.risponde === true && !richieste.some((r) => r.modo === 'messaggio')
    this.messaggio.vedi(scrive, L.messaggio)
    if (scrive) this.scrive.mostra({ id: 'messaggio:' + a.chiave, sessione: a.sessione, attore: a, tipo: 'messaggio', modo: 'messaggio', chi: a.breve || a.nome, titolo: '', quesiti: [], apri: a.apri }, c.lingua, { ora })
    else this.scrive.stacca()

    this.vesti(a, L)
    scrivi(this.vai, L.apri)
    this.piede.hidden = !a.apri
    this.x.title = L.chiudi; this.x.setAttribute('aria-label', L.chiudi)
  }

  testata(a, c, ora) {
    const t = this.t, L = t.libro, passato = numero(a.da) === null ? '' : t.durata(ora - a.da)
    scrivi(this.nome, a.nome || a.breve || t.tipi.attesa)
    this.nome.title = a.nome || ''
    const sotto = tieni(frase(c.dove), frase(a.server)).filter((s, i, v) => v.indexOf(s) === i).join(' · ')
    scrivi(this.sotto, sotto); this.sotto.hidden = !sotto; this.sotto.title = sotto
    this.stato.className = 'gl-stato s-' + a.stato
    const tempo = a.stato === 'finito' && numero(a.fine) !== null ? t.fa(Math.max(0, ora - a.fine)) : passato
    const firma = [t.stati[a.stato], tempo].join('|')
    if (this.stato._f !== firma) { this.stato._f = firma; this.stato.replaceChildren(...tieni(el('i', { 'aria-hidden': 'true' }), el('b', {}, t.stati[a.stato] || a.stato), tempo && el('span', {}, tempo))) }
    const i = MESTIERI.indexOf(a.mestiere), nome = t.mestieri[a.mestiere]
    this.mestiere.hidden = !nome
    if (nome && this.mestiere._f !== nome) {
      this.mestiere._f = nome
      const icona = el('i', { 'aria-hidden': 'true' })
      icona.style.setProperty('--c', i % 4); icona.style.setProperty('--r', Math.floor(i / 4))
      this.mestiere.replaceChildren(icona, nome)
    }
  }
  domande(a, richieste, c, ora) {
    const vive = new Set(richieste.map((r) => r.id))
    for (const [id, r] of this.risposte) if (!vive.has(id)) { r.butta(); this.risposte.delete(id) }
    for (const r of richieste) {
      let v = this.risposte.get(r.id)
      if (!v) { this.risposte.set(r.id, (v = new Risposta(this.azioni))); this.chiede.corpo.append(v.el) }
      v.mostra(r, c.lingua, { ora })
    }
    // Aspetta, ma nessuna richiesta dice cosa: almeno la domanda si legge.
    const sola = !richieste.length && a.stato === 'aspetta' ? frase(a.domanda) : ''
    if (sola || this.sola) { this.sola ??= el('p', { class: 'gr-domanda' }); scrivi(this.sola, sola); if (sola) this.chiede.corpo.append(this.sola); else this.sola.remove() }
    this.chiede.vedi(richieste.length > 0 || Boolean(sola), a.stato === 'errore' ? this.t.tipi.errore : richieste.length && richieste.every((r) => numero(r.mandata) !== null) ? this.t.bacheca.mandata : this.t.libro.chiede)
  }
  corrente(a, L) {
    const s = a.strumento, d = a.todo, totale = numero(d?.totale) || 0, fatti = Math.min(numero(d?.fatti) || 0, totale)
    const firma = JSON.stringify([s, d, L.todo])
    if (this._vivo === firma) return
    this._vivo = firma
    const nodi = []
    if (frase(s?.nome)) nodi.push(el('p', { class: 'gl-strumento' }, el('span', {}, L.strumento), el('b', {}, s.nome), frase(s.cosa) ? el('code', { title: s.cosa }, s.cosa) : null))
    if (totale > 0) {
      const barra = el('i'); barra.style.width = (fatti / totale) * 100 + '%'
      nodi.push(el('div', { class: 'gl-todo' }, el('p', {}, el('span', {}, L.todo), el('b', {}, L.todoConta(fatti, totale))), el('div', { class: 'gl-barra', 'aria-hidden': 'true' }, barra), frase(d.ora) ? el('p', { class: 'gl-ora' }, d.ora) : null))
    }
    this.vivo.replaceChildren(...nodi)
    this.vivo.hidden = !nodi.length
  }
  dati(a, c, ora, t) {
    const L = t.libro, pct = numero(a.contestoPct), usati = numero(a.contesto), righe = []
    const riga = (nome, valore, titolo, largo, extra) => { if (valore) righe.push({ nome, valore, titolo: titolo || valore, largo, extra }) }
    riga(L.modello, nomeModello(frase(a.modello)), frase(a.modello))
    riga(L.sforzo, t.sforzi[a.sforzo] || frase(a.sforzo))
    riga(L.agente, frase(a.agente))
    riga(L.turno, a.stato !== 'riposo' && numero(a.durata) !== null ? t.durata(a.durata) : '')
    riga(L.contesto, tieni(pct !== null && Math.round(pct) + '%', usati && gettoni(usati)).join(' · '), '', true, pct)
    if (frase(a.scheda) && a.scheda !== a.nome) riga(L.spazio, a.scheda, '', true)
    this.scheda.rifai(L.scheda, righe, () => (righe.length ? [el('dl', {}, ...righe.map((r) => {
      const barra = numero(r.extra) === null ? null : el('div', { class: 'gl-barra' + (r.extra >= 80 ? ' piena' : ''), 'aria-hidden': 'true' }, el('i'))
      if (barra) barra.firstChild.style.width = Math.max(0, Math.min(100, r.extra)) + '%'
      return el('div', { class: r.largo ? 'largo' : null }, el('dt', {}, r.nome), el('dd', { title: r.titolo }, r.valore), barra)
    }))] : []))
  }
  tiraPr(pr, t) {
    const n = numero(pr?.numero), titolo = frase(pr?.titolo), basso = (s) => frase(s).toLowerCase()
    this.pr.rifai(t.libro.pr, pr || null, () => {
      if (n === null && !titolo) return []
      const c = basso(pr.controlli), male = /fail|error/.test(c), bene = /succ|pass/.test(c)
      return [el('p', { class: 'gl-pr-riga' }, n === null ? null : el('b', {}, '#' + n), el('span', {}, titolo)),
        el('p', { class: 'gl-segni' }, ...tieni(frase(pr.stato) && el('span', {}, t.prStati[basso(pr.stato)] || pr.stato), c && c !== 'none' && el('span', { class: male ? 'male' : bene ? 'bene' : null }, t.prControlli[c] || pr.controlli)))]
    })
  }
  elenchi(a, c, ora, t) {
    const L = t.libro, MAX = 6
    const voci = (v, fa, fuori = 0) => { const n = Math.max(0, v.length - MAX) + fuori; return v.length ? [el('ul', {}, ...v.slice(0, MAX).map((x, i) => el('li', {}, ...fa(x, i)))), ...(n ? [el('p', { class: 'gl-aiuto' }, L.altri(n))] : [])] : [] }
    const segno = (classe) => el('i', { class: 's-' + classe, 'aria-hidden': 'true' })
    const coda = (...v) => el('small', {}, tieni(...v).join(' · '))

    const sub = lista(c.sub).filter((s) => frase(s?.cosa)).map((s) => [s.cosa, nomeModello(frase(s.modello)), numero(s.da) === null ? '' : t.durata(ora - s.da)])
    const fuori = numero(c.altri?.agenti) || 0, quanti = Math.max(numero(a.sub) || 0, sub.length + fuori)
    this.sub.rifai(L.sub, [quanti, sub, fuori], () => (sub.length ? voci(sub, ([cosa, m, d]) => [segno('lavoro'), el('span', {}, cosa), coda(m, d)], fuori) : quanti ? [el('p', {}, L.subConta(quanti))] : []))

    const compiti = lista(c.compiti).filter((x) => frase(x?.cosa)).map((x) => [x.cosa, numero(x.da) === null ? '' : t.durata(ora - x.da)]), senza = numero(c.altri?.comandi) || 0
    this.compiti.rifai(L.comandi, [compiti, senza], () => (compiti.length ? voci(compiti, ([cosa, d]) => [segno('lavoro'), el('span', {}, cosa), coda(d)], senza) : senza ? [el('p', {}, L.comandiConta(senza))] : []))

    const avviati = lista(c.avviati).filter((x) => frase(x?.nome))
    this.avviati.rifai(L.avviati, avviati.map((x) => [x.nome, x.stato, x.modello, numero(x.da) === null ? '' : t.durata(ora - x.da), x.chiave, Boolean(x.apri)]), () => voci(avviati, (x, i) => {
      const premi = x.chiave ? () => this.azioni.scegli(x.chiave) : x.apri ? () => this.azioni.apri(x.apri) : null
      return [segno(x.stato), premi ? el('button', { class: 'g-filo', 'data-k': 'av:' + (x.chiave || i), onclick: premi }, x.nome) : el('span', {}, x.nome), coda(t.figliStati[x.stato], nomeModello(frase(x.modello)), numero(x.da) === null ? '' : t.durata(ora - x.da))]
    }))

    const item = lista(c.item).filter((x) => frase(x?.titolo)).map((x) => [numero(x.numero), x.titolo, x.stato])
    this.item.rifai(L.item, item, () => voci(item, ([n, titolo, s]) => [segno({ needs_you: 'aspetta', in_progress: 'lavoro', blocked: 'errore' }[s] || 'riposo'), el('span', {}, titolo), coda(n !== null && '#' + n, t.itemStati[s])]))

    const auto = lista(c.automazioni).filter((x) => frase(x?.nome)).map((x) => [x.nome, frase(x.regola), x.attiva !== false, x.attiva !== false && numero(x.prossima) !== null && x.prossima > ora ? L.prossima(t.durata(x.prossima - ora)) : ''])
    this.auto.rifai(L.automazioni, auto, () => voci(auto, ([nome, regola, attiva, poi]) => [segno(attiva ? 'finito' : 'riposo'), el('span', {}, nome), coda(attiva ? L.attiva : L.ferma, regola, poi)]))
  }

  /* ——— L'armadio: diciotto gatti, sei colori ——— */
  vesti(a, L) {
    // Finché il quadro non porta la scelta appena fatta, vale quella premuta.
    const v = this.voluto
    if (v && ((v.p === a.personaggio && v.v === a.variante) || Date.now() - v.quando > 8000)) this.voluto = null
    const { p, v: colore } = this.voluto || { p: a.personaggio, v: a.variante || 0 }
    ritrai(this.tela, this.azioni, p, colore, POSA[a.stato] ?? 4)
    scrivi(this.gattoNome, L.gatto); scrivi(this.aiutoGatto, L.gattoDice)
    this.gatti.setAttribute('aria-label', L.gatti); this.colori.setAttribute('aria-label', L.colori)
    const firma = [p, colore, L.gatto].join('/')
    if (this.gatto.open && this._armadio !== firma) this.armadio(p, colore)
  }
  armadio(p = this.voluto?.p ?? this.a?.personaggio, v = this.voluto?.v ?? this.a?.variante ?? 0) {
    if (!this.gatto.open || !this.a) return
    const L = this.t.libro
    this._armadio = [p, v, L.gatto].join('/')
    const casella = (i, dove, scelta, dice) => {
      let b = dove.children[i]
      if (!b) dove.append((b = el('button', { class: 'gl-casella', 'data-k': dove.className + i, onclick: () => (dove === this.gatti ? this.cambia(SCEGLIBILI[i], null) : this.cambia(null, i)) }, el('canvas', { width: '232', height: '232', 'aria-hidden': 'true' }))))
      b.setAttribute('aria-pressed', String(scelta)); b.setAttribute('aria-label', dice); b.title = dice
      return b
    }
    // Uno alla volta: ogni foglio è grande. Un gatto senza immagine non si offre.
    const colori = Array.from({ length: COLORI }, (_, i) => casella(i, this.colori, i === v, L.coloreN(i + 1)))
    const gatti = SCEGLIBILI.map((g, i) => casella(i, this.gatti, g === p, L.gattoN(i + 1)))
    const giro = (this._giro = {})
    ;(async () => {
      for (const [b, pp, vv] of [...gatti.map((b, i) => [b, SCEGLIBILI[i], 0]), ...colori.map((b, i) => [b, p, i])]) {
        if (this._giro !== giro) return
        const c = await ritrai(b.firstChild, this.azioni, pp, vv, 4, true)
        b.hidden = c === false
      }
    })()
  }
  cambia(p, v) {
    const ora = this.voluto || { p: this.a.personaggio, v: this.a.variante || 0 }
    // Un gatto che si sceglie solo a mano ha colori suoi: si comincia dal primo.
    const suoi = p !== null && p !== ora.p && A_MANO.includes(p)
    this.voluto = { p: p ?? ora.p, v: v ?? (suoi ? 0 : ora.v), quando: Date.now() }
    this.azioni.cambiaGatto(this.chiave, this.voluto.p, this.voluto.v)
    this.vesti(this.a, this.t.libro)
  }
}
