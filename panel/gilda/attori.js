// La vita di ogni gatto: stare al suo posto, camminare, e recitare un copione quando il regista (vita.js) gliene dà uno.
// Solo stato e tempo: chi disegna è il motore.
/** Le pose dei grandi: 0…15 in gatto-NN.webp, 16…31 in mosse-NN.webp. Chi parla, consegna e brinda guarda a sinistra. */
export const POSE = { cammina: [0, 1, 2, 3], fermo: 4, occhi: 5, saluta: 6, disperato: 7, scrive: [8, 9], pensa: 10, festa: 11, seduto: 12, legge: 13, dorme: 14, beve: 15,
  porta: [16, 17, 18, 19], viene: [20, 21], va: [22, 23], spalle: 22, parla: 24, ascolta: 25, consegna: 26, sbadiglia: 27, brinda: 28, ride: 29, suona: 30, balla: 31 }
/** Quelle dei gattini, in cucciolo-N.webp. */
export const POSE_P = { cammina: [0, 1, 2, 3], porta: [0, 1, 2, 3], fermo: 4, occhi: 5, saluta: 6, parla: 6, festa: 7, balla: 7, scrive: [8, 9], pensa: 10, legge: 11, seduto: 11, cerca: 12, consegna: 13, disperato: 14, dorme: 15, ascolta: 5, ride: 7 }
/** I fumetti (emo.webp). */
export const EMO = { cuore: 0, note: 1, goccia: 2, sonno: 3, idea: 4, puntini: 5, botto: 6, scintilla: 7, ride: 8, pesce: 9, rabbia: 10, domanda: 11, zampa: 12, trifoglio: 13, brindisi: 14, festa: 15 }
const R = Math.random
export const tra = (a, b) => a + R() * (b - a)

export class Attore {
  /** `entra`: da dove arriva ([x, y], a piedi), 'magia' (un gattino chiamato adesso), 'qui' (compare al suo posto), o niente (era già qui). */
  constructor(dati, posto, s, entra) {
    this.d = dati; this.posto = posto; this.s = s
    this.P = dati.piccolo ? POSE_P : POSE
    this.x = Array.isArray(entra) ? entra[0] : posto.x
    this.y = Array.isArray(entra) ? entra[1] : posto.y
    this.alfa = entra ? 0 : 1
    this.fuori = Array.isArray(entra)
    this.verso = 1; this.posa = this.P.fermo; this.salto = 0; this.trema = 0
    this.fase = R() * 10; this.passo = 0; this.finoA = 0; this.quieto = tra(1, 9)
    this.fila = []; this.copione = []; this.emote = null; this.esce = false
    if (entra === 'magia') this.copione = [{ posa: 'festa', per: 0.9, salto: 9, emo: 'scintilla' }]
  }
  /** Libero di fare altro: è al suo posto e non sta già recitando. */
  get libero() { return !this.fuori && !this.esce && !this.copione.length && !this.fila.length && this.alfa >= 1 }
  emo(nome, per = 1.9) { this.emote = { n: EMO[nome] ?? 0, t: 0, per } }

  /** Dove ci si alza: chi sta dietro un tavolo fa un passo indietro, chi è in poltrona uno avanti. Da lì si cammina. */
  uscio() { const q = this.posto, s = this.s; return q.tipo === 'banco' ? [q.x, q.terra - 32 * s] : q.tipo === 'sedia' ? [q.x, q.y + 9 * s] : [q.x, q.y] }
  /** La strada fino a un punto, girando intorno ai mobili (strade.js). */
  strada(a) {
    if (this.fuori) return this.posto.strade.via([this.x, this.y], a)
    const u = this.uscio()
    return [u, ...this.posto.strade.via(u, a)]
  }
  ritorno() { const u = this.uscio(); return [...this.posto.strade.via([this.x, this.y], u), [this.posto.x, this.posto.y]] }
  /** Dove si mette chi viene a trovarlo, senza finire su uno scaffale. */
  accanto(da) {
    // Accanto a chi siede a un tavolo si sta dietro il tavolo, alla sua spalla: nel varco tra lui e il vicino.
    const s = this.s, q = this.posto, d = (this.fuori ? 46 : { tavola: 54, banco: 47, sedia: 46, terra: 42 }[q.tipo] || 50) * s
    const x = this.fuori ? this.x : q.x, y = this.fuori ? this.y : q.tipo === 'tavola' || q.tipo === 'banco' ? q.y - 3 * s : q.terra + 4 * s, [l, r] = q.libero?.(y) || [0, 1e9]
    const primo = da >= x ? 1 : -1, costo = (k, h) => (k > l + 16 * s && k < r - 16 * s ? q.strade.peso(k, h) : 900)
    // Dal lato da cui arriva, se lì non c'è un mobile; se no dall'altro; se no davanti, un po' di traverso.
    let meglio = null, min = Infinity
    for (const [k, h] of [[x + primo * d, y], [x - primo * d, y], [x + primo * d, y + 14 * s], [x - primo * d, y + 14 * s], [x + primo * 24 * s, y + 24 * s], [x - primo * 24 * s, y + 24 * s]]) { const c = costo(k, h) + (meglio ? 4 : 0); if (c < min) { min = c; meglio = [k, h] } }
    return meglio
  }
  recita(copione) { this.copione = copione; this.finoA = 0 }
  /** Basta così: si lascia tutto e, se è in giro, si torna al posto. */
  smette() { this.copione = []; if (this.fuori && !this.esce) { this.fila = this.ritorno(); this.meta = null } this.porta = this.corre = false }

  /**
   * Il posto è cambiato. Se è la finestra che si allarga, di colpo; se la sala si riordina perché qualcuno è arrivato o
   * chiede, tavolo e gatto scivolano insieme al posto nuovo (`scarto`), senza alzarsi tutti ogni volta.
   */
  sposta(posto, s, diColpo) {
    const q = this.posto, [ox, oy] = this.scarto(), dx = q.x + ox - posto.x, dy = q.y + oy - posto.y
    this.posto = posto; this.s = s
    if (diColpo) { this.scivola = null; this.x = posto.x; this.y = posto.y; this.fila = []; this.copione = []; this.fuori = false } else {
      this.scivola = Math.hypot(dx, dy) > 1 ? { dx, dy, t: this.scivola && Math.abs(this.scivola.t) < 0.05 ? this.scivola.t : 0 } : this.scivola
      // Chi è per strada la rifà al prossimo passo, quando tutti i tavoli sono al posto nuovo.
      this.rifai = this.fuori && this.fila.length > 0
    }
  }
  /** Quanto manca, in pixel, perché il tavolo arrivi al posto nuovo. */
  scarto() { const z = this.scivola; if (!z) return [0, 0]; const q = (1 - Math.min(1, z.t / 0.7)) ** 3; return [z.dx * q, z.dy * q] }
  cambia(dati) {
    const era = this.d.stato
    this.d = dati
    if (era === dati.stato) return ''
    this.finoA = 0; this.mossa = null
    if (dati.stato === 'aspetta' || dati.stato === 'errore') this.smette()
    return dati.stato
  }
  /**
   * `qui`: it fades where it is, nothing happened to walk for: one at rest that only has no place in the hall any more.
   * False: its time in the hall is over, and it walks to the door from any seat. Not given: Orca has it no longer.
   */
  esci(porta, qui = this.d.piccolo || (this.d.stato === 'riposo' && !this.fuori)) { this.esce = true; this.copione = []; this.emote = null; this.fila = qui ? [] : this.strada(porta); this.fuori = true }

  passa(dt, t) {
    this.salto = 0; this.trema = 0
    if (this.scivola && (this.scivola.t += dt) >= 0.7) this.scivola = null
    if (!this.fuori) { const [ox, oy] = this.scarto(); this.x = this.posto.x + ox; this.y = this.posto.y + oy }
    if (this.emote && (this.emote.t += dt) > this.emote.per) this.emote = null
    if (this.alfa < 1 && !this.esce) this.alfa = Math.min(1, this.alfa + dt * 1.8)
    if (this.rifai) { this.rifai = false; if (this.fila.length) this.fila = this.meta ? this.strada(this.meta()) : this.ritorno() }
    if (this.fila.length) return this.cammina(dt)
    if (this.copione.length) return this.scena(dt, t)
    if (this.esce) { this.alfa -= dt * 2.2; this.posa = this.P.fermo; if (this.d.piccolo) this.salto = (1 - this.alfa) * 16 * this.s; return }
    if (this.fuori) {
      if (Math.hypot(this.x - this.posto.x, this.y - this.posto.y) > 3) { this.fila = this.ritorno(); this.meta = null; return this.cammina(dt) }
      this.fuori = false
    }
    this.quieto -= dt
    this.verso = 1
    this[this.d.stato]?.(dt, t)
  }
  cammina(dt) {
    const [tx, ty] = this.fila[0], dx = tx - this.x, dy = ty - this.y, d = Math.hypot(dx, dy), P = this.P
    const v = (this.esce ? 104 : this.corre ? 122 : this.porta ? 78 : 72) * this.s * dt
    this.fuori = true
    this.passo += dt * (this.corre ? 12 : 8)
    const lungo = Math.abs(dy) > Math.abs(dx) * 1.2 && P.viene && !this.porta
    if (lungo) { this.verso = 1; this.posa = (dy > 0 ? P.viene : P.va)[Math.floor(this.passo / 1.6) % 2] } else {
      if (Math.abs(dx) > 1) this.verso = dx > 0 ? -1 : 1
      this.posa = (this.porta ? P.porta : P.cammina)[Math.floor(this.passo) % 4]
    }
    this.salto = Math.abs(Math.sin((this.passo * Math.PI) / 2)) * (this.corre ? 3 : 1.6) * this.s
    if (d <= v) { this.x = tx; this.y = ty; this.fila.shift(); if (!this.fila.length) this.posa = P.fermo } else { this.x += (dx / d) * v; this.y += (dy / d) * v }
  }
  /**
   * Una battuta del copione. `a`: va lì (`porta` con le pergamene, `corre`); `casa`: torna; `fai`: succede e basta; se no
   * tiene una `posa` (o ne alterna più d'una) `per` secondi o finché `fino()` è vero, `guarda` qualcuno, con un `emo`.
   */
  scena(dt, t) {
    const b = this.copione[0]
    if (b.a || b.casa) { this.porta = Boolean(b.porta); this.corre = Boolean(b.corre); this.meta = b.casa ? null : typeof b.a === 'function' ? b.a : () => b.a; this.fila = b.casa ? this.ritorno() : this.strada(this.meta()); this.copione.shift(); return this.cammina(dt) }
    this.porta = this.corre = false
    if (b.fai) { this.copione.shift(); return b.fai(this) }
    if (b.resta === undefined) { b.resta = b.per ?? 1; if (b.emo) this.emo(b.emo) }
    const g = b.guarda
    if (g !== undefined) this.verso = (typeof g === 'number' ? g : g.x) > this.x ? -1 : 1; else if (b.dritto) this.verso = 1
    const v = [].concat(b.posa), p = this.P[v[Math.floor((t + this.fase) * (b.ritmo || 2.4)) % v.length]]
    this.posa = Array.isArray(p) ? p[Math.floor((t + this.fase) * 3.4) % p.length] : p ?? this.P.fermo
    if (b.salto) this.salto = Math.abs(Math.sin((t + this.fase) * 7)) * b.salto * this.s
    if ((b.resta -= dt) <= 0 || b.fino?.()) this.copione.shift()
  }

  scegli(dt, mosse) {
    this.finoA -= dt
    if (this.finoA > 0 && this.mossa) return this.mossa
    let tot = 0
    for (const m of mosse) tot += m[1]
    let r = R() * tot
    for (const m of mosse) if ((r -= m[1]) <= 0) { this.nuova = this.mossa !== m[0]; this.mossa = m[0]; this.finoA = tra(m[2], m[3]); break }
    if (this.nuova) { const x = { pensa: [0.5, R() < 0.5 ? 'puntini' : 'idea'], ride: [0.8, 'ride'], sbadiglia: [0.5, 'goccia'] }[this.mossa]; if (x && R() < x[0]) this.emo(x[1]) }
    return this.mossa
  }
  tieni(m, t) { const p = this.P[m] ?? this.P.fermo; this.posa = Array.isArray(p) ? p[Math.floor((t + this.fase) * 3.4) % p.length] : p }
  lavoro(dt, t) {
    if (this.d.piccolo) return this.tieni(this.scegli(dt, [['scrive', 6, 3, 7], ['cerca', 2, 2, 4], ['legge', 2, 3, 6], ['pensa', 1.6, 1.4, 2.6]]), t)
    // Chi aspetta i suoi gattini non scrive: li guarda, legge, ci pensa.
    const m = this.scegli(dt, this.d.attivita === 'veglia' ? [['legge', 3, 4, 8], ['pensa', 2, 1.6, 3], ['fermo', 2, 1.5, 3], ['occhi', 1, 0.12, 0.2]] : [['scrive', 8, 3, 7], ['pensa', 1.6, 1.2, 2.6], ['occhi', 1, 0.12, 0.2], ['sbadiglia', 0.35, 1.2, 1.7]])
    this.tieni(m, t)
    if (m === 'scrive') this.salto = (Math.floor((t + this.fase) * 6.8) % 2) * 0.7 * this.s
  }
  aspetta(dt, t) {
    const c = (t + this.fase) % 3.4
    this.posa = c < 2.1 ? (Math.floor(c * 4) % 2 ? this.P.fermo : this.P.saluta) : this.P.pensa
    this.salto = c < 2.1 ? Math.abs(Math.sin(c * 6)) * 6 * this.s : 0
  }
  errore(dt, t) {
    const c = (t + this.fase) % 6
    this.posa = c < 4.4 ? this.P.disperato : this.P.pensa
    this.trema = c < 0.6 ? Math.sin(t * 34) * 1.2 * this.s : 0
    if (!this.emote && (this.quieto < 0)) { this.quieto = tra(3, 6); this.emo(R() < 0.5 ? 'goccia' : 'rabbia') }
  }
  finito(dt, t) {
    if (this.d.piccolo) return this.tieni(this.scegli(dt, [['saluta', 1, 1, 1.6], ['fermo', 3, 1.5, 3], ['dorme', 2, 5, 10]]), t)
    this.tieni(this.scegli(dt, [['beve', 3, 2, 4], ['seduto', 3, 3, 6], ['ride', 1, 1.2, 2], ['festa', 0.7, 0.8, 1.4]]), t)
    if (this.mossa === 'festa') this.salto = Math.abs(Math.sin((t + this.fase) * 7)) * 8 * this.s
  }
  riposo(dt, t) {
    const ore = this.d.da ? (Date.now() - this.d.da) / 3.6e6 : 1, sonno = ore > 12 ? 5 : ore > 3 ? 3 : 0.6
    const m = this.scegli(dt, [['seduto', 3, 3, 8], ['legge', 3, 7, 15], ['beve', 2, 2, 4], ['ride', 0.6, 1.2, 2], ['dorme', sonno, 12, 26]])
    this.tieni(m, t)
    if (m !== 'dorme') return
    this.salto = Math.sin((t + this.fase) * 1.6) * 0.6 * this.s
    if (!this.emote && this.quieto < 0) { this.quieto = tra(2.5, 5); this.emo('sonno', 2.6) }
  }
}
