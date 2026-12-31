// Agents whose workspace Orca keeps out of its lists (`externalWorktreeVisibility: "hide"`). Everything here is invented: a
// stand-in CLI and a stand-in session database, through the same readings the panel and the Guild make.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rename, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { mockHost, mountWorker } from 'orca/testing'
import { avviaGilda } from './gilda'
import { leggiCliAGiri, memoriaCli, type Dipendenze } from './fonti'
import { componi, normaCli } from './norma'
import { NEUTRE } from './opzioni'
import { avvia, deactivate } from './worker'
import { continuita, partenze, recenti, scena } from '../panel/gilda/dati.js'

type Campi = Record<string, any>
const CASA = '/Users/demo', ORA = Date.UTC(2026, 5, 10, 12), SECONDO = 1000, MIN = 60000
const REPO = 'repo-porto', PROGETTO = 'porto-maps'
const uuid = (n: number) => '00000000-0000-4000-8000-' + String(n).padStart(12, '0')
const VELA = uuid(1), ALBA = uuid(2), LUCE = uuid(11), MAREA = uuid(12), BOA = uuid(13)
const pannello = (s: string) => `structured-agent-session-${s}:leaf`
const nomi: Record<string, string> = { [VELA]: 'Vela', [ALBA]: 'Alba' }

/** An agent as `agent list` gives it. `dove`: the folder of its workspace. */
const agente = (s: string, title: string, campi: Campi = {}, dove = 'hidden-' + s.slice(-2)): Campi => ({
  orcaSessionId: s, kind: 'chat', agent: 'claude', state: 'working', mainAgentState: 'working', worktreeId: `${REPO}::${CASA}/work/${dove}`,
  workspace: dove, repo: PROGETTO, hostId: 'local', paneKey: pannello(s), title, lastAssistantMessage: 'Reading the charts', updatedAt: ORA - 2 * MIN, ...campi
})
/** The same agent as `worktree ps` gives it, with the workspace around it. */
const scheda = (a: Campi, campi: Campi = {}, w: Campi = {}): Campi => ({
  workspaceKind: 'git', worktreeId: a.worktreeId, repoId: REPO, hostId: 'local', repo: PROGETTO, path: a.worktreeId.split('::')[1], branch: '', displayName: a.workspace, status: 'working', bot: null, linkedPR: null,
  agents: [{ paneKey: a.paneKey, address: 'orca_session_id:' + a.orcaSessionId, orcaSessionId: a.orcaSessionId, parentPaneKey: null, state: a.state, agentType: 'claude', taskTitle: null, conversationName: a.title, stateStartedAt: ORA - 5 * MIN, updatedAt: a.updatedAt, mainAgent: { state: a.state }, children: [], ...campi }], ...w
})
const casaBot = (s: string): Campi => ({
  workspaceKind: 'folder-workspace', worktreeId: 'folder:' + s, repoId: 'folder', hostId: 'local', repo: 'Bots', path: `${CASA}/.orca/bots/${nomi[s].toLowerCase()}`, branch: '', displayName: nomi[s], status: 'working', bot: nomi[s], botHome: true,
  agents: [{ paneKey: pannello(s), address: 'orca_session_id:' + s, orcaSessionId: s, parentPaneKey: null, state: 'working', agentType: 'claude', conversationName: 'Home', stateStartedAt: ORA - MIN, updatedAt: ORA, children: [] }]
})
const chatBot = (s: string): Campi => ({ orcaSessionId: s, kind: 'chat', agent: 'claude', state: 'working', worktreeId: 'folder:' + s, workspace: nomi[s], hostId: 'local', paneKey: pannello(s), title: 'Home', updatedAt: ORA })

/** One computer. What the CLI answers is in `m`, and a test changes it between a reading and the next; `scrivi` and the like fill the chats. */
async function mondo(t: any, inizio: { lista?: Campi[]; schede?: Campi[]; operai?: Campi[]; mostra?: Record<string, Campi> } = {}) {
  const cartella = await mkdtemp(join(tmpdir(), 'nascosti-'))
  const file = join(cartella, 'domain.db'), db = new DatabaseSync(file)
  t.after(() => { db.close(); return rm(cartella, { recursive: true, force: true }) })
  db.exec(`CREATE TABLE agent_session_records(session_id,record_json); CREATE TABLE journal_chat_state(session_id,epoch);
    CREATE TABLE journal_items(session_id,epoch,ordinal,kind,hidden,root,message_role,prompt,lifecycle_state,payload_json)`)
  let n = 0
  const scrivi = (s: string, body: Campi, quando = ORA) => {
    if (!db.prepare('SELECT 1 FROM journal_chat_state WHERE session_id=?').get(s)) db.prepare('INSERT INTO journal_chat_state VALUES (?,1)').run(s)
    db.prepare('INSERT INTO journal_items VALUES (?,1,?,?,0,1,?,1,NULL,?)').run(s, ++n, body.kind, body.role ?? null, JSON.stringify({ itemId: 'i' + n, observedAt: quando, body }))
  }
  /** The first message of a worker, as Orca writes it: the task, with the dispatch and the session that sent it. */
  const compito = (a: string, da: string, dispatchId = 'ctx_' + a.slice(-4), campi: Campi = {}) => scrivi(a, { kind: 'message', role: 'user', blocks: [{ text: 'SECRET' }], from: {
    kind: 'agent', senders: [{ party: { orcaSessionId: da, address: 'orca_session_id:' + da, terminalHandle: null }, relation: 'coordinator', ...campi }], orchestration: { message: 'task', runId: 'run_1', taskId: 'task_1', dispatchId } } })
  const turno = (s: string, campi: Campi) => scrivi(s, { kind: 'turn', ...campi })
  const m: Campi = { ora: ORA, rotti: new Set<string>(), lista: inizio.lista ?? [], schede: inizio.schede ?? [], operai: inizio.operai ?? [], mostra: inizio.mostra ?? {}, lanci: [] as string[] }
  /** The database cannot be opened (`false`), or can again. */
  const base = (c: boolean) => rename(...(c ? [file + '-away', file] : [file, file + '-away']) as [string, string])
  const bots = [VELA, ALBA]
  const cli = async (args: string[]): Promise<any> => {
    const c = args.filter((x, i) => x !== '--json' && x !== '--environment' && args[i - 1] !== '--environment').join(' ')
    m.lanci.push(c)
    for (const r of m.rotti) if (c.startsWith(r)) throw new Error('timeout')
    if (c === 'agent list') return structuredClone({ agents: [...bots.map(chatBot), ...m.lista], truncated: false })
    if (c.startsWith('worktree ps')) return structuredClone({ worktrees: [...bots.map(casaBot), ...m.schede] })
    if (c === 'bot list') return { bots: bots.map(s => ({ id: s, name: nomi[s], agent: 'claude' })) }
    if (c.startsWith('bot chats')) return { chats: [{ id: args[args.indexOf('--bot') + 1], home: true, title: 'Home', lastActivityAt: ORA, lastSaid: 'x', lastAsked: 'x' }] }
    if (c.startsWith('bot item')) return { items: [] }
    if (c.startsWith('bot work')) return { items: [], workspaces: [] }
    if (c.startsWith('orchestration worker-list')) return { workers: m.operai }
    if (c.startsWith('orchestration worker-show')) return m.mostra[args[3]] ?? {}
    return {}
  }
  const dip = { casa: CASA, posto: { sistema: 'darwin', ambiente: {} }, vivo: () => true, adesso: () => m.ora, lancia: async (_: string, args: string[]) => JSON.stringify({ ok: true, result: await cli(args) }) } as unknown as Dipendenze
  const metodi: Record<string, (x?: Campi) => Promise<any>> = {}
  avviaGilda({ panels: { handle: (k: string, f: any) => { metodi[k] = f } } } as any, { cli, casa: cartella, adesso: () => m.ora, database: file } as any)
  const mem = memoriaCli()
  let memoria: any, partiti: any
  const quadro = async (tutto = false) => {
    const parte = normaCli(await leggiCliAGiri(dip, '', mem, { tutto, tuttiGliItem: true }), CASA)
    return m.q = componi({ adesso: m.ora, cli: { parte, quando: m.ora, errore: null }, motore: { parte: null, errore: null }, motoreSpento: true, api: { workspaces: null }, botInArrivo: [], casa: CASA, opzioni: NEUTRE } as any) as any
  }
  const extra = async () => (m.extra = await metodi['gilda.extra']())
  /** What the page does with the last readings. */
  const disegna = () => {
    memoria = continuita(memoria, m.q, m.extra)
    const s: any = scena(m.q, { ora: m.ora, extra: m.extra, memoria, partiti })
    partiti = partenze(partiti, s, m.ora)
    const vista: any = recenti(s), chi = (a: any) => nomi[a.sessione] ?? a.nome
    m.s = s; m.vista = vista
    m.tutti = s.gruppi.flatMap((g: any) => [g.capo, ...g.attori]).filter(Boolean)
    return Object.fromEntries(vista.gruppi.map((g: any) => [g.capo ? chi(g.capo) : g.nome, g.attori.map(chi).sort()]))
  }
  /** Both readings, `dopo` ms later, and the hall they make: who sits with whom. */
  const giro = async (dopo = 0) => { m.ora += dopo; await quadro(); await extra(); return disegna() }
  const gatto = (nome: string) => m.tutti.find((a: any) => a.nome === nome)
  return { m, base, cli, scrivi, compito, turno, quadro, extra, disegna, giro, gatto, invia: metodi['gilda.invia'], dip, mem }
}

test('a worker in a workspace Orca hides sits under the chat that sent it, with its name, state, time, model and folder', async t => {
  const luce = agente(LUCE, 'Draw the tide chart')
  const w = await mondo(t, { lista: [luce], operai: [{ dispatchId: 'ctx_0011', liveness: 'live', agent: 'claude/claude-opus-5-6', terminal: 'structworker_1', workspace: luce.worktreeId }],
    mostra: { ctx_0011: { dispatch: { assigneePaneKey: `structured-agent-session-${LUCE}:other` }, worker: { startOptions: { runtime: { model: 'claude-opus-5-6', effort: 'high' } } } } } })
  w.compito(LUCE, VELA)
  w.turno(LUCE, { state: 'running', startedAt: ORA - 7 * MIN })
  assert.deepEqual(await w.giro(), { Vela: ['Draw the tide chart'], Bots: ['Alba'] })
  const a = w.gatto('Draw the tide chart')
  assert.deepEqual([a.stato, a.da, a.modello, a.sforzo, a.agente, a.dove, a.sessione, a.risponde], ['lavoro', ORA - 7 * MIN, 'claude-opus-5-6', 'high', 'Claude Code', PROGETTO, LUCE, true])
  assert.deepEqual(a.apri, { percorso: '~/work/hidden-11', terminale: 'orca_session_id:' + LUCE })
  assert.ok(!JSON.stringify(w.m.extra).includes('SECRET'))
  assert.deepEqual(w.m.lanci.filter((c: string) => /show|worktree show/.test(c)).filter((c: string) => !c.startsWith('orchestration worker-show')), [])
})

test('with no record of who sent it, it sits in the squad of its project, never under a bot', async t => {
  const w = await mondo(t, { lista: [agente(LUCE, 'By hand'), agente(MAREA, 'Mail only'), agente(BOA, 'Sender gone')] })
  w.scrivi(LUCE, { kind: 'message', role: 'user', blocks: [{ text: 'hello' }] })
  // A bot that only wrote to it did not send it; a task whose sender is not on this computer names nobody.
  w.scrivi(MAREA, { kind: 'message', role: 'user', from: { kind: 'agent', senders: [{ party: { orcaSessionId: VELA } }], orchestration: { message: 'mail-notice', dispatchId: 'ctx_0012' } } })
  w.compito(BOA, uuid(99))
  assert.deepEqual(await w.giro(), { [PROGETTO]: ['By hand', 'Mail only', 'Sender gone'], Bots: ['Alba', 'Vela'] })
})

test('an agent in both lists is one cat, matched by its session or by its pane, and what the workspaces say of it wins', async t => {
  const luce = agente(LUCE, 'Draw the tide chart', { state: 'done' })
  const w = await mondo(t, { lista: [luce], schede: [scheda({ ...luce, state: 'working' }, { parentPaneKey: pannello(ALBA) })] })
  w.compito(LUCE, VELA)
  assert.deepEqual(await w.giro(), { Alba: ['Draw the tide chart'], Bots: ['Vela'] })
  assert.deepEqual([w.m.q.conteggi.agenti, w.m.tutti.length, w.gatto('Draw the tide chart').stato], [3, 3, 'lavoro'])
  // A terminal agent has an address of its own there.
  w.m.lista = [agente(LUCE, 'Shell', { kind: 'terminal', paneKey: 'pane-1' })]
  w.m.schede = [scheda(luce, { orcaSessionId: null, address: 'term_1', paneKey: 'pane-1' })]
  await w.giro(5000)
  assert.equal(w.m.q.conteggi.agenti, 3)
  // The hidden workspace is shown again, or a worker is started: the same cat, in the same place.
  w.m.lista = [luce]; w.m.schede = []
  assert.deepEqual(await w.giro(5000), { Vela: ['Draw the tide chart'], Bots: ['Alba'] })
  const chiave = w.gatto('Draw the tide chart').chiave
  w.m.schede = [scheda(luce)]
  assert.deepEqual(await w.giro(5000), { Vela: ['Draw the tide chart'], Bots: ['Alba'] }, 'who sent it was read by id: it is not forgotten')
  assert.equal(w.gatto('Draw the tide chart').chiave, chiave)
})

test('two workers with the same title under two bots, and two workers in one hidden workspace, each under its own', async t => {
  const w = await mondo(t, { lista: [agente(LUCE, 'Check the lights'), agente(MAREA, 'Check the lights'), agente(BOA, 'Second in there', {}, 'hidden-11')] })
  w.compito(LUCE, VELA); w.compito(MAREA, ALBA); w.compito(BOA, ALBA)
  assert.deepEqual(await w.giro(), { Vela: ['Check the lights'], Alba: ['Check the lights', 'Second in there'] })
  const sotto = Object.fromEntries(w.m.tutti.filter((a: any) => a.capo).map((a: any) => [a.sessione, w.m.tutti.find((b: any) => b.chiave === a.capo).sessione]))
  assert.deepEqual(sotto, { [LUCE]: VELA, [MAREA]: ALBA, [BOA]: ALBA })
  // One workspace, two agents: one tab in the room.
  assert.equal(w.m.q.schede.filter((s: any) => s.progetto === PROGETTO).length, 2)
})

test('a worker sent by a hidden worker sits in the squad of the bot at the top; a later task by another chat moves it, mail does not', async t => {
  const w = await mondo(t, { lista: [agente(LUCE, 'Lead'), agente(MAREA, 'Helper')] })
  w.compito(LUCE, VELA); w.compito(MAREA, LUCE)
  assert.deepEqual(await w.giro(), { Vela: ['Helper', 'Lead'], Bots: ['Alba'] })
  w.scrivi(MAREA, { kind: 'message', role: 'user', from: { kind: 'agent', senders: [{ party: { orcaSessionId: ALBA } }], orchestration: { message: 'mail-notice' } } })
  assert.deepEqual(await w.giro(5000), { Vela: ['Helper', 'Lead'], Bots: ['Alba'] })
  w.compito(MAREA, ALBA, 'ctx_2222')
  assert.deepEqual(await w.giro(5000), { Vela: ['Lead'], Alba: ['Helper'] })
  // Two that say they sent each other: no circle, and nobody is lost.
  w.compito(LUCE, MAREA, 'ctx_3333'); w.compito(MAREA, LUCE, 'ctx_4444')
  await w.giro(5000)
  assert.equal(w.m.tutti.length, 4)
})

test('a hidden worker that ends stays ten minutes and leaves for good, and it goes at once when Orca lists it no more', async t => {
  const w = await mondo(t, { lista: [agente(LUCE, 'Draw the tide chart')] })
  w.compito(LUCE, VELA)
  await w.giro()
  // Orca touches `updatedAt` also afterwards: the end is the moment it was first seen in that state, or the end of its turn.
  w.m.lista = [agente(LUCE, 'Draw the tide chart', { state: 'done', mainAgentState: 'done', updatedAt: ORA + 5000 })]
  assert.deepEqual(await w.giro(5000), { Vela: ['Draw the tide chart'], Bots: ['Alba'] })
  w.m.lista[0].updatedAt = ORA + 9 * MIN
  assert.deepEqual(await w.giro(9 * MIN), { Vela: ['Draw the tide chart'], Bots: ['Alba'] })
  assert.equal(w.m.q.progetti.find((p: any) => p.nome === PROGETTO).agenti[0].da, ORA + 5000)
  // Gone from the hall as any other worker; Orca still lists it, so its bot keeps the table.
  assert.deepEqual(await w.giro(MIN), { Vela: [], Bots: ['Alba'] })
  assert.equal(w.gatto('Draw the tide chart').partito, true)
  w.m.lista = []
  assert.deepEqual(await w.giro(5000), { Bots: ['Alba', 'Vela'] })
  assert.equal(w.gatto('Draw the tide chart'), undefined)
})

test('its own turn is over and something of its own still runs: it stays, and reads instead of typing', async t => {
  const w = await mondo(t, { lista: [agente(LUCE, 'Watch the lights', { mainAgentState: 'done', workingMode: 'monitoring' }), agente(MAREA, 'Type')] })
  for (const s of [LUCE, MAREA]) w.compito(s, VELA)
  w.turno(LUCE, { state: 'completed', outcome: 'success', startedAt: ORA - 90 * MIN, completedAt: ORA - 60 * MIN })
  w.turno(MAREA, { state: 'running', startedAt: ORA - MIN })
  assert.deepEqual(await w.giro(), { Vela: ['Type', 'Watch the lights'], Bots: ['Alba'] })
  assert.deepEqual(['Watch the lights', 'Type'].map(n => [w.gatto(n).stato, w.gatto(n).attivita]), [['lavoro', 'veglia'], ['lavoro', 'lavora']])
  assert.deepEqual(await w.giro(20 * MIN), { Vela: ['Type', 'Watch the lights'], Bots: ['Alba'] })
})

test('a new hidden worker waits until its task is written in its chat, then sits down once; half a minute at most', async t => {
  const w = await mondo(t, { lista: [agente(MAREA, 'Already here')] })
  w.compito(MAREA, VELA)
  const prima = await w.giro()
  w.m.lista.push(agente(LUCE, 'New one'))
  // Listed, and its chat is still empty: nobody can say yet who sent it.
  assert.deepEqual(await w.giro(5000), prima)
  w.compito(LUCE, ALBA)
  assert.deepEqual(await w.giro(5000), { Vela: ['Already here'], Alba: ['New one'] })
  w.m.lista.push(agente(BOA, 'Silent'))
  for (let i = 0; i < 6; i++) assert.deepEqual(await w.giro(5000), { Vela: ['Already here'], Alba: ['New one'] })
  assert.deepEqual(await w.giro(5000), { Vela: ['Already here'], Alba: ['New one'], [PROGETTO]: ['Silent'] })
  // In a terminal there is no chat where a task could be: it does not wait.
  w.m.lista.push(agente(uuid(14), 'Shell', { kind: 'terminal' }))
  assert.deepEqual((await w.giro(5000))[PROGETTO], ['Shell', 'Silent'])
})

test('where there is no session database a new one is not kept waiting for what nothing will say', async t => {
  const w = await mondo(t)
  await w.base(false)
  await w.giro()
  w.m.lista = [agente(LUCE, 'New one')]
  assert.deepEqual(await w.giro(5000), { [PROGETTO]: ['New one'], Bots: ['Alba', 'Vela'] })
})

test('when `agent list`, the workspaces or the database fail for a while, nobody disappears and nobody moves', async t => {
  const visto = agente(BOA, 'In the open')
  const w = await mondo(t, { lista: [agente(LUCE, 'Lead'), agente(MAREA, 'Helper'), visto], schede: [scheda(visto, { parentPaneKey: pannello(ALBA) })] })
  w.compito(LUCE, VELA); w.compito(MAREA, LUCE)
  const prima = await w.giro(), chiavi = () => w.m.tutti.map((a: any) => a.chiave + '<' + a.capo).sort()
  assert.deepEqual(prima, { Vela: ['Helper', 'Lead'], Alba: ['In the open'] })
  const ferme = chiavi()
  for (const [rotti, db] of [[['agent list'], true], [['worktree ps'], true], [[], false], [['agent list'], false], [['worktree ps', 'orchestration'], true]] as [string[], boolean][]) {
    w.m.rotti = new Set(rotti); if (!db) await w.base(false)
    for (let i = 0; i < 3; i++) { assert.deepEqual(await w.giro(5000), prima, rotti.join() + db); assert.deepEqual(chiavi(), ferme) }
    w.m.rotti.clear(); if (!db) await w.base(true)
    assert.deepEqual(await w.giro(5000), prima)
  }
  // Without a fresh list nothing is sent, and one in the open that ends meanwhile is not kept by the old list.
  w.m.rotti = new Set(['agent list']); w.m.schede = []
  await w.giro(5000)
  assert.equal(w.gatto('In the open'), undefined)
  assert.equal(w.gatto('Lead').risponde, false)
  assert.equal((await w.invia({ sessione: LUCE, richiesta: 'r', testo: 'hi' })).stato, 'errore')
})

test('nothing is made up when the workspaces were never read, and agents of another computer stay out', async t => {
  const w = await mondo(t, { lista: [agente(LUCE, 'Here'), agente(MAREA, 'Elsewhere', { hostId: 'server' }), { ...agente(BOA, 'Nameless'), worktreeId: 'folder:x', repo: undefined, workspace: 'quay' }] })
  w.m.rotti = new Set(['worktree ps'])
  const q = await w.quadro()
  // The homes of the bots are folders: until the workspaces are read nobody knows whose they are.
  assert.deepEqual(q.progetti.map((p: any) => [p.nome, p.agenti.map((a: any) => a.nome)]), [[PROGETTO, ['Here']]])
  w.m.rotti.clear()
  w.m.ora += 5000
  assert.deepEqual((await w.quadro()).progetti.map((p: any) => [p.nome, p.agenti.map((a: any) => a.nome)]).sort(), [['Bots', ['Vela', 'Alba']], [PROGETTO, ['Here']], ['quay', ['Nameless']]])
})

test('the classic Office and the Guild count the same agents, and one that waits for the person is in both', async t => {
  const w = await mondo(t, { lista: [agente(LUCE, 'Works'), agente(MAREA, 'Asks', { state: 'waiting' })] })
  w.compito(LUCE, VELA); w.compito(MAREA, VELA)
  await w.giro()
  assert.deepEqual([w.m.q.conteggi.agenti, w.m.q.conteggi.lavoro, w.m.q.conteggi.aspettano], [4, 3, 1])
  assert.deepEqual([w.m.vista.conti.tutti, w.m.vista.conti.lavoro, w.m.vista.conti.aspetta], [4, 3, 1])
  assert.deepEqual(w.m.s.richieste.map((r: any) => r.chi), ['Asks'])
  assert.deepEqual(w.m.q.attese.map((x: any) => x.chi), ['Asks'])
})

test('no command more for each agent: with sixty hidden workers a refresh runs the same commands, and who sent them is read once', async t => {
  const tanti = Array.from({ length: 60 }, (_, i) => agente(uuid(100 + i), 'Worker ' + i))
  const w = await mondo(t, { lista: tanti })
  for (const a of tanti) w.compito(a.orcaSessionId, VELA)
  await w.giro()
  w.m.lanci.length = 0
  assert.equal((await w.giro(5000)).Vela.length, 60)
  assert.equal(w.m.lanci.filter((c: string) => c === 'agent list').length, 2, 'one for the panel, one for the Guild')
  assert.ok(w.m.lanci.length < 14, w.m.lanci.join('\n'))
})

test('a click on a hidden agent opens its own workspace, not the one of the folder around it', async t => {
  const w = await mondo(t, { lista: [agente(LUCE, 'Draw the tide chart', { worktreeId: `${REPO}::${CASA}/work/porto/.trees/tide` })] })
  const dip = { ...w.dip, dopo: () => ({ annulla() {} }), osserva: () => ({ chiudi() {} }), elenca: async () => [], leggiFile: async () => { throw new Error('ENOENT') }, stato: async () => { throw new Error('ENOENT') }, vero: async (p: string) => p } as unknown as Dipendenze
  const host = mockHost({ results: { 'workspace.list': { workspaces: [{ id: `${REPO}::${CASA}/work/porto`, name: 'main', path: `${CASA}/work/porto`, project: PROGETTO }], truncated: false }, 'terminal.focus': { focused: false }, 'workspace.open': { opened: true }, 'statusBar.update': { ok: true }, 'notifications.show': { delivered: true } } })
  const worker = await mountWorker({ default: (orca: any) => avvia(orca, dip), deactivate }, { host, events: ['agent.status.changed', 'workspace.changed', 'workspace.created', 'workspace.removed'], commands: ['show'] })
  t.after(() => worker.deactivate())
  const q = await worker.request('regia.aggiorna') as any
  const a = q.progetti.find((p: any) => p.nome === PROGETTO).agenti[0]
  assert.deepEqual(await worker.request('regia.apri', { percorso: a.cartella, terminale: a.terminale }), { aperto: true, come: 'scheda' })
  assert.deepEqual(host.callsOf('workspace.open'), [{ workspaceId: `${REPO}::${CASA}/work/porto/.trees/tide` }])
})
