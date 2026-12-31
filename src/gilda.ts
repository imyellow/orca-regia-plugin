// Optional, on-demand data for the guild. CLI discovery is authoritative. Local
// history can fill in fields but cannot add a recipient or authorize a send.
import type { OrcaWorkerApi } from 'orca/worker'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { open, readdir, stat } from 'node:fs/promises'
import { dipendenzeVere, eseguibiliCli, ID_BOT, ID_CONSEGNA, type Dipendenze } from './fonti'
import { oggettoScelta } from './norma'

type Json = Record<string, any>
type Turno = { da: number | null; fine: number | null; esito: 'corso' | 'riuscito' | 'fallito' | 'interrotto' }
type Domanda = {
  tipo: 'domanda' | 'permesso' | 'piano'; id: string; titolo: string; testo: string; da: number | null
  quesiti: { testo: string; multi: boolean; opzioni: { etichetta: string; dettaglio: string }[] }[]
}
type ExtraAgente = {
  capo: string | null
  /** The title of its chat, as in Orca's sidebar; a bot's Home chat has the name of the bot here. */
  chat: string
  aiutanti: { id: string; tipo: 'agente' | 'comando'; nome: string; modello: string; stato: 'lavoro' | 'finito'; da: number | null }[]
  /** How many more are at work, beyond the `MASSIMO` in `aiutanti`. */
  altri: { agenti: number; comandi: number }
  sessione: string; chiavi: string[]; modello: string; sforzo: string; contesto: number | null; richiesta: string
  strumento: { nome: string; cosa: string } | null; turno: Turno | null; nonLetto: boolean
  todo: { fatti: number; totale: number; ora: string } | null; domande: Domanda[]; risponde: boolean
  pr: { numero: number | null; titolo: string; stato: string; controlli: string; url: string } | null
  /** Only of agents no workspace lists: its own turn is over and Orca still counts it at work. What runs there is not told. */
  bada?: true
  /** Only of those too: its chat does not have its task yet, so nobody knows who sent it. */
  incerto?: true
}
/** Who sent an agent, from the task in its chat: the session, and how far the chat has been read (`fino`, in `epoca`). */
type Mittente = { capo: string | null; epoca: unknown; fino: number }
/** A message one agent really sent another: a session, or `session/child` for a sub-agent. Never its text. */
type Messaggio = { id: string; da: string; a: string; quando: number }
/** `letto`: when the reading of who sent whom began. Of whoever was listed later, a missing parent says nothing. */
type Extra = { quando: number; letto: number; agenti: ExtraAgente[]; posta: Messaggio[] }
/** A sub-agent seen at work. Orca drops it from the list the moment it ends: `via` is when, `reso` whether it left an answer. */
type Visto = { sessione: string; sigla: string; voce: ExtraAgente['aiutanti'][number]; via: number | null; reso: boolean }
/**
 * `errore`: nothing was sent. `gia`: this number already sent another text, the one in `testo`, and not this one.
 * `forse`: Orca never said how the send of `testo` ended; it goes again only with `conferma`.
 */
type Esito = { stato: 'inviata' } | { stato: 'gia' | 'forse'; testo: string } | { stato: 'errore'; motivo: string }
type Invio = { sessione: string; testo: string; richiesta: string; conferma?: boolean }
/**
 * Who a choice on an item was handed to, as the command that left says: the bot, and whether it went in the chat of the
 * item (`nellItem`) or in the bot's Home chat. The menu «Send choices to» can change afterwards; this does not.
 */
type Consegna = { numero: number; bot: string; nellItem: boolean; server: string; quando: number }
type Opzioni = {
  /** The worker's own way to send: what leaves through it is noted, and otherwise untouched. */
  invii?: Pick<Dipendenze, 'lanciaCon' | 'adesso'>
  cli?: (args: string[]) => Promise<Json>
  eseguibile?: () => Promise<string>
  adesso?: () => number
  casa?: string
  database?: string | false
}
declare module 'orca' {
  interface PluginRequests {
    'gilda.extra': { output: Extra }
    'gilda.invia': { input: Invio; output: Esito }
    'gilda.consegne': { output: Consegna[] }
  }
}

const str = (v: unknown): string => typeof v === 'string' ? v : ''
const num = (v: unknown): number | null => typeof v === 'number' && Number.isFinite(v) ? v : null
const array = (v: unknown): Json[] => Array.isArray(v) ? v.filter(x => x && typeof x === 'object') : []
const riga = (v: unknown, n: number) => Array.from(str(v).replace(/\s+/g, ' ').trim()).slice(0, n).join('')
const locale = (x: Json) => (!x.hostId || x.hostId === 'local') && (!x.host || x.host === 'local') && !x.remote
function json(s: string): Json {
  try { return JSON.parse(s) || {} } catch { return {} }
}

/** Orca said no, or the CLI never started: nothing was sent. After any other error the message may have arrived. */
class Rifiuto extends Error {}
const rifiutato = (e: Json) => e.data?.effectsApplied === false || e.data?.requestSent === false || str(e.message).includes('Nothing was sent.')

function turno(t: Json): Turno | null {
  const da = num(t.startedAt), fine = num(t.completedAt)
  if (t.state === 'running' || t.state === 'working') return { da, fine: null, esito: 'corso' }
  if (t.state === 'interrupted' || ['cancelled', 'superseded', 'interrupted'].includes(t.outcome)) return { da, fine, esito: 'interrotto' }
  if (t.outcome === 'failure' || t.state === 'failed') return { da, fine, esito: 'fallito' }
  return t.outcome === 'success' ? { da, fine, esito: 'riuscito' } : null
}

function domanda(j: Json): Domanda {
  const b = j.body
  const tipo = b.kind === 'question' ? 'domanda' : b.toolName === 'ExitPlanMode' ? 'piano' : 'permesso'
  const qs = array(b.questions)
  if (!qs.length && tipo === 'domanda') qs.push(b)
  return {
    tipo, id: str(j.itemId), titolo: str(b.title || qs[0]?.header || b.toolName || b.question),
    testo: str(b.subject?.text || b.description || b.detail || b.question || qs[0]?.question), da: num(j.observedAt),
    quesiti: qs.map(q => ({
      testo: str(q.question), multi: q.multiSelect === true,
      opzioni: array(q.options).map(o => ({ etichetta: str(o.label), dettaglio: str(o.description || o.detail) }))
    }))
  }
}

type Lettura = Pick<ExtraAgente, 'modello' | 'sforzo' | 'contesto' | 'todo'>
function analizza(righe: string[], id: string, codex: boolean): Lettura {
  const dati: Lettura = { modello: '', sforzo: '', contesto: null, todo: null }
  const tasks = new Map<string, Json>()
  for (const riga of righe) {
    const j = json(riga), m = j.message, p = j.payload
    if (codex) {
      if (j.type === 'turn_context') {
        dati.modello = str(p?.model)
        dati.sforzo = str(p?.effort)
      }
      // Codex includes cached_input_tokens in input_tokens.
      if (j.type === 'event_msg' && p?.type === 'token_count') dati.contesto = num(p.info?.last_token_usage?.input_tokens) ?? dati.contesto
      continue
    }
    if (j.sessionId !== id || j.isSidechain || j.type !== 'assistant' || !str(m?.model) || m.model.startsWith('<')) continue
    dati.modello = m.model
    dati.sforzo = str(j.perTurnEffort || j.effort) || dati.sforzo
    const u = m.usage
    if (num(u?.input_tokens) !== null) dati.contesto = u.input_tokens + (num(u.cache_read_input_tokens) ?? 0) + (num(u.cache_creation_input_tokens) ?? 0)
    for (const c of array(m.content)) {
      if (c.type !== 'tool_use') continue
      const x = c.input || {}
      if (c.name === 'TodoWrite') {
        tasks.clear()
        for (const t of array(x.todos)) tasks.set(String(tasks.size + 1), t)
      } else if (c.name === 'TaskCreate') tasks.set(str(x.taskId) || String(tasks.size + 1), x)
      else if (c.name === 'TaskUpdate' && x.taskId) {
        if (x.status === 'deleted') tasks.delete(x.taskId)
        else tasks.set(x.taskId, { ...tasks.get(x.taskId), ...x })
      }
    }
  }
  if (tasks.size) {
    const tutti = [...tasks.values()], ora = tutti.find(t => t.status === 'in_progress')
    dati.todo = { fatti: tutti.filter(t => t.status === 'completed').length, totale: tutti.length, ora: riga(ora?.activeForm || ora?.content || ora?.subject, 120) }
  }
  return dati
}

// A bounded tail even for a single very long line. Never follow symlinks in
// directory enumeration. Only the parsed summary is kept between requests.
function trascrizioni(casa: string) {
  const cache = new Map<string, { file: string; mtime: number; size: number; dati: Lettura }>()
  return async (sessioni: Map<string, ExtraAgente>, codex: boolean) => {
    if (!sessioni.size) return
    const files = new Map<string, string>()
    for (const id of sessioni.keys()) {
      const prima = cache.get(id)
      if (prima) files.set(id, prima.file)
    }
    async function cerca(dir: string, profondita: number): Promise<void> {
      const entries = await readdir(dir, { withFileTypes: true }).catch(() => [])
      for (const e of entries) {
        if (files.size === sessioni.size) break
        if (profondita && e.isDirectory() && (!codex || /^\d{2,4}$/.test(e.name))) await cerca(join(dir, e.name), profondita - 1)
        if (!profondita && e.isFile() && e.name.endsWith('.jsonl')) {
          const id = e.name.slice(-42, -6)
          if (sessioni.has(id) && (codex ? e.name.startsWith('rollout-') : e.name === id + '.jsonl')) files.set(id, join(dir, e.name))
        }
      }
    }
    if (files.size < sessioni.size) await cerca(codex ? join(casa, '.codex', 'sessions') : join(casa, '.claude', 'projects'), codex ? 3 : 1)
    await Promise.all([...files].map(async ([id, file]) => {
      try {
        const { mtimeMs: mtime, size } = await stat(file)
        let voce = cache.get(id)
        if (!voce || voce.mtime !== mtime || voce.size !== size) {
          const f = await open(file, 'r')
          try {
            // Long tool outputs can occupy several blocks. Keep the partial
            // line as bytes until the next block supplies its beginning.
            let pos = size, resto = Buffer.alloc(0)
            const righe: string[] = []
            let dati: Lettura
            do {
              const n = Math.min(pos, 65536), buf = Buffer.alloc(n)
              pos -= n
              const { bytesRead } = await f.read(buf, 0, n, pos)
              const parte = Buffer.concat([buf.subarray(0, bytesRead), resto])
              const fine = pos ? parte.indexOf(10) : -1
              const taglio = pos && fine < 0 ? parte.length : fine + 1
              resto = parte.subarray(0, taglio)
              righe.unshift(...parte.toString('utf8', taglio).split('\n'))
              dati = analizza(righe, id, codex)
            } while (pos && size - pos < 1024 * 1024 && (!dati.modello || dati.contesto === null))
            voce = { file, mtime, size, dati }
            cache.set(id, voce)
          } finally { await f.close() }
        }
        const a = sessioni.get(id)!
        a.modello = voce.dati.modello || a.modello
        a.sforzo = voce.dati.sforzo || a.sforzo
        a.contesto = voce.dati.contesto
        a.todo = voce.dati.todo
      } catch { cache.delete(id) }
    }))
    while (cache.size > 400) cache.delete(cache.keys().next().value!)
  }
}

/** The messages of the last two minutes in one session's journal. `sigle`: the provider's name of each sub-agent. */
function posta(righe: Json[], sessione: string, sigle: Map<string, string>, ora: number): Messaggio[] {
  const v: Messaggio[] = []
  for (const j of righe) {
    const quando = num(j.observedAt), b = j.body
    if (!b || !str(j.itemId) || quando === null || ora - quando > 120000) continue
    const metti = (da: string, a: string) => { if (da && a && da !== a) v.push({ id: j.itemId + ':' + da, da, a, quando }) }
    if (b.kind === 'message') {
      if (b.from?.kind === 'agent') for (const s of array(b.from.senders)) metti(str(s.party?.orcaSessionId), sessione)
    } else if (b.name === 'SendMessage' && b.state === 'completed') {
      // The answer names the recipient by the provider's id, whatever name the sender used.
      const figlio = (id: unknown) => { const x = sigle.get(str(id)); return x ? sessione + '/' + x : '' }
      const mittente = str(j.agentId) ? figlio(j.agentId) : sessione
      metti(mittente, str(b.input?.to) === 'main' ? sessione : figlio(/"id":"([^"]+)"/.exec(str(b.output?.head))?.[1] || b.input?.to))
    }
  }
  return v
}

/**
 * Who gave its last task to a session: Orca writes the task as a message, with the dispatch and the session that sent it. Mail
 * from an agent is not a task, and says nothing. What was read stays in `noti`; after that only what is new is looked at.
 */
function mittente(righe: Json[], sessione: string, epoca: unknown, noti: Map<string, Mittente>) {
  const prima = noti.get(sessione)
  let capo = prima?.capo ?? null, fino = prima && prima.epoca === epoca ? prima.fino : -1
  for (const r of righe) {
    const da = json(str(r.da)), chi = array(da.senders)
    fino = Math.max(fino, r.ordinal)
    if (da.orchestration?.message !== 'task' || !ID_CONSEGNA.test(str(da.orchestration.dispatchId)) || chi.length !== 1) continue
    const id = str(chi[0].party?.orcaSessionId)
    if (chi[0].relation === 'coordinator' && ID_BOT.test(id) && id !== sessione) capo = id
  }
  if (fino >= 0) noti.set(sessione, { capo, epoca, fino })
}

async function localeExtra(file: string, agenti: ExtraAgente[], leggi: ReturnType<typeof trascrizioni>, sigle: Map<string, string>, visti: Iterable<Visto>, ora: number, soli: Set<string>, mittenti: Map<string, Mittente>) {
  const messaggi: Messaggio[] = []
  const claude = new Map<string, ExtraAgente>(), codex = new Map<string, ExtraAgente>()
  const { DatabaseSync } = await import('node:sqlite')
  const db = new DatabaseSync(file, { readOnly: true })
  try {
    db.exec('PRAGMA query_only=ON; PRAGMA busy_timeout=0')
    const record = db.prepare('SELECT record_json FROM agent_session_records WHERE session_id=?')
    for (const a of agenti) {
      const r = json(str(record.get(a.sessione)?.record_json))
      a.modello ||= str(r.options?.model)
      a.sforzo ||= str(r.options?.effort)
      const h = array(r.providerHandleChain).at(-1)?.handle
      const provider = str(h?.provider || r.provider)
      if (ID_BOT.test(str(h?.sessionId))) {
        if (provider.includes('claude')) claude.set(h.sessionId, a)
        if (provider.includes('codex')) codex.set(h.sessionId, a)
      }
    }
    const epoch = db.prepare('SELECT epoch FROM journal_chat_state WHERE session_id=?')
    const righe = (where: string, n: number) => db.prepare(`SELECT payload_json FROM journal_items
      WHERE session_id=? AND epoch=? AND hidden=0 AND root=1 AND ${where} ORDER BY ordinal DESC LIMIT ${n}`)
    const ultimo = righe("kind='turn'", 1)
    const persona = righe(`kind='message' AND message_role='user' AND prompt=1
      AND (CASE WHEN json_valid(payload_json) THEN json_extract(payload_json,'$.body.from') END) IS NULL`, 1)
    const pendenti = righe("kind IN ('approval','question') AND lifecycle_state='pending'", 32)
    const recenti = db.prepare(`SELECT payload_json FROM journal_items WHERE session_id=? AND epoch=? AND hidden=0
      AND ordinal > (SELECT max(ordinal) FROM journal_items WHERE session_id=? AND epoch=?) - 240
      AND (kind='message' AND message_role='user' OR kind='tool-call' AND json_valid(payload_json) AND json_extract(payload_json,'$.body.name')='SendMessage')
      ORDER BY ordinal`)
    // A stopped sub-agent ends on a tool call; one that finished ends on its answer.
    const ultima = db.prepare(`SELECT payload_json FROM journal_items WHERE session_id=? AND epoch=?
      AND ordinal > (SELECT max(ordinal) FROM journal_items WHERE session_id=? AND epoch=?) - 400
      AND json_valid(payload_json) AND json_extract(payload_json,'$.agentId')=? ORDER BY ordinal DESC LIMIT 1`)
    const daAltri = db.prepare(`SELECT ordinal, CASE WHEN json_valid(payload_json) THEN json_extract(payload_json,'$.body.from') END da FROM journal_items
      WHERE session_id=? AND epoch=? AND hidden=0 AND kind='message' AND message_role='user' AND ordinal>? ORDER BY ordinal`)
    for (const a of agenti) {
      const e = epoch.get(a.sessione)?.epoch
      if (e == null) continue
      if (soli.has(a.sessione) || mittenti.has(a.sessione)) {
        const m = mittenti.get(a.sessione)
        mittente(daAltri.all(a.sessione, e, m?.epoca === e ? m!.fino : -1), a.sessione, e, mittenti)
      }
      for (const v of visti) if (v.sessione === a.sessione && v.via !== null && !v.reso) {
        const j = json(str(ultima.get(a.sessione, e, a.sessione, e, v.sigla)?.payload_json))
        v.reso = j.body?.kind === 'message' && j.body.role !== 'user'
      }
      messaggi.push(...posta(recenti.all(a.sessione, e, a.sessione, e).map(r => json(str(r.payload_json))), a.sessione, sigle, ora))
      const body = json(str(ultimo.get(a.sessione, e)?.payload_json)).body
      if (body) a.turno = turno(body) || a.turno
      const prompt = json(str(persona.get(a.sessione, e)?.payload_json)).body
      a.richiesta = riga(array(prompt?.blocks).map(x => str(x.text)).join(' '), 300) || a.richiesta
      a.domande = pendenti.all(a.sessione, e).map(row => json(str(row.payload_json))).filter(j => j.body && j.itemId).map(domanda)
    }
  } catch { /* A missing table or a busy DB must not disable the CLI. */ }
  finally { db.close() }
  await Promise.all([leggi(claude, false), leggi(codex, true)])
  return messaggi
}

type Cli = NonNullable<Opzioni['cli']>
async function operai(cli: Cli, avvii: Map<string, Json>, cursori: string[], ora: number) {
  const visti = new Set<string>(), lavori: Json[] = [], daChiedere: string[] = []
  const vivi = new Set<string>()
  // Prefetch likely pages in parallel, but follow only this round's cursor
  // chain. If a dispatch shifts a page boundary, discard the speculative page.
  const pagine = new Map<string, Promise<Json | null>>()
  const pagina = (c: string) => {
    const p = cli(['orchestration', 'worker-list', ...(c ? ['--cursor', c] : [])]).catch(() => null)
    pagine.set(c, p)
    return p
  }
  for (const c of cursori) pagina(c)
  let cursor = ''
  do {
    const r = await (pagine.get(cursor) || pagina(cursor))
    for (const w of array(r?.workers)) {
      if (!locale(w) || w.liveness !== 'live' || !ID_CONSEGNA.test(str(w.dispatchId))) continue
      const id = w.dispatchId
      if (vivi.has(id)) continue
      vivi.add(id)
      lavori.push(w)
      // Each dispatch has one launch: once known in full it is never asked again, otherwise once a minute.
      const noto = avvii.get(id)
      if (!noto || (!(noto.pane && noto.modello && noto.sforzo) && ora - noto.chiesto >= 60000)) daChiedere.push(id)
    }
    visti.add(cursor)
    cursor = str(r?.nextCursor)
  } while (cursor && !cursor.startsWith('-') && !visti.has(cursor))
  cursori.splice(0, cursori.length, ...[...visti].slice(0, 8))
  await Promise.all(pagine.values())
  for (const id of avvii.keys()) if (!vivi.has(id)) avvii.delete(id)
  const chiedi = async () => {
    for (let id = daChiedere.shift(); id; id = daChiedere.shift()) {
      const d = await cli(['orchestration', 'worker-show', '--dispatch', id, '--full']).catch(() => null)
      const start = d?.worker?.startOptions, prima = avvii.get(id)
      // Cache only identity and settings, never the full response (which can contain conversation text).
      avvii.set(id, {
        pane: str(d?.dispatch?.assigneePaneKey) || str(prima?.pane),
        modello: str(start?.runtime?.model || start?.launch?.effective?.model) || str(prima?.modello),
        sforzo: str(start?.runtime?.effort || start?.launch?.effective?.effort) || str(prima?.sforzo),
        chiesto: ora
      })
    }
  }
  // Two at a time, like the panel's own worker-show.
  await Promise.all([chiedi(), chiedi()])
  return lavori.map((w): Json => ({ w, ...avvii.get(w.dispatchId) }))
}

/** How many helpers of one chat are told one by one. */
const MASSIMO = 24
/** Sub-agents come first, then the background commands, the oldest first: the same ones have a place at every reading. */
function conPosto(agenti: ExtraAgente['aiutanti'], comandi: ExtraAgente['aiutanti'], finiti: ExtraAgente['aiutanti']): Pick<ExtraAgente, 'aiutanti' | 'altri'> {
  const a = agenti.slice(0, MASSIMO), f = finiti.slice(0, MASSIMO - a.length)
  const c = comandi.slice().sort((x, y) => (x.da ?? 0) - (y.da ?? 0)).slice(0, MASSIMO - a.length - f.length)
  return { aiutanti: [...a, ...c, ...f], altri: { agenti: agenti.length - a.length, comandi: comandi.length - c.length } }
}
/** Of a command Orca says only that it runs: one that ended is not told, neither as done nor as failed. */
function aiutanti(children: unknown, ora: number, sigle: Map<string, string>) {
  const agenti: ExtraAgente['aiutanti'] = [], comandi: ExtraAgente['aiutanti'] = [], finiti: ExtraAgente['aiutanti'] = []
  for (const c of array(children)) {
    if (!str(c.id) || (c.kind !== 'agent' && c.kind !== 'command')) continue
    const attivo = c.state === 'working' || c.state === 'running'
    const da = num(c.firstObservedAt)
    if (!attivo) {
      if (c.kind !== 'agent' || !['done', 'completed', 'finished'].includes(c.state)) continue
      const fine = num(c.completedAt) ?? num(c.observedAt) ?? da
      if (fine === null || fine > ora || ora - fine >= 60000) continue
    }
    const nome = [c.description, c.name, c.operation?.toolName, c.agentType, c.operation?.input].map(x => riga(x, 120)).find(Boolean) || ''
    if (str(c.providerId)) sigle.set(c.providerId, c.id)
    const elenco = !attivo ? finiti : c.kind === 'agent' ? agenti : comandi
    elenco.push({ id: c.id, tipo: c.kind === 'agent' ? 'agente' : 'comando', nome,
      modello: str(c.model), stato: attivo ? 'lavoro' : 'finito', da })
  }
  return conPosto(agenti, comandi, finiti)
}

/** Gives a parent only where it is listed, and never closing a circle, which would cost the real links in it. */
function sotto(tutti: Map<string, ExtraAgente>, id: string, capo: string) {
  const sopra = new Set<string>()
  for (let x: string | null | undefined = capo; x && !sopra.has(x); x = tutti.get(x)?.capo) sopra.add(x)
  if (tutti.has(capo) && !sopra.has(id)) tutti.get(id)!.capo = capo
}

function unisci(agenti: Json[], alberi: Json[], casa: string, ora: number) {
  const tutti = new Map<string, ExtraAgente>(), spazi = new Map<string, string>(), sigle = new Map<string, string>()
  const pannelli = new Map<string, string>(), padri = new Map<string, string>(), origini = new Map<string, string>()
  const chat = new Map(agenti.filter(locale).map(a => [str(a.orcaSessionId), a]))
  for (const [id, a] of chat) if (id && str(a.paneKey)) pannelli.set(a.paneKey, id)
  function aggiungi(sessione: string, w: Json, g: Json) {
    const a = chat.get(sessione)
    if (!sessione || tutti.has(sessione)) return
    const percorso = str(w.path), chiavi = new Set([sessione, 'orca_session_id:' + sessione, str(g.address), str(g.paneKey), str(a?.paneKey)])
    for (const k of [g.paneKey, a?.paneKey]) if (str(k)) pannelli.set(k, sessione)
    if (str(g.parentPaneKey)) padri.set(sessione, g.parentPaneKey)
    // Not a workspace handed over to a bot (who works there can be older than that), nor a bot's own home.
    else if (w.botOwner?.how === 'created' && w.botHome !== true) origini.set(sessione, str(w.botOwner.originChatSessionId))
    for (const nome of [g.taskTitle, g.conversationName, g.displayName, a?.title]) {
      if (!str(nome) || !percorso) continue
      chiavi.add(nome + '/' + percorso)
      if (percorso.startsWith(casa + '/')) chiavi.add(nome + '/~' + percorso.slice(casa.length))
    }
    chiavi.delete('')
    const pr = w.linkedPR, attivo = (g.state || a?.state) === 'working'
    const richiesta = g.botLatestRequest?.from === 'person' ? g.botLatestRequest.text : !w.bot && !g.botLatestRequest && g.prompt
    tutti.set(sessione, {
      capo: null, chat: riga(g.conversationName || a?.title, 200), ...aiutanti(g.children, ora, sigle),
      sessione, chiavi: [...chiavi], modello: str(g.model || a?.model), sforzo: str(g.effort || a?.effort),
      contesto: null, richiesta: riga(richiesta, 300), nonLetto: g.activity?.unread === true,
      strumento: attivo && str(g.toolName) ? { nome: g.toolName, cosa: riga(g.toolInput, 120) } : null,
      turno: turno(g.mainAgent || {}), todo: null, domande: [], risponde: a?.kind === 'chat' && ID_BOT.test(sessione),
      pr: pr ? { numero: num(pr.number), titolo: str(pr.title), stato: str(pr.state), controlli: str(pr.checksStatus), url: str(pr.url) } : null
    })
    spazi.set(sessione, str(w.worktreeId || a?.worktreeId))
  }
  for (const w of alberi.filter(locale)) for (const g of array(w.agents)) {
    const id = str(g.orcaSessionId) || pannelli.get(g.paneKey) || str(g.address).replace(/^orca_session_id:/, '') || str(g.paneKey)
    if (id && locale(g)) aggiungi(id, w, g)
  }
  // Whoever is left is in no workspace Orca shows (src/nascosti.ts): nothing here says who sent it.
  const soli = new Set([...chat.keys()].filter(id => id && !tutti.has(id)))
  for (const [id, a] of chat) aggiungi(id, {}, a)
  // Resolve after discovery: a parent can be in a later worktree, and a
  // structured session can have several leaves with different pane keys.
  for (const [id, pane] of padri) {
    const padre = /^structured-agent-session-([^:]+):/.exec(pane)?.[1] || pannelli.get(pane)
    if (padre && padre !== id && tutti.has(padre)) tutti.get(id)!.capo = padre
  }
  // Orca forgets the parent of a worker that ended; its workspace still says which chat of a bot made it. This only fills
  // the gap: never against a parent Orca gives.
  for (const [id, origine] of origini) sotto(tutti, id, origine)
  return { agenti: [...tutti.values()], spazi, sigle, soli }
}

const CHIAVE_CONSEGNE = 'gilda.consegne'
/** Notes who gets each choice, from the arguments of the command that sends it: never the text. The last 200, also after a restart. */
function consegne(orca: OrcaWorkerApi, invii: NonNullable<Opzioni['invii']>) {
  const nuove: Consegna[] = []
  let lette: Promise<Consegna[]> | undefined
  const prima = () => (lette ??= orca.storage.get(CHIAVE_CONSEGNE).then(v => array(v)
    .filter(x => Number.isInteger(x.numero) && ID_BOT.test(str(x.bot)) && num(x.quando) !== null)
    .map(x => ({ numero: x.numero, bot: x.bot, nellItem: x.nellItem === true, server: str(x.server), quando: x.quando })))
    .catch(e => { lette = undefined; throw e }))
  const tutte = (vecchie: Consegna[]) => [...vecchie, ...nuove].slice(-200)
  function nota(args: string[]) {
    const dopo = (k: string) => str(args[args.indexOf(k) + 1 || args.length])
    const oggetto = dopo('--subject'), numero = Number(/(\d+)$/.exec(oggetto)?.[1]), bot = dopo('--to').replace(/^bot:/, '')
    if (args[1] !== 'send' || !numero || oggetto !== oggettoScelta(numero) || !ID_BOT.test(bot)) return
    nuove.push({ numero, bot, nellItem: args.includes('--item'), server: dopo('--environment'), quando: invii.adesso() })
    // Notes that cannot be read are not written over: they are tried again at the next choice.
    prima().then(v => orca.storage.set(CHIAVE_CONSEGNE, tutte(v))).catch(() => {})
  }
  const manda = invii.lanciaCon
  invii.lanciaCon = (eseguibile, args, ingresso) => {
    try { nota(args) } catch { /* A note is never worth a send. */ }
    return manda.call(invii, eseguibile, args, ingresso)
  }
  return () => prima().then(tutte, () => tutte([]))
}

export function avviaGilda(orca: OrcaWorkerApi, opzioni: Opzioni = {}) {
  const adesso = opzioni.adesso || Date.now, casa = opzioni.casa || homedir()
  const leggi = trascrizioni(casa)
  const dip = dipendenzeVere()
  const database = opzioni.database ?? join(casa, 'Library', 'Application Support', 'Orca', 'agent-session-domain.db')
  let ultimo: Extra | undefined, inCorso: Promise<Extra> | undefined
  const partenze = new Map<string, { testo: string; esito: Promise<Esito> }>()
  const inviati = new Map<string, { testo: string; quando: number; forse: boolean }>()
  const avvii = new Map<string, Json>()
  const cursori: string[] = []
  const piccoli = new Map<string, Visto>()
  /** The sessions no workspace lists, as of the last time both lists came; and who sent them. */
  let nascosti = new Set<string>()
  const mittenti = new Map<string, Mittente>()
  /** The database was opened once: from then on, not being able to read it says nothing of who sent whom. */
  let aperta = false

  /** Notes who is at work now and who has just gone. */
  function segna(agenti: ExtraAgente[], sigle: Map<string, string>, ora: number) {
    const sigla = new Map([...sigle].map(([k, v]) => [v, k])), presenti = new Set<string>()
    for (const a of agenti) for (const x of a.aiutanti) if (x.tipo === 'agente') {
      const k = a.sessione + '/' + x.id
      presenti.add(k)
      if (x.stato === 'lavoro' && sigla.has(x.id)) piccoli.set(k, { sessione: a.sessione, sigla: sigla.get(x.id)!, voce: x, via: null, reso: false })
    }
    const vive = new Set(agenti.map(a => a.sessione))
    for (const [k, v] of piccoli) {
      if (presenti.has(k)) continue
      v.via ??= ora
      if (ora - v.via >= 60000 || !vive.has(v.sessione)) piccoli.delete(k)
      // What it wrote just before ending must still be told as its own.
      else sigle.set(v.sigla, v.voce.id)
    }
  }

  async function esecutore(): Promise<Cli> {
    if (opzioni.cli) return opzioni.cli
    const bin = opzioni.eseguibile ? await opzioni.eseguibile() : eseguibiliCli('', casa)[0]
    return async args => {
      // fonti.lancia uses execFile with an argv array and no shell.
      const r = json(await dip.lancia(bin, [...args, '--environment', 'local', '--json'], args[1] === 'send' ? 20000 : 500)
        .catch(e => { throw str(e?.syscall).startsWith('spawn') ? new Rifiuto('CLI') : e }))
      if (!r.ok || !r.result) throw r.error && rifiutato(r.error) ? new Rifiuto('CLI') : new Error('CLI')
      return r.result
    }
  }

  async function carica(): Promise<Extra> {
    const inizio = adesso(), cli = await esecutore()
    const workers = operai(cli, avvii, cursori, adesso())
    const [lista, ps] = await Promise.all([cli(['agent', 'list']).catch(() => null), cli(['worktree', 'ps', '--limit', '300']).catch(() => null)])
    if (!lista && !ps) { await workers; throw new Error('CLI') }
    const { agenti, spazi, sigle, soli } = unisci(array(lista?.agents), array(ps?.worktrees), casa, adesso())
    if (lista && ps) nascosti = soli
    for (const g of array(lista?.agents)) if (nascosti.has(g.orcaSessionId) && g.state === 'working' && g.mainAgentState === 'done') {
      const a = agenti.find(x => x.sessione === g.orcaSessionId)
      if (a) a.bada = true
    }
    // Without the list of the agents those are known only from the time before, and nothing is sent to them.
    if (!lista) for (const a of ultimo?.agenti ?? []) if (nascosti.has(a.sessione) && !agenti.some(x => x.sessione === a.sessione)) {
      agenti.push({ ...a, domande: [], risponde: false })
    }
    // A failed listing says nothing about who has finished.
    if (ps) segna(agenti, sigle, adesso())
    // Nor about who sent whom: only the listing of the workspaces tells that, and the helpers. What it last said stays.
    else for (const a of agenti) {
      const prima = ultimo?.agenti.find(x => x.sessione === a.sessione)
      if (prima) Object.assign(a, { capo: prima.capo, aiutanti: prima.aiutanti.filter(x => x.stato === 'lavoro'), altri: prima.altri })
    }
    // Keep asynchronous history independent of CLI completion order.
    const storici = agenti.map(a => ({ ...a }))
    const storia = database && agenti.length ? localeExtra(database, storici, leggi, sigle, [...piccoli.values()], adesso(), nascosti, mittenti).then(x => { aperta = true; return x }, () => null) : null
    const assegnati = new Set<string>()
    for (const { w, pane, modello, sforzo } of await workers) {
      const id = /^structured-agent-session-([a-f0-9-]+):/i.exec(str(pane))?.[1]
      const a = agenti.find(x => id ? x.sessione === id : x.chiavi.includes(w.terminal))
      if (!a || assegnati.has(a.sessione) || (w.workspace && spazi.get(a.sessione) !== w.workspace)) continue
      assegnati.add(a.sessione)
      a.modello ||= modello || str(str(w.agent).split('/')[1])
      a.sforzo ||= str(sforzo)
      if (str(w.terminal) && !a.chiavi.includes(w.terminal)) a.chiavi.push(w.terminal)
    }
    const letta = await storia, messaggi = letta || [], tutti = new Map(storici.map(a => [a.sessione, a]))
    // What a chat said once of who sent it holds also when Orca shows its workspace again, or forgets the parent.
    for (const a of storici) {
      const m = mittenti.get(a.sessione)
      if (!a.capo && m?.capo) sotto(tutti, a.sessione, m.capo)
      // Of an agent in a terminal there is no chat to read: nothing will say it, and nobody waits for it.
      if (nascosti.has(a.sessione) && a.risponde && !m && aperta) a.incerto = true
      else delete a.incerto
    }
    for (const id of mittenti.keys()) if (!tutti.has(id)) mittenti.delete(id)
    for (const [i, a] of agenti.entries()) {
      const s = storici[i]
      // Actual usage wins over launch options. A configured fallback in the
      // database cannot displace a model reported by a live CLI worker.
      if (s.contesto === null) {
        s.modello = a.modello || s.modello
        s.sforzo = a.sforzo || s.sforzo
      }
    }
    for (const v of piccoli.values()) if (v.via !== null && v.reso) {
      const a = storici.find(x => x.sessione === v.sessione)
      if (!a) continue
      // The result of a sub-agent takes the place of the latest command, if there is no other.
      const di = (f: (x: ExtraAgente['aiutanti'][number]) => boolean) => a.aiutanti.filter(f)
      const posti = conPosto(di(x => x.tipo === 'agente' && x.stato === 'lavoro'), di(x => x.tipo === 'comando'), [...di(x => x.stato === 'finito'), { ...v.voce, stato: 'finito' }])
      a.aiutanti = posti.aiutanti
      a.altri = { agenti: a.altri.agenti, comandi: a.altri.comandi + posti.altri.comandi }
    }
    return { quando: adesso(), letto: ps ? inizio : ultimo?.letto ?? 0, agenti: storici, posta: messaggi }
  }

  function extra() {
    if (ultimo && adesso() - ultimo.quando < 3000) return Promise.resolve(ultimo)
    if (!inCorso) inCorso = carica().then(r => (ultimo = r)).finally(() => { inCorso = undefined })
    return inCorso
  }

  async function invia(input: Invio): Promise<Esito> {
    const sessione = str(input?.sessione), testo = str(input?.testo).trim(), id = str(input?.richiesta).trim()
    const errore = (motivo: string): Esito => ({ stato: 'errore', motivo })
    if (!ID_BOT.test(sessione) || !id || !testo || testo.startsWith('--') || testo.includes('\0') || Array.from(testo).length > 4000) return errore('input')
    if (!ultimo || !(await extra().catch(() => null))?.agenti.some(a => a.sessione === sessione && a.risponde)) return errore('sessione')
    const chiave = JSON.stringify([sessione, id]), ora = adesso()
    const prima = partenze.get(chiave)
    if (prima) {
      const esito = await prima.esito
      return esito.stato === 'inviata' && prima.testo !== testo ? { stato: 'gia', testo: prima.testo } : esito
    }
    // Solo gli esiti ricordati scadono, in ordine di arrivo. Un rifiuto lascia libero il tentativo successivo.
    for (const [k, { quando }] of inviati) {
      if (ora - quando < 30 * 60000) break
      inviati.delete(k)
    }
    const gia = inviati.get(chiave)
    if (gia && !gia.forse) return gia.testo === testo ? { stato: 'inviata' } : { stato: 'gia', testo: gia.testo }
    if (gia && input.conferma !== true) return { stato: 'forse', testo: gia.testo }
    const invio = esecutore().then(cli => cli(['agent', 'send', 'orca_session_id:' + sessione, testo]))
      .then((r): Esito => r?.accepted === false ? errore('CLI') : { stato: 'inviata' },
        (e): Esito => e instanceof Rifiuto ? errore('CLI') : { stato: 'forse', testo })
    partenze.set(chiave, { testo, esito: invio })
    try {
      const esito = await invio
      if (esito.stato !== 'errore') {
        inviati.delete(chiave)
        inviati.set(chiave, { testo, quando: adesso(), forse: esito.stato === 'forse' })
        if (inviati.size > 256) inviati.delete(inviati.keys().next().value!)
      }
      return esito
    } finally { partenze.delete(chiave) }
  }
  if (opzioni.invii) orca.panels.handle('gilda.consegne', consegne(orca, opzioni.invii))
  orca.panels.handle('gilda.extra', extra)
  orca.panels.handle('gilda.invia', invia)
}
