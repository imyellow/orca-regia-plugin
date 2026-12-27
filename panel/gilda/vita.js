// Il regista: decide chi va da chi e a fare cosa. Ci si alza solo per qualcosa che è successo davvero (`recapita`: un
// messaggio, un risultato); senza, ognuno resta al suo posto, e chi riposa fa due chiacchiere da seduto. Gli animali e le scintille sono solo di contorno. Non disegna niente: riempie `voli` e `schizzi`.
import { tra } from './attori.js'
const R = Math.random
const uno = (v) => v[Math.floor(R() * v.length)]
const ORO = [1, 0.8, 0.42], AZZURRO = [0.45, 0.8, 1], VERDE = [0.45, 1, 0.5], FUOCO = [1, 0.55, 0.18]
const CORIANDOLI = [[1, 0.4, 0.35], [0.4, 0.9, 0.5], [0.4, 0.65, 1], ORO]
/** Cosa sprizza da ogni banco mentre ci si lavora: [x, y dal piede, colore, al secondo, spinta]. */
const BANCHI = { prova: [-24, -50, VERDE, 2.2, 'bolle'], rilascio: [17, -40, FUOCO, 5, 'faville'], riparo: [17, -40, FUOCO, 5, 'faville'], server: [27, -50, AZZURRO, 1.6, 'bolle'], codice: [-22, -44, AZZURRO, 1.6, 'bolle'], dati: [25, -40, [0.4, 1, 0.9], 1.4, 'bolle'], soldi: [-24, -46, ORO, 1.1, 'bolle'], ricerca: [26, -40, ORO, 0.8, 'bolle'] }

export class Vita {
  constructor() { this.prossima = 1.5; this.voli = []; this.schizzi = []; this.animale = tra(6, 14); this.posta = []; this.abitanti = '' }
  /** Una manciata di scintille che cadono. */
  scoppio(x, y, n, colori, forza = 60, s = 1) {
    if (this.schizzi.length > 260) return
    for (let i = 0; i < n; i++) { const a = R() * 6.283, f = forza * (0.35 + R() * 0.75) * s; this.schizzi.push({ x, y, vx: Math.cos(a) * f, vy: Math.sin(a) * f * 0.8 - forza * 0.7 * s, g: 130 * s, r: tra(1.6, 3.2) * s, c: uno(colori), t: 0, vita: tra(0.5, 1.1) }) }
  }
  cambia(teatro) { this.voli = []; this.posta = []; this.schizzi = []; this.abitanti = ''; void teatro }

  passa(dt, t, { attori, p }) {
    const vivi = [...attori.values()], s = p.s
    this.p = p; this.s = s; this.attori = attori
    this.smista(dt)
    this.prossima -= dt
    if (this.prossima <= 0) {
      const occupati = vivi.reduce((n, a) => n + (a.copione.length || a.fila.length ? 1 : 0), 0)
      this.prossima = tra(1.6, 4.2) / (1 + vivi.length / 14)
      if (occupati < 3 + vivi.length / 6) this.inventa(vivi)
    }
    for (const a of vivi) if (a.d.stato === 'lavoro' && a.posto.tipo === 'banco' && !a.fuori && a.mossa === 'scrive') {
      const b = BANCHI[a.d.mestiere]
      if (!b || R() > b[3] * dt || this.schizzi.length > 220) continue
      const x = a.posto.x + (b[0] + tra(-4, 4)) * s, y = a.posto.terra + b[1] * s
      if (b[4] === 'faville') this.scoppio(x, y, 3, [b[2]], 46, s)
      else this.schizzi.push({ x, y, vx: tra(-5, 5) * s, vy: -tra(12, 24) * s, g: 0, r: tra(1.8, 3.4) * s, c: b[2], t: 0, vita: tra(0.9, 1.6) })
    }
    // Dal cerchio dei gattini sale un poco di luce.
    for (const c of p.cerchi) if (R() < dt * 2.4 && attori.get(c.di) && this.schizzi.length < 220) { const g = R() * 6.283; this.schizzi.push({ x: c.x + Math.cos(g) * c.w * 0.5, y: c.y + Math.sin(g) * c.h * 0.5, vx: 0, vy: -tra(10, 22) * s, g: 0, r: tra(1.5, 2.8) * s, c: ORO, t: 0, vita: tra(1, 1.8) }) }
    for (const g of this.schizzi) { g.t += dt; g.vy += g.g * dt; g.x += g.vx * dt; g.y += g.vy * dt; g.a = Math.max(0, 1 - g.t / g.vita) * 0.95 }
    if (this.schizzi.some((g) => g.t > g.vita)) this.schizzi = this.schizzi.filter((g) => g.t <= g.vita)
    this.animali(dt, t)
  }

  /* ——— Le scene ——— */
  /** Per passare il tempo, senza alzarsi: brindisi, chiacchiere, un po' di musica. Mai chi lavora. */
  inventa(vivi) {
    const seduti = vivi.filter((a) => a.libero && a.quieto < 0 && a.mossa !== 'dorme' && a.d.stato === 'riposo' && a.posto.tipo === 'sedia'), idee = []
    for (const a of seduti) {
      const b = seduti.find((x) => x !== a && x.posto.tavolo === a.posto.tavolo)
      if (b) idee.push([1.6, () => this.brindisi(a, b)], [1.2, () => this.chiacchiera(a, b)])
      idee.push([0.35, () => this.musica(a, seduti)])
    }
    let r = R() * idee.reduce((n, x) => n + x[0], 0)
    for (const [peso, fa] of idee) if ((r -= peso) <= 0) return fa()
  }
  /** Un messaggio vero da `a` a `b`: glielo porta di persona appena possono tutti e due. */
  recapita(a, b, festa = false) { if (this.posta.length < 40) this.posta.push({ a, b, festa, t: 0 }) }
  smista(dt) {
    const occupati = new Set()
    this.posta = this.posta.filter((m) => {
      const { a, b } = m
      m.t += dt
      if (b.esce) return false
      // Chi non è in sala, chi aspetta te e chi è occupato da troppo manda la colomba.
      if (!a || a.esce || a.d.stato === 'aspetta' || m.t > 45) { this.colomba(b, a && !a.esce ? a : null); return false }
      if (occupati.has(a) || occupati.has(b) || !a.libero || b.fuori || b.copione.length) { occupati.add(a); return true }
      occupati.add(a); occupati.add(b)
      this.consegna(a, b, m.festa)
      return false
    })
  }
  pausa(...chi) { for (const a of chi) a.quieto = tra(9, 24) }
  /** Uno risponde a chi gli sta parlando, se non ha di meglio da fare. */
  risponde(a, copione) { if (a.libero && a.d.stato !== 'aspetta' && a.d.stato !== 'errore') { a.recita(copione); this.pausa(a) } }

  /** `m` porta le sue carte a `c`, gliele dà e torna. */
  consegna(m, c, festa = false) {
    this.pausa(m, c)
    m.recita([{ a: () => c.accanto(m.x), porta: true, corre: Boolean(m.d.piccolo) }, { posa: 'consegna', per: 0.9, guarda: c }, { fai: () => { this.scoppio((m.x + c.x) / 2, c.y - 26 * this.s, 8, [ORO], 40, this.s); this.risponde(c, [{ posa: festa ? 'festa' : 'ascolta', per: 1, guarda: m, emo: festa ? 'festa' : 'cuore', salto: festa ? 5 : 0 }, { posa: 'parla', per: 1.3, guarda: m }]) } }, { posa: 'ascolta', per: 1.7, guarda: c }, { posa: 'parla', per: 0.7, guarda: c, emo: festa ? 'scintilla' : R() < 0.4 ? 'trifoglio' : undefined }, { casa: true }])
  }
  brindisi(a, b) {
    this.pausa(a, b)
    const c = (io, tu, d) => [{ posa: 'seduto', per: d }, { posa: 'brinda', per: 1.2, guarda: tu, emo: d ? undefined : 'brindisi' }, { posa: 'beve', per: 1.4, guarda: tu }, { posa: 'ride', per: 1.6, guarda: tu, emo: d ? 'ride' : undefined }]
    a.recita(c(a, b, 0)); b.recita(c(b, a, 0.25))
  }
  chiacchiera(a, b) {
    this.pausa(a, b)
    a.recita([{ posa: ['ride', 'seduto'], ritmo: 1.6, per: 2.4, guarda: b, emo: 'puntini' }, { posa: 'seduto', per: 2.2, guarda: b }, { posa: 'ride', per: 1.6, guarda: b }])
    b.recita([{ posa: 'seduto', per: 2.3, guarda: a }, { posa: ['ride', 'seduto'], ritmo: 1.6, per: 2, guarda: a, emo: uno(['pesce', 'domanda', 'cuore']) }, { posa: 'beve', per: 1.8, guarda: a }])
  }
  /** Uno suona al suo posto; chi riposa lì vicino balla. */
  musica(a, seduti) {
    const s = this.s, { x, y } = a.posto, per = tra(6.5, 9)
    const pubblico = seduti.filter((b) => b !== a && b.libero && Math.hypot(b.x - x, b.y - y) < 330 * s).slice(0, 5)
    this.pausa(a, ...pubblico)
    const note = []
    for (let i = 0; i < Math.floor(per / 1.3); i++) note.push({ posa: 'suona', per: 1.3, salto: 2, dritto: true, emo: i % 2 ? undefined : 'note' })
    a.recita([...note, { posa: 'saluta', per: 0.9, dritto: true }])
    for (const b of pubblico) b.recita([{ posa: 'seduto', per: tra(0.6, 1.8), guarda: a }, { posa: ['balla', 'fermo'], ritmo: 2.6, per: per - 1.6, salto: 4, guarda: a, emo: R() < 0.6 ? uno(['note', 'cuore', 'ride']) : undefined }, { posa: 'ride', per: 1.4, guarda: a }])
  }
  /* ——— Quello che succede davvero ——— */
  /** Ha finito: salta di gioia e i vicini applaudono. Un gattino porta il risultato a chi l'ha chiamato: è lì che va davvero. */
  finito(a, capo) {
    const s = this.s || 1
    this.scoppio(a.x, a.y - 50 * s, 26, CORIANDOLI, 92, s)
    a.recita([{ posa: 'festa', per: 2, salto: 9, emo: 'festa' }])
    if (a.d.piccolo && capo) this.recapita(a, capo, true)
    if (a.d.piccolo) return
    let n = 0
    for (const b of this.attori?.values() || []) if (b !== a && b !== capo && b.libero && !b.d.piccolo && ['riposo', 'finito', 'lavoro'].includes(b.d.stato) && Math.hypot(b.x - a.x, b.y - a.y) < 240 * s && n++ < 3) b.recita([{ posa: 'fermo', per: tra(0.2, 0.7), guarda: a }, { posa: ['balla', 'fermo'], ritmo: 3.4, per: 1.5, guarda: a, emo: R() < 0.5 ? 'scintilla' : undefined }])
  }
  saluta(a) { if (a.esce || a.fuori || a.d.stato === 'errore' || a.d.stato === 'aspetta') return a.emo?.('cuore'); a.recita([{ posa: 'saluta', per: 1.3, salto: 6, emo: 'cuore', dritto: true }]) }
  /** Una risposta tua, o il messaggio di chi non può alzarsi (`chi`): la colomba la porta fino a lui. */
  colomba(a, chi = null) {
    const p = this.p, s = this.s
    if (!p) return
    const da = (chi ? chi.x > a.x : a.x > p.W / 2) ? 1 : -1, x0 = chi ? chi.x : da > 0 ? p.W + 40 * s : -40 * s, y0 = chi ? chi.y - 62 * s : Math.max(40, a.y - 260 * s)
    this.voli.push({ che: 'colomba', x: x0, y: y0, t: 0, vita: 1.9, passa: (o) => {
      const q = Math.min(1, o.t / 1.7), e = 1 - (1 - q) ** 2
      o.x = x0 + (a.x - x0) * e; o.y = y0 + (a.y - 62 * s - y0) * e - Math.sin(q * Math.PI) * 46 * s; o.verso = da > 0 ? 1 : -1; o.posa = Math.floor(o.t * 10) % 4
    }, fine: () => { this.scoppio(a.x, a.y - 56 * s, 14, [ORO, [1, 1, 1]], 54, s); if (!a.esce) { a.emo('cuore'); if (a.libero) a.recita([{ posa: 'festa', per: 1.4, salto: 7 }]) } } })
  }

  /* ——— Animali e cose che volano ——— */
  /** Tra alcune altezze a caso, quella dove attraversando si incontrano meno mobili. */
  corridoio(su, giu) {
    let meglio = su, min = Infinity
    for (let i = 0; i < 9; i++) {
      const y = tra(su, giu), [l, d] = this.p.scena.libero(y)
      let n = 0
      for (let k = 1; k < 40; k++) n += this.p.strade.peso(l + ((d - l) * k) / 40, y)
      if (n < min) { min = n; meglio = y }
    }
    return meglio
  }
  animali(dt, t) {
    const p = this.p, s = this.s, tipo = p.scena.tipo
    if (this.abitanti !== tipo + p.W) {
      this.abitanti = tipo + p.W; this.voli = this.voli.filter((v) => !v.casa)
      const n = Math.min(4, 2 + Math.floor(p.W / 600))
      if (tipo !== 'taverna') for (let i = 0; i < n; i++) {
        const libro = tipo === 'biblio', cx = p.W * (0.16 + (0.68 * (i + 0.5)) / n), cy = p.scena.su + (libro ? -30 : 20 + i * 40) * s, f = R() * 9
        this.voli.push({ casa: true, che: libro ? 'libro' : 'farfalla', x: cx, y: cy, t: 0, vita: Infinity, alto: libro ? 40 : 0, passa: (o) => {
          const q = o.t + f
          const nx = cx + Math.sin(q * (libro ? 0.22 : 0.5)) * p.W * 0.13 + Math.sin(q * 1.3) * 16 * s
          o.verso = nx < o.x ? 1 : -1; o.x = nx; o.y = cy + Math.sin(q * (libro ? 0.7 : 1.1)) * (libro ? 10 : 34) * s + Math.sin(q * 3.1) * (libro ? 2 : 6) * s
          o.posa = libro ? 8 + (Math.floor(q * 4) % 4) : 12 + (Math.floor(q * 9) % 2)
        } })
      }
    }
    this.animale -= dt
    if (this.animale < 0) {
      this.animale = tra(18, 42)
      // Un topolino attraversa la sala, si ferma a sgranocchiare, scappa. Il gatto più vicino se ne accorge.
      const y = this.corridoio(p.scena.su + 90 * s, p.H - 50 * s), [l, d] = p.scena.libero(y), da = R() < 0.5 ? 1 : -1, x0 = da > 0 ? l : d, x1 = da > 0 ? d : l, meta = x0 + (x1 - x0) * tra(0.25, 0.6)
      let sosta = tra(1.8, 3), visto = false
      this.voli.push({ che: 'topo', x: x0, y, t: 0, vita: 60, passa: (o, dt) => {
        const fermo = sosta > 0 && Math.abs(o.x - meta) < 5 * s
        o.verso = da > 0 ? -1 : 1
        if (fermo) { sosta -= dt; o.posa = 6 + (Math.floor(o.t * 4) % 2); if (!visto) { visto = true; let v = null; for (const a of this.attori.values()) if (a.libero && !a.emote && a.d.stato !== 'aspetta' && Math.hypot(a.x - o.x, a.y - o.y) < 190 * s && (!v || Math.abs(a.x - o.x) < Math.abs(v.x - o.x))) v = a; if (v) v.recita([{ posa: 'fermo', per: 1.6, guarda: o.x, emo: 'botto' }]) } } else { o.x += da * 96 * s * dt; o.posa = 4 + (Math.floor(o.t * 11) % 2) }
        if (da * (o.x - x1) > 0) o.vita = 0
      } })
    }
    for (const v of this.voli) { v.t += dt; v.passa(v, dt, t); if (v.t > v.vita) { v.via = true; v.fine?.() } }
    if (this.voli.some((v) => v.via)) this.voli = this.voli.filter((v) => !v.via)
  }
}
