// La Gilda: dai dati del worker alla scena. La usano il pannello (avvio.js) e la scheda grande (scheda.js).
// Sta in piedi da sola: del resto del plugin usa solo i nomi delle richieste al worker.
import { Teatro, ritratto } from './teatro.js'
import { Bacheca } from './bacheca.js'
import { Libro } from './libro.js'
import { scena, recenti, partenze, stessiPosti, assegna, continuita, mestiereDi, testoRisposta, aperti, ricevente } from './dati.js'
import { NOMI_SCENE } from './palco.js'
import { testo } from './testi.js'

const ICONA = { codice: 0, ricerca: 1, server: 2, dati: 3, revisione: 4, prova: 5, rilascio: 6, disegno: 7, testi: 8, soldi: 9, piano: 10, posta: 11, riparo: 12, generico: 13 }
const SEGNO = { aspetta: 0, errore: 1, finito: 2, capo: 3, veglia: 5 }
const STATI = ['aspetta', 'errore', 'lavoro', 'finito', 'riposo']
/** The drawings follow one another every five seconds: after a longer pause (the screen off, another tab) nobody saw what happened meanwhile. */
const PAUSA = 30000
/** A background command younger than this does not change the size of the hall (`disponi`): most of the short ones are over by then. */
const FRESCO = 60000
const e = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const el = (tag, classe, padre) => { const n = document.createElement(tag); if (classe) n.className = classe; padre?.append(n); return n }
const impronta = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0 }
/** Il modello in breve: «claude-opus-5-6» è «Opus 5.6», «gpt-6.3-astra» è «GPT 6.3 Astra». */
export function modelloBreve(id) {
  const p = String(id || '').replace(/^.*\//, '').replace(/\[.*$/, '').replace(/-\d{6,}$/, '').replace(/^claude-/, '').split('-').filter(Boolean), fuori = []
  for (const x of p) if (/^\d+$/.test(x) && /^\d+$/.test(fuori.at(-1) || '')) fuori[fuori.length - 1] += '.' + x; else fuori.push(x)
  return fuori.map((x) => (/^(gpt|glm|ai)$/i.test(x) ? x.toUpperCase() : x[0].toUpperCase() + x.slice(1))).join(' ')
}
/** How the worker ends the reason of a choice that may have reached the bot all the same (`FORSE` in fonti.ts). */
const FORSE = 'the choice may have reached it.'
/** Una promessa che finisce sempre: oltre il tempo dato è un errore da dire, non un'attesa senza fine. */
const entro = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(Object.assign(new Error('timeout'), { code: 'timeout' })), ms))])

export class Gilda {
  /** `sopra()`: quanta altezza occupa quello che resta fermo in alto; `sotto()`: in basso. */
  constructor(radice, { api, lingua = 'en', sopra = () => 0, sotto = () => 0 }) {
    Object.assign(this, { radice, api, sopra, sotto })
    radice.classList.add('gilda')
    this.T = testo(lingua); this.lingua = lingua
    this.q = null; this.extra = null; this.volti = {}; this.s = null; this.filtro = ''; this.foto = new Map(); this.viva = false
    this.testa = el('div', 'g-testa', radice)
    this.testa.setAttribute('role', 'toolbar')
    this.casaBacheca = el('div', 'g-casa-bacheca', radice)
    this.palco = el('div', 'g-palco', radice)
    this.vuoto = el('div', 'g-vuoto', this.palco)
    this.nota = el('div', 'g-nota', radice)
    this.nota.setAttribute('role', 'status'); this.nota.hidden = true
    const azioni = {
      rispondi: (x) => this.rispondi(x), invia: (x) => this.invia(x), apri: (b) => this.apri(b), scegli: (k) => this.scegli(k),
      ritratto: (c, p, v, posa, busto) => ritratto(c, p, v, posa, busto), attivaInvio: () => this.attivaInvio(),
      cambiaGatto: (k, p, v) => this.cambiaGatto(k, p, v), chiuso: () => { if (this.teatro) { this.teatro.scelto = ''; this.teatro.targhette() } this.aperto = '' }
    }
    this.bacheca = new Bacheca(this.casaBacheca, azioni)
    this.libro = new Libro(radice, azioni)
    this.testa.addEventListener('click', (ev) => {
      const b = ev.target.closest?.('button')
      if (!b) return
      if ('filtro' in b.dataset) { this.filtro = this.filtro === b.dataset.filtro ? '' : b.dataset.filtro; this.disegna() }
      if (b.dataset.scena) this.cambiaScena(b.dataset.scena)
    })
    this.calmo = matchMedia('(prefers-reduced-motion: reduce)')
    this.calmo.addEventListener('change', () => this.disegna())
    this.api.plugin.on('regia.cambiato', () => { if (this.viva && !document.hidden) void this.carica() })
    document.addEventListener('visibilitychange', () => this.respira())
    addEventListener('resize', () => { clearTimeout(this.tr); this.tr = setTimeout(() => this.viva && this.teatro?.ridisponi(true), 60) })
    this.pronta = this.ricorda()
  }
  async ricorda() {
    try {
      const [v, s] = await entro(Promise.all([this.api.storage?.get('gilda.volti'), this.api.storage?.get('gilda.scena')]), 1500)
      if (v && typeof v === 'object') this.volti = v
      if (NOMI_SCENE.includes(s)) this.scenaScelta = s
    } catch { /* Senza memoria si parte dalla taverna, coi gatti scelti dal nome. */ }
    this.scenaScelta ??= 'taverna'
  }
  /** Accesa solo quando si vede: niente letture né disegni dietro le quinte. */
  async accendi() {
    if (this.viva) return
    this.viva = true
    this.disegna()
    await this.pronta
    if (!this.viva) return
    this.respira()
  }
  spegni() { this.viva = false; this.libro.chiudi(); this.respira() }
  respira() {
    clearInterval(this.batte)
    const su = this.viva && !document.hidden
    this.fresca = this.dalVivo = false
    if (su) {
      this.teatro?.vai(); void this.carica()
      this.batte = setInterval(() => {
        if (Date.now() - this.disegnata >= PAUSA) { this.fresca = this.dalVivo = false; void this.carica() }
        void this.caricaExtra().then(() => this.disegna())
      }, 5000)
    } else {
      this.teatro?.ferma()
      // Aperta mentre non si vede (schermo bloccato): si legge una volta, così al ritorno la scena è già lì.
      if (this.viva && !this.q) void this.carica()
    }
  }
  cambiaLingua(l) { if (l === this.lingua) return; this.lingua = l; this.T = testo(l); this.disegna() }

  async carica() {
    // Una lettura alla volta: chi arriva intanto ne chiede un'altra alla fine.
    if (this.leggo) return void (this.ancora = true)
    this.leggo = true
    try {
      const [q] = await Promise.all([this.api.plugin.request('regia.quadro', {}, { timeoutMs: 120000 }), this.caricaExtra(), this.caricaConsegne()])
      if (q && Array.isArray(q.progetti)) { this.q = q; this.fresca = true }
      this.guasto = ''
    } catch (err) {
      console.error('[gilda]', err)
      this.guasto = String(err?.code || err?.message || err)
    }
    this.leggo = false
    this.disegna()
    if (this.ancora) { this.ancora = false; if (this.viva) void this.carica() }
  }
  /** Who got each choice that left. Without an answer the last ones stay: they do not change. */
  async caricaConsegne(timeoutMs = 20000) {
    try {
      const v = await this.api.plugin.request('gilda.consegne', {}, { timeoutMs })
      if (Array.isArray(v)) this.consegne = v
    } catch { /* The request says nothing of who got it, and then nobody is named. */ }
  }
  async caricaExtra() {
    try {
      const x = await this.api.plugin.request('gilda.extra', {}, { timeoutMs: 20000 })
      if (Array.isArray(x?.agenti) && Number.isFinite(x.quando) && (!this.extra || x.quando >= this.extra.quando)) this.extra = x
    } catch { /* Un guasto passeggero non cancella l'ultima lettura. */ }
    const x = this.extra
    clearTimeout(this.scadenzaExtra)
    if (!x || !x.agenti.some(a => a.risponde || a.domande?.length)) return
    // Anche se la prossima lettura tarda, non si risponde su dati vecchi.
    const scadi = () => {
      if (this.extra !== x) return
      this.extra = { ...x, agenti: x.agenti.map(a => ({ ...a, domande: [], risponde: false })) }
      this.disegna()
    }
    const resta = x.quando + 25001 - Date.now()
    if (resta > 0) this.scadenzaExtra = setTimeout(scadi, resta)
    else scadi()
  }

  /** A cat for whoever is in the hall (`vista`); the others Orca lists keep the one they had. */
  gatti(s, vista) {
    const chiavi = (x) => x.gruppi.flatMap((g) => [g.capo, ...g.attori]).filter(Boolean).map((a) => a.chiave)
    const nuovi = assegna(this.volti, chiavi(vista), { ora: Date.now(), q: this.q, noti: chiavi(s) })
    const firma = (v) => Object.keys(v).sort().map((k) => `${k}:${v[k].p}/${v[k].v}`).join('|')
    const cambiati = firma(nuovi) !== firma(this.volti)
    this.volti = nuovi
    if (cambiati) this.salvaVolti()
    return cambiati
  }
  salvaVolti() { clearTimeout(this.ts); this.ts = setTimeout(() => void this.api.storage?.set('gilda.volti', this.volti).catch(() => {}), 400) }

  disegna() {
    if (!this.viva) return
    this.intesta()
    if (!this.q) { this.scrivi(this.guasto ? 'errore' : 'carica'); return }
    const ora = Date.now(), memoria = (this.memoria = continuita(this.memoria, this.q, this.extra))
    const leggi = () => scena(this.q, { ora, extra: this.extra, volti: this.volti, memoria, consegne: this.consegne, partiti: this.partiti, file: this.file })
    // La scheda conosce tutti; in scena va solo chi conta adesso.
    let s = leggi(), vista = recenti(s)
    if (this.gatti(s, vista)) { s = leggi(); vista = recenti(s) }
    this.partiti = partenze(this.partiti, s, ora)
    vista.gruppi = stessiPosti(this.file, vista.gruppi)
    this.file = new Map(vista.gruppi.map((g) => [g.id, g.attori.map((a) => a.chiave)]))
    this.s = { ...s, conti: vista.conti, nascosti: vista.nascosti }
    this.attori = new Map(s.gruppi.flatMap((g) => [g.capo, ...g.attori].filter(Boolean).map((a) => [a.chiave, Object.assign(a, { dove: this.doveDi(g, a) })])))
    this.intesta()
    this.bacheca.mostra(s.richieste, { lingua: this.lingua, ora, attori: this.attori, mandate: s.mandate })
    const fermo = this.calmo.matches || Boolean(this.q.fermo)
    this.radice.classList.toggle('g-ferma', fermo)
    this.radice.classList.toggle('g-folla', s.conti.aspetta > 4)
    if (!this.attori.size) { this.libro.chiudi(); this.scrivi('nessuno'); this.teatro?.mostra([]); return }
    this.scrivi('')
    try {
      this.teatro ??= new Teatro(el('div', '', this.palco), { targa: (a, spezzato) => this.targa(a, spezzato), cartello: (g, n, forma) => this.cartello(g, n, forma), scegli: (k) => this.scegli(k), visibile: () => Math.max(420, innerHeight - this.sopra() - this.testa.offsetHeight - this.sotto()) })
    } catch (err) { console.error('[gilda]', err); this.guasto = 'webgl'; this.scrivi('errore'); return }
    const t = this.teatro
    t.fermo = fermo; t.filtro = this.filtro || null; t.scenaScelta = this.scenaScelta
    // Con qualcosa da decidere la bacheca occupa la cima: si accorcia la parete, e i gatti restano in vista.
    t.basso = s.richieste.length > 0 || Boolean(this.bacheca.tenuta)
    // Who left while nobody was looking, or before everything was read, is simply not there: only what happens now is played.
    t.mostra(vista.gruppi.map((g) => this.conPiccoli(g)), this.attori, Boolean(this.dalVivo) && ora - this.disegnata < PAUSA)
    this.disegnata = ora; this.dalVivo = Boolean(this.fresca && this.extra)
    this.recapita(t)
    if (this.aperto) { const a = this.attori.get(this.aperto); if (a) this.libro.aggiorna(a, this.contorno(a)); else this.libro.chiudi() }
    void this.caricaFoto()
  }
  /** I messaggi veri tra agenti, ognuno una volta sola. Quelli già lì all'apertura sono storia: non si recitano. */
  recapita(t) {
    const posta = this.extra?.posta
    if (!Array.isArray(posta)) return
    const primi = !this.recapitati, visti = this.recapitati ??= new Map(), ora = Date.now()
    const chi = new Map([...this.attori.values()].filter((a) => a.sessione).map((a) => [a.sessione, a.chiave]))
    const chiave = (x) => { const [s, sub] = String(x).split('/'), k = chi.get(s); return k && (sub ? `sub:${k}:${sub}` : k) }
    for (const m of posta) {
      if (visti.has(m.id)) continue
      visti.set(m.id, ora)
      if (!primi && ora - m.quando < 90000) t.recapita(chiave(m.da), chiave(m.a))
    }
    for (const [id, q] of visti) if (ora - q > 10 * 60000) visti.delete(id)
  }
  /**
   * I sub-agenti sono gattini apprendisti: stanno in un cerchio davanti a chi li ha chiamati, non sono un collega in più.
   * So are the background commands (`comando`), with a mark of their own. `quanti`: all of them, also those with no place.
   */
  conPiccoli(g) {
    // In ordine di arrivo: chi finisce non cambia posto.
    const con = (a) => {
      if (!a) return a
      const piccoli = (a.aiutanti || []).filter((x) => x.tipo === 'agente' || x.stato === 'lavoro').sort((x, y) => (x.da || 0) - (y.da || 0) || (x.id < y.id ? -1 : 1)).map((x) => {
        const comando = x.tipo === 'comando', nome = x.nome || (comando ? this.T.libro.comando : this.T.libro.sub)
        return {
          chiave: `sub:${a.chiave}:${x.id}`, padre: a.chiave, piccolo: true, comando, fresco: comando && Date.now() - x.da < FRESCO, nome, breve: nome, bot: false, stato: x.stato === 'finito' ? 'finito' : 'lavoro',
          mestiere: mestiereDi({ nome: x.nome }), da: x.da, modello: x.modello, aiutanti: [], seme: impronta(x.id), fa: x.nome || ''
        }
      })
      return Object.assign(a, { piccoli, quanti: piccoli.length + (a.altri?.agenti || 0) + (a.altri?.comandi || 0) })
    }
    return { ...g, capo: con(g.capo), attori: g.attori.map(con) }
  }
  scrivi(che) {
    const v = this.vuoto, T = this.T.vuoto
    if (v._che === che + this.lingua) return
    v._che = che + this.lingua
    v.hidden = !che
    v.innerHTML = !che ? '' : `<p>${e(T[che] || T.errore)}</p>${che === 'nessuno' ? `<p class="piu">${e(T.nessunoDice)}</p>` : ''}`
  }
  intesta() {
    const T = this.T, c = this.s?.conti || {}
    const tasti = STATI.filter((k) => c[k] || k === 'lavoro' || k === 'aspetta' || (k === 'riposo' && this.s?.nascosti)).map((k) => `<button type="button" class="g-conta g-c-${k}${c[k] ? '' : ' zero'}" data-filtro="${k}" data-k="gf:${k}"${['finito', 'errore', 'riposo'].includes(k) && this.s?.nascosti ? ` title="${e(T.nascosti(this.s.nascosti))}"` : ''} aria-pressed="${this.filtro === k}"><b>${c[k] || 0}</b><span>${e(T.stati[k])}</span></button>`).join('')
    const scene = NOMI_SCENE.map((k) => `<button type="button" data-scena="${k}" data-k="gs:${k}" aria-pressed="${k === this.scenaScelta}" title="${e(T.scene[k])}"><i class="g-vista-${k}"></i><span>${e(T.scene[k])}</span></button>`).join('')
    const h = `<div class="g-conti" role="group" aria-label="${e(T.filtri.nome)}">${tasti}</div><div class="g-scene" role="group" aria-label="${e(T.scene.nome)}">${scene}</div>`
    if (this.testa._h === h) return
    const fuoco = this.testa.contains(document.activeElement) ? document.activeElement.dataset.k : ''
    this.testa._h = h; this.testa.innerHTML = h
    if (fuoco) [...this.testa.querySelectorAll('[data-k]')].find((x) => x.dataset.k === fuoco)?.focus({ preventScroll: true })
  }
  /** `spezzato`: le due righe decise dal palco (righe.js), se il titolo non sta in una. */
  targa(a, spezzato) {
    if (a.piccolo) return this.targhina(a)
    const T = this.T, k = a.stato, tempo = k === 'finito' && a.fine ? Date.now() - a.fine : a.da ? Date.now() - a.da : null
    const segno = (n, classe = '') => `<span class="g-segno ${classe}" data-n="${n}"></span>`
    const r = k === 'aspetta' && !a.piccolo ? this.s?.richieste.find((x) => x.chiave === a.chiave) : null
    const tipo = r ? (['item', 'domanda', 'attesa'].includes(r.tipo) ? T.parola : T.tipi[r.tipo]) : T.parola
    const frase = r?.breve || a.domandaBreve || ''
    const bolla = k === 'aspetta' ? `<span class="g-dice"><u>${e(tipo)}</u>${frase ? `<span>${e(frase)}</span>` : ''}</span>` : ''
    const icona = k === 'lavoro' || k === 'aspetta' ? (k === 'lavoro' ? (a.attivita === 'veglia' ? segno(SEGNO.veglia) : `<span class="g-bolla" data-n="${ICONA[a.mestiere] ?? 13}"></span>`) : segno(SEGNO.aspetta, 'g-salta')) : k === 'riposo' ? '' : segno(SEGNO[k])
    const f = a.foto?.tipo === 'sua' ? this.foto.get(a.foto.bot) : null
    const faccia = f?.url && f.impronta === a.foto.impronta ? `<img alt="" src="${e(f.url)}">` : a.foto?.tipo === 'emoji' ? `<em>${e(a.foto.testo)}</em>` : ''
    const quanto = tempo === null ? '' : e(T.durata(tempo)), sveglio = k !== 'riposo', mod = sveglio ? modelloBreve(a.modello) : ''
    const zampe = a.quanti ?? a.piccoli?.length ?? 0, sotto = mod || quanto || zampe ? `<small>${mod ? `<s>${e(mod)}</s>` : ''}${quanto ? `<i>${quanto}</i>` : ''}${zampe ? `<i class="g-zampe">${zampe}</i>` : ''}</small>` : ''
    // Solo il titolo di un lavoro può andare su due righe; il nome di un bot sta accanto alla sua faccia, su una.
    const due = !a.bot, nome = (due && a.titolo) || a.breve || a.nome
    const scritto = due && spezzato ? spezzato.righe.map((x) => `<span class="g-riga">${e(x)}</span>`).join(spezzato.unione) : e(nome)
    return {
      html: `${bolla}${icona}<span class="g-nome"><span>${faccia}<b>${scritto}</b></span>${sotto}</span>`,
      righe: { nome, due, faccia: Boolean(faccia), sotto: mod ? [mod] : [], tempo: quanto ? T.durate : null, zampe },
      dice: [a.nome, T.stati[k] + (tempo === null ? '' : ' · ' + T.durata(tempo)), a.modello, ...this.aiuti(a), frase || (a.fa !== a.nome ? a.fa : '')].filter(Boolean).join('\n')
    }
  }
  /** How many helpers it has at work, in words: sub-agents, then background tasks. */
  aiuti(a) {
    const L = this.T.libro, n = (tipo) => (a.aiutanti || []).filter((x) => x.tipo === tipo && x.stato === 'lavoro').length
    const sub = n('agente') + (a.altri?.agenti || 0), compiti = n('comando') + (a.altri?.comandi || 0)
    return [sub && L.subConta(sub), compiti && L.comandiConta(compiti)].filter(Boolean)
  }
  /** Un gattino ha poco posto: solo il suo compito; il resto si legge passandoci sopra, o nella scheda di chi l'ha chiamato. */
  targhina(a) {
    const T = this.T, quanto = a.da ? T.durata(Date.now() - a.da) : '', padre = this.attori.get(a.padre)?.breve || ''
    return {
      html: `${a.stato === 'finito' ? `<span class="g-segno" data-n="${SEGNO.finito}"></span>` : a.comando ? `<span class="g-bolla g-compito" data-n="${ICONA.server}"></span>` : ''}<span class="g-nome"><span><b>${e(a.breve)}</b></span></span>`,
      righe: { nome: a.breve, faccia: false, sotto: [], zampe: 0 },
      dice: [a.nome, `${a.comando ? T.libro.comando : T.libro.sub}${padre ? ' · ' + padre : ''}`, T.stati[a.stato] + (quanto ? ' · ' + quanto : ''), a.modello].filter(Boolean).join('\n')
    }
  }
  /** The chat a bot leads its squad from, by the name it has in Orca's sidebar. Empty: not known. */
  chatDi(a) { return a.casa ? this.T.chatCasa : a.chat }
  /** The name of a squad: of a bot, its chat; of anybody else, or of nobody, the project. */
  insegna(g) { return g.capo?.bot ? this.chatDi(g.capo) || g.capo.breve || g.capo.nome : g.nome }
  /** Where somebody is, in the details. In the squad of a bot: the bot in its chat, the others in the project they work in. */
  doveDi(g, a) {
    if (!g.capo?.bot) return g.nome
    if (a !== g.capo) return a.dove
    const chat = this.chatDi(a)
    return chat === a.nome ? '' : chat
  }
  /** `forma`: the two lines the hall decided on (palco.js), when the sign has no room for one: `righe` of the title, or the count below it. */
  cartello(g, n, forma) {
    const nome = this.insegna(g), conto = n ? this.T.alLavoro(n) : ''
    const corona = g.capo ? '<u class="g-corona"></u>' : '', quanti = conto ? `<i>${e(conto)}</i>` : ''
    const [prima, seconda] = forma?.righe || []
    return {
      // The room of the count is always kept, as wide as its digits can be: the sign stays still when it comes and goes.
      righe: { nome, conto: this.T.alLavoro(Number('8'.repeat(String(n || 1).length))), corona: Boolean(g.capo) },
      html: forma ? `<span class="g-doppio"><em>${corona}<b>${e(prima)}</b></em>${forma.unione}<em>${seconda ? `<b>${e(seconda)}</b>` : ''}${quanti}</em></span>` : `<span>${corona}<b>${e(nome)}</b>${quanti}</span>`
    }
  }

  async caricaFoto() {
    for (const a of this.attori.values()) {
      const f = a.foto
      if (f?.tipo !== 'sua' || this.foto.get(f.bot)?.impronta === f.impronta) continue
      this.foto.set(f.bot, { impronta: f.impronta, url: '' })
      this.api.plugin.request('regia.foto', { bot: f.bot }).then((r) => {
        if (typeof r?.url === 'string' && /^data:image\/(png|jpeg|svg\+xml);base64,[A-Za-z0-9+/=]+$/.test(r.url)) { this.foto.set(f.bot, { impronta: f.impronta, url: r.url }); this.teatro?.targhette() }
      }).catch(() => this.foto.delete(f.bot))
    }
  }
  scegli(k) {
    if (!k) return this.libro.chiudi()
    // Un gattino apre la scheda di chi l'ha mandato: lì c'è l'elenco dei sub-agenti.
    if (k.startsWith('sub:')) k = [...this.attori.keys()].find((x) => k.startsWith(`sub:${x}:`)) || k
    const a = this.attori.get(k)
    if (!a) return
    if (this.aperto === k) return this.libro.chiudi()
    this.aperto = k
    this.teatro.scelto = k; this.teatro.targhette()
    this.libro.apri(a, this.contorno(a))
  }
  contorno(a) {
    const q = this.q, b = a.botId ? q.bot.find((x) => x.id === a.botId) : null
    // First those in the hall: of a bot that sent out hundreds the page lists only some.
    const sotto = [...this.attori.values()].filter((x) => x.capo === a.chiave).sort((x, y) => Number(x.partito) - Number(y.partito))
    return {
      lingua: this.lingua, ora: Date.now(), dove: a.dove, richieste: this.richieste().filter((r) => r.chiave === a.chiave),
      sub: a.aiutanti.filter((x) => x.tipo !== 'comando' && x.stato === 'lavoro').map((x) => ({ cosa: x.nome, modello: x.modello, da: x.da })),
      compiti: a.aiutanti.filter((x) => x.tipo === 'comando' && x.stato === 'lavoro').map((x) => ({ cosa: x.nome || this.T.libro.comando, da: x.da })), altri: a.altri,
      avviati: sotto.map((x) => ({ nome: x.nome, stato: x.stato, modello: x.modello, da: x.da, chiave: x.chiave, apri: x.apri })),
      item: aperti(q, b),
      automazioni: (b?.automazioni || (q.automazioni || []).filter((x) => a.botId && x.botId === a.botId)).map((x) => ({ nome: x.nome, regola: x.regola, attiva: x.attiva, prossima: x.prossima }))
    }
  }
  cambiaScena(k) {
    this.scenaScelta = k
    this.intesta(); this.teatro?.scena(k)
    void this.api.storage?.set('gilda.scena', k).catch(() => {})
  }
  cambiaGatto(k, p, v) {
    this.volti = { ...this.volti, [k]: { ...this.volti[k], p, v, visto: Date.now(), mio: true } }
    this.salvaVolti(); this.disegna()
  }
  avviso(testo) {
    this.nota.textContent = testo; this.nota.hidden = !testo
    clearTimeout(this.ta)
    if (testo) this.ta = setTimeout(() => this.avviso(''), 6000)
  }
  async apri(b) {
    if (!b) return
    let r
    try { r = await entro(this.api.plugin.request('regia.apri', b), 20000) } catch { r = null }
    if (!r?.aperto) this.avviso(r?.motivo || this.T.nonApre)
    else if (r.motivo) this.avviso(r.motivo)
  }
  /** What waits on the person, then the items already answered that the bot has not updated yet: those can still be looked at. */
  richieste() { return [...this.s.richieste, ...(this.s.mandate || [])] }
  async copia(testo) { try { await entro(navigator.clipboard.writeText(testo), 900); return true } catch { return false } }
  async rispondi({ richiesta: r, q = 0, scelte = [], testo: scritto = '', copia, giro, conferma }) {
    if (!this.richieste().includes(r)) return { stato: 'errore', motivo: this.T.risposta.sparita }
    const risposta = scritto || scelte.map((o) => testoRisposta(r, q, o)).filter(Boolean).join('\n')
    if (copia) { const ok = await this.copia(risposta); await this.apri(r.apri); return ok ? { stato: 'copiata' } : { stato: 'errore', motivo: this.T.nonCopia } }
    if (r.modo === 'messaggio') {
      const a = this.attori.get(r.chiave)
      if (!a?.risponde || a.sessione !== r.sessione) return { stato: 'errore', motivo: this.T.motivi.sessione }
      return this.consegnata(await this.manda(r.sessione, scritto, { r, giro, conferma }), r.chiave)
    }
    if (r.modo !== 'scelta' || !r.item) return { stato: 'errore', motivo: this.T.risposta.soloLi }
    // Più scelte partono una alla volta, come nella coda: Orca le riceve ognuna col suo nome.
    // `fatte` are those that did go out, `quale` the one that stopped the rest: Orca refused it, or never said how it ended.
    let partite = 0
    const fatte = []
    // Who got it, as the worker noted it: the menu may have changed after this page last read it. `quale` left at `quando`, or after `dal`.
    const verso = async (x) => {
      await this.caricaConsegne(3000)
      return ricevente(this.q, this.consegne, { numero: r.item.numero, server: r.server, apri: r.apri }, x)
    }
    let arrivata = null
    for (const o of scelte) {
      // The first of several options moves the request among the sent ones: the others still go.
      const ora = this.richieste().find(x => x.id === r.id)
      if (ora?.modo !== 'scelta' || ora.item?.evento !== r.item.evento || ora.item?.uid !== r.item.uid || ora.item?.impronta !== r.item.impronta ||
        JSON.stringify(ora.quesiti[q]) !== JSON.stringify(r.quesiti[q])) return { stato: 'errore', motivo: this.T.risposta.sparita, fatte }
      const dal = Date.now() - 1000
      // `titolo`: this page shows the title of the item whole, next to the buttons (`gr-voce`, bacheca.js). Without it the worker sends nothing.
      let x
      try { x = await entro(this.api.plugin.request('regia.scelta', { item: r.item.uid, evento: r.item.evento, q: r.item.q?.[q] ?? q, o, impronta: r.item.impronta || '', titolo: true }, { timeoutMs: 45000 }), 50000) } catch { x = { stato: 'forse' } }
      if (x?.stato === 'spento') return { stato: 'spento', fatte }
      if (x?.stato !== 'inviata') { void this.carica(); return x?.stato === 'forse' || String(x?.motivo).endsWith(FORSE) ? { stato: 'forse', fatte, quale: o, verso: await verso({ dal }) || r.destino } : { stato: 'errore', motivo: x?.motivo, fatte, quale: o } }
      arrivata = await verso({ quando: x.quando })
      if (!x.gia) partite++
      // Answered before, from here or from the Queue: the option that went out is `x.o`, not the one just pressed.
      else if (Number.isInteger(x.o) && x.o !== o) return { stato: 'gia', detto: r.quesiti[q]?.opzioni[x.o]?.etichetta, verso: arrivata }
      fatte.push(o)
    }
    return partite ? this.consegnata({ stato: 'inviata', fatte, verso: arrivata }, r.chiave) : { stato: 'inviata', fatte, verso: arrivata }
  }
  /** Partita davvero: in scena una colomba la porta a chi la aspettava. */
  consegnata(x, chiave) { if (x.stato === 'inviata') this.teatro?.posta(chiave); return x }
  async invia({ attore: a, testo, copia, giro, conferma }) {
    const ora = this.attori.get(a.chiave)
    if (!ora?.risponde || ora.sessione !== a.sessione) return { stato: 'errore', motivo: this.T.motivi.sessione }
    if (copia) { const ok = await this.copia(testo); await this.apri(a.apri); return ok ? { stato: 'copiata' } : { stato: 'errore', motivo: this.T.nonCopia } }
    return this.consegnata(await this.manda(a.sessione, testo, { giro, conferma }), a.chiave)
  }
  /**
   * `giro` counts the times the person asked to send again ("Answer again", "It arrived"): with it the number changes, and
   * only then. The same wait has the same number in every window, so the worker can tell a repeat from a new answer, and
   * asks before it sends again something whose outcome is unknown (`conferma`).
   */
  async manda(sessione, testo, { r, giro = 0, conferma } = {}) {
    const k = JSON.stringify([sessione, giro, testo])
    // A free message keeps its number only while its outcome is unknown.
    if (!r && this.invio?.k !== k) this.invio = { k, id: crypto.randomUUID() }
    const richiesta = r ? JSON.stringify([r.id, r.da, sessione, giro]) : this.invio.id
    let x
    try { x = await entro(this.api.plugin.request('gilda.invia', { sessione, testo, richiesta, ...(conferma && { conferma }) }, { timeoutMs: 45000 }), 50000) } catch { x = { stato: 'forse' } }
    if (x?.stato === 'forse') return { stato: 'forse', detto: x.testo }
    if (this.invio?.id === richiesta) this.invio = null
    if (x?.stato === 'inviata') return x
    if (x?.stato === 'gia') return { stato: 'gia', detto: x.testo }
    return { stato: 'errore', motivo: this.T.motivi[x?.motivo] || x?.motivo }
  }
  async attivaInvio() {
    const r = await entro(this.api.plugin.request('regia.botScelte', { bot: 'owner' }), 20000)
    return Boolean(r && 'invioScelte' in r && r.invioScelte)
  }
}
