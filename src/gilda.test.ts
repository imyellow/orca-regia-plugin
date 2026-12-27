// Invented snapshots only. Worker tests inject an executor and never contact a running agent.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { avviaGilda } from './gilda'
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { PERSONAGGI, assegna, testoRisposta, MESTIERI, chiaveAttore, differenze, mestiereDi, pulito, scena } from '../panel/gilda/dati.js'
import { Bacheca, Risposta } from '../panel/gilda/bacheca.js'
import { Gilda } from '../panel/gilda/gilda.js'
import { disponi, libero, NOMI_SCENE } from '../panel/gilda/palco.js'
import { Attore } from '../panel/gilda/attori.js'
import { ingombro } from '../panel/gilda/strade.js'
import { Vita } from '../panel/gilda/vita.js'

type Campi = Record<string, unknown>
const progetto = (nome: string, agenti: Campi[], schede: string[] = []) => ({ nome, agenti, schede })
const quadro = (agenti: Campi[], extra: Campi = {}) => ({ progetti: [progetto('Porto', agenti)], ...extra })
const uno = (a: Campi, b?: Campi) => scena(quadro([a], { bot: b ? [b] : [] })).gruppi[0].attori[0]
const gruppo = (n: number, stato: string, prefisso = 't') => Array.from({ length: n }, (_, i) => ({
  nome: 'Session', terminale: prefisso + String(i).padStart(2, '0'), stato, daSecondi: n - i
}))
const avatar = { nome: 'Vela', bot: true }
const bot = { id: 'b1', nome: 'vela' }
const conti = { tutti: 0, lavoro: 0, aspetta: 0, errore: 0, finito: 0, riposo: 0 }

test('guild trades recognize traditional and simplified Chinese, English and Japanese', () => {
  const esempi = {
    codice: ['寫程式', '重构模块', 'Implement parser', '機能を実装'],
    ricerca: ['調查', '市场调研', 'Research', '調査'],
    server: ['伺服器', '监控', 'Monitor uptime', 'サーバー監視'],
    dati: ['資料分析', '数据统计', 'Analyze CSV', 'データ集計'],
    revisione: ['程式碼審查', '代码评审', 'Code review', 'レビュー'],
    prova: ['測試', '回归测试', 'Run TESTS', 'テスト'],
    rilascio: ['發布', '打包上线', 'Deploy', 'リリース'],
    disegno: ['圖片', '界面设计', 'UI icons', '画像デザイン'],
    testi: ['寫文件', '翻译文档', 'README', '翻訳'],
    soldi: ['金流', '交易', 'Payments', '決済'],
    piano: ['規劃', '拆解计划', 'Roadmap', '計画'],
    posta: ['訊息', '客服沟通', 'Reply to email', 'メール返信'],
    riparo: ['修復', '修复', 'Bug fix', '不具合修正'],
    generico: ['晴天', '月亮', 'latest preview contest prefix', '桜']
  }
  assert.deepEqual(MESTIERI, Object.keys(esempi))
  for (const [mestiere, titoli] of Object.entries(esempi)) {
    for (const nome of titoli) assert.equal(mestiereDi({ nome }), mestiere, nome)
  }
})

test('a title outweighs both other fields, then a tab beats details and ties have a fixed order', () => {
  const campi = { nome: 'Debug', scheda: 'Research', dettaglio: 'research '.repeat(50) }
  assert.equal(mestiereDi(campi), 'riparo')
  assert.equal(mestiereDi({ scheda: '測試', dettaglio: 'Monitor' }), 'prova')
  assert.equal(mestiereDi({ dettaglio: '翻訳' }), 'testi')
  assert.equal(mestiereDi({ nome: 'Test and research' }), 'ricerca')
  assert.equal(mestiereDi({ nome: 'Research and test' }), 'ricerca')
  assert.equal(mestiereDi({ titolo: '調査' }), 'ricerca')
  assert.equal(mestiereDi(null), 'generico')
})

test('markdown is reduced to a single readable line before truncation', () => {
  const s = '## **Notes**\n  * [API](https://example.org/wiki/Api_(v2))\n- [x] `ok`\n1. __ready__\n+ next\t line'
  assert.equal(pulito(s, 100), 'Notes API ok ready next line')
  assert.equal(pulito(s, 6), 'Notes…')
  assert.equal(pulito(null, 7), '')
  assert.equal(pulito('a', 0), '')
  assert.equal(pulito('ab', 1), '…')
})

test('truncation counts the ellipsis and preserves joined emoji, flags and combining marks', () => {
  const s = '👩🏽‍💻🇨🇦e\u0301'
  assert.equal(pulito(s, 3), s)
  assert.equal(pulito(s + '中文', 4), s + '…')
  assert.equal(pulito('🙂'.repeat(92), 90), '🙂'.repeat(89) + '…')
})

test('keys use the original project for bots, a terminal first for others and a folder as fallback', () => {
  assert.equal(chiaveAttore({ ...avatar, terminale: 't' }, 'P'), 'bot:P/Vela')
  assert.equal(chiaveAttore({ nome: 'N', terminale: 't', cartella: '/a' }, 'P'), 't')
  assert.equal(chiaveAttore({ nome: 'N', cartella: '/a' }, 'P'), 'P/N//a')
  assert.equal(chiaveAttore({ nome: 'N' }, 'P'), 'P/N/')
  assert.equal(chiaveAttore(null, null), '//')
})

test('brief names remove leading emoji and the server suffix and decode the last URL component', () => {
  assert.equal(uno({ nome: ' 👨‍👩‍👧‍👦  🇨🇦 Vela (Nord)', server: 'Nord' }).breve, 'Vela')
  assert.equal(uno({ nome: 'Vela (Sud)', server: 'Nord' }).breve, 'Vela (Sud)')
  assert.equal(uno({ nome: '🔎 https://example.org/dir/%E9%9B%AA/?a=1#b' }).breve, '雪')
  assert.equal(uno({ nome: 'https://example.org/' }).breve, 'example.org')
  assert.ok(uno({ nome: 'https://example.org/%ZZ' }).breve)
  assert.ok(uno({ nome: '字'.repeat(120) }).breve.endsWith('…'))
})

test('an actor keeps its metadata and a clean detail separately from the question', () => {
  const a = {
    nome: 'Research', stato: 'aspetta te', domanda: '**Go?**', dettaglio: '# ' + '星'.repeat(700),
    agente: 'Codex', modello: 'demo', sforzo: 'high', contestoPct: 0, ruolo: 'worker',
    inSfondo: true, scheda: 'A', server: 'Nord', subAttivi: 3, da: 0, daSecondi: 12
  }
  const r = uno(a)
  assert.deepEqual(r, {
    chiave: 'Porto/Research/', nome: 'Research', breve: 'Research', bot: false, botId: null,
    stato: 'aspetta', anche: true, mestiere: 'ricerca', fa: 'Go?', testo: '星'.repeat(599) + '…',
    capo: null, aiutanti: [], sotto: 0, attivita: 'lavora', domandaBreve: 'Go?',
    domanda: 'Go?', da: 0, agente: 'Codex', modello: 'demo', sforzo: 'high', contestoPct: 0,
    sub: 3, ruolo: 'worker', scheda: 'A', inSfondo: true, server: 'Nord', apri: null,
    foto: null, seme: r.seme, personaggio: r.personaggio, variante: r.variante, contesto: null,
    richiesta: '', strumento: null, turno: null, todo: null, pr: null, sessione: null, risponde: false, fine: null, durata: null
  })
  assert.equal(uno({ ...a, stato: 'al lavoro' }).fa, '星'.repeat(89) + '…')
  assert.equal(uno({ ...a, domanda: '  ' }).fa, '星'.repeat(89) + '…')
  assert.equal(uno({ ...a, domanda: 'x'.repeat(200) }).fa, 'x'.repeat(89) + '…')
})

test('absolute time wins, then elapsed seconds relative to the supplied or snapshot clock', () => {
  const da = (a: Campi) => scena(quadro([a], { quando: 7000 }), { ora: 9000 }).gruppi[0].attori[0].da
  assert.equal(da({ da: 1200, daSecondi: 6 }), 1200)
  assert.equal(da({ da: null, daSecondi: 1.5 }), 7500)
  assert.equal(da({ daSecondi: 0 }), 9000)
  assert.equal(da({ daSecondi: null }), null)
  assert.equal(scena(quadro([{ daSecondi: 2 }], { quando: 7000 })).gruppi[0].attori[0].da, 5000)
  assert.equal(uno({ daSecondi: 2 }).da, null)
})

test('dual status includes active sessions, workers and dispatches but respects pause and stale state', () => {
  const item = { stato: 'needs_you' }
  const lavoro = [
    { sessione: { stato: 'al lavoro' }, item: [item] },
    { worker: [{ agenti: [{ stato: 'al lavoro' }] }], item: [item] },
    { item: [item, { consegne: [{ stato: 'working' }] }] }
  ]
  for (const dati of lavoro) {
    const b = { ...bot, ...dati }
    const a = { ...avatar, stato: 'al lavoro', domanda: 'OK?' }
    const r = uno(a, b)
    assert.deepEqual([r.anche, r.stato, r.fa], [true, 'aspetta', 'OK?'])
    assert.deepEqual(scena(quadro([a], { bot: [b] })).conti, { ...conti, tutti: 1, aspetta: 1 })
    assert.equal(uno(a, { ...b, inPausa: true }).anche, false)
    assert.equal(uno({ ...a, stato: 'errore' }, b).stato, 'aspetta')
    assert.equal(uno({ ...a, statoVecchio: true }, b).anche, false)
    assert.equal(uno({ ...a, esce: true }, b).anche, false)
    assert.equal(uno({ ...a, bot: false }, b).anche, false)
  }
  const b = { ...bot, sessione: { stato: 'al lavoro' } }
  assert.equal(uno({ ...avatar, stato: 'aspetta te' }, b).anche, true)
  assert.equal(uno(avatar, b).anche, false)
  assert.equal(uno(avatar, { ...bot, item: [item] }).anche, false)
})

test('only fresh sub-agents count as simultaneous work', () => {
  const a = { stato: 'aspetta te', subAttivi: 3, sub: [{ cosa: 'one' }] }
  assert.equal(uno(a).anche, true)
  assert.equal(uno(a).sub, 3)
  for (const cambio of [{ vecchio: 0 }, { vecchio: 100 }, { statoVecchio: true }, { subAttivi: -1 }]) {
    const r = uno({ ...a, ...cambio })
    assert.deepEqual([r.stato, r.anche, r.sub], ['aspetta', false, 0])
  }
  assert.equal(uno({ ...a, stato: 'al lavoro' }).anche, false)
})

test('targets prefer a live bot session, otherwise a personal terminal, home or reachable remote bot', () => {
  const a = { ...avatar, terminale: 't', cartella: '/repo', server: 'server' }
  const b = { ...bot, casaPercorso: '/home/demo', chatHome: { id: 'chat' }, server: { via: 'remote' } }
  assert.deepEqual(uno(a, b).apri, { percorso: '/repo', terminale: 't', server: 'server' })
  assert.deepEqual(uno(a, { ...b, sessione: { percorso: '/chat' } }).apri,
    { percorso: '/chat', terminale: null, server: 'remote', bot: 'b1', chat: 'chat' })
  assert.deepEqual(uno(avatar, { ...bot, casaPercorso: '/work' }).apri, { percorso: '/work', terminale: null })
  assert.deepEqual(uno(avatar, { ...bot, chatHome: b.chatHome }).apri, { percorso: null, terminale: null, bot: 'b1', chat: 'chat' })
  assert.deepEqual(uno(avatar, { ...bot, server: b.server }).apri, { percorso: null, terminale: null, bot: 'b1', server: 'remote' })
  assert.deepEqual(uno({ terminale: 't' }).apri, { percorso: null, terminale: 't' })
  assert.deepEqual(uno({ cartella: '/work' }).apri, { percorso: '/work', terminale: null })
  assert.equal(uno(avatar, bot).apri, null)
  assert.equal(uno({ server: 'remote' }).apri, null)
})

test('only a bot can use its uploaded picture or chosen emoji', () => {
  const b = { ...bot, emoji: '🪶', fotoSua: { impronta: 'v2', intera: false } }
  assert.equal(uno(avatar, b).botId, bot.id)
  assert.deepEqual(uno(avatar, b).foto, { tipo: 'sua', bot: bot.id, impronta: 'v2' })
  assert.deepEqual(uno(avatar, { ...b, fotoSua: null }).foto, { tipo: 'emoji', testo: '🪶' })
  assert.equal(uno(avatar, { ...bot, foto: 'N1' }).foto, null)
  assert.equal(uno({ nome: avatar.nome }, b).foto, null)
})

test('only a room containing two teams splits, keeping the original keys, other agents and spare tabs', () => {
  const bot2 = { id: 'b2', nome: 'Onda' }
  const altro = { nome: 'Onda', bot: true }
  const extra = {
    bot: [bot, bot2],
    team: [{ nome: 'Sud', bot: ['b1'] }, { nome: 'Nord', bot: ['b2'] }]
  }
  const q = { ...extra, progetti: [progetto('P', [avatar, altro], ['VELA', 'onda', 'other'])] }
  const r = scena(q)
  assert.deepEqual(r.gruppi.map((s) => [s.nome, s.attori[0].chiave]), [
    ['P · Nord', 'bot:P/Onda'], ['P · Sud', 'bot:P/Vela']
  ])
  assert.deepEqual(r.vuote, [{ nome: 'P', schede: 1 }])
  const conAltri = scena(quadro([avatar, altro, { nome: 'N' }, { bot: true, nome: 'Una' }], extra))
  assert.deepEqual(conAltri.gruppi.find((s) => s.nome === 'Porto')?.attori.map((a) => a.nome), ['N', 'Una'])
  assert.equal(scena(quadro([avatar], extra)).gruppi[0].nome, 'Porto')
  assert.equal(scena({ ...q, team: extra.team.slice(0, 1) }).gruppi.length, 1)
  assert.deepEqual(scena(quadro([avatar, altro], extra)).vuote, [])
})

test('one winner per key across projects, with waiting before error, work, finished and idle', () => {
  const stati = ['aspetta te', 'errore', 'al lavoro', 'finito', 'fermo']
  for (let i = 0; i < stati.length; i++) {
    const agenti = stati.slice(i).reverse().map((stato) => ({ nome: stato, stato, terminale: 'shared' }))
    const r = scena({ progetti: [progetto('A', [{ terminale: 'shared', stato: 'fermo', nome: 'fermo' }]), progetto('B', agenti)] })
    assert.equal(r.conti.tutti, 1)
    assert.equal(r.gruppi.length, 1)
    assert.equal(r.gruppi[0].attori[0].nome, stati[i])
  }
})

test('project groups order active before resting, then by name, irrespective of elapsed time', () => {
  const progetti = ['finito', 'fermo', 'errore', 'aspetta te', 'al lavoro'].map((stato, i) =>
    progetto('ABCDE'[i], [{ nome: 'N', stato, daSecondi: 5 - i }]))
  progetti.push(progetto('Z', [avatar]), progetto('F', [], ['a', 'b']))
  const r = scena({ progetti })
  assert.deepEqual(r.gruppi.map((s) => s.nome), ['C', 'D', 'E', 'A', 'B', 'Z'])
  assert.deepEqual(r.vuote, [{ nome: 'F', schede: 2 }])
  assert.deepEqual(r.conti, { tutti: 6, lavoro: 1, aspetta: 1, errore: 1, finito: 1, riposo: 2 })
  assert.equal(r.gruppi[5].botte, true)
  const prima = r.gruppi.map(g => g.nome)
  const cambiati = progetti.reverse().map(p => ({ ...p, agenti: p.agenti.map(a => ({ ...a, daSecondi: 0 })) }))
  assert.deepEqual(scena({ progetti: cambiati }).gruppi.map(g => g.nome), prima)
})

test('a group has no floors or themes and can contain any number of agents', () => {
  const agenti = [...gruppo(24, 'al lavoro'), ...gruppo(36, 'fermo', 'z')].reverse()
  const r = scena({ progetti: [progetto('A', agenti), progetto('A', [{ terminale: 'other' }])] })
  assert.equal(new Set(r.gruppi.map(g => g.id)).size, 2)
  assert.deepEqual(Object.keys(r.gruppi[0]).sort(), ['attori', 'botte', 'capo', 'id', 'nome'])
  assert.equal(r.gruppi[0].attori.length, 60)
  assert.deepEqual(r.gruppi[0].attori.map(a => a.chiave), agenti.map(a => a.terminale).sort())
})

test('faces balance all 96 combinations and remain assigned across activity changes and absence', () => {
  const chiavi = gruppo(96, 'fermo').map(a => a.terminale)
  const prima = assegna({}, chiavi, { ora: 10 })
  assert.deepEqual(assegna(null, chiavi.slice().reverse(), { ora: 10 }), prima)
  assert.equal(new Set(Object.values(prima).map(f => [f.p, f.v].join('/'))).size, 96)
  const dopo = assegna(prima, ['t02', 't02', 'x'], { ora: 11 })
  assert.deepEqual(dopo.t02, { ...prima.t02, visto: 11 })
  assert.deepEqual(dopo.t03, prima.t03)
  assert.equal(prima.t02.visto, 10)
  assert.notEqual(dopo.x.p, prima.t02.p)
  for (const stato of ['al lavoro', 'finito']) {
    const a = scena(quadro([{ terminale: 't02', stato }]), { volti: dopo }).gruppi[0].attori[0]
    assert.deepEqual([a.personaggio, a.variante], [prima.t02.p, prima.t02.v])
  }
})

test('faces prune invalid, expired and oldest absent entries safely even for special object keys', () => {
  const ora = 7 * 86400000 + 1000
  const vecchi = Object.fromEntries(Array.from({ length: 401 }, (_, i) => ['f' + i, { p: 0, v: 1, visto: ora - 500 + i }]))
  const r = assegna({ ...vecchi, bad: null, v: { p: 1, v: 6, visto: ora }, old: { p: 1, v: 2, visto: 999 } }, ['__proto__', '', null], { ora })
  assert.equal(Object.keys(r).length, 400)
  assert.equal(Object.hasOwn(r, '__proto__'), true)
  for (const k of ['bad', 'v', 'old', 'f0', 'f1']) assert.ok(!Object.hasOwn(r, k))
  assert.equal(r.f2.p, 0)
  assert.deepEqual(assegna(null, null, null), {})
})

test('scene differences report keys, departing actors and status transitions, ignoring moves and detail changes', () => {
  const prima = scena(quadro(gruppo(3, 'fermo')))
  const dopo = scena({ progetti: [progetto('Altro', [
    { terminale: 't00', stato: 'finito' }, { terminale: 't01', dettaglio: 'Changed' }, { terminale: 'x' }
  ])] })
  const usciti = [prima.gruppi[0].attori[2]]
  assert.deepEqual(differenze(prima, dopo), { entrati: ['x'], usciti, cambiati: [{ chiave: 't00', da: 'riposo', a: 'finito' }] })
  assert.deepEqual(differenze(null, prima).entrati, ['t00', 't01', 't02'])
  assert.deepEqual(differenze(prima, null).usciti, prima.gruppi[0].attori)
  assert.deepEqual(differenze(dopo, dopo), { entrati: [], usciti: [], cambiati: [] })
})

test('missing, malformed and old snapshots are safe and the input stays unchanged', () => {
  for (const q of [null, undefined, {}, { progetti: 'none' }, { progetti: [null, 2] }]) {
    assert.deepEqual(scena(q), { gruppi: [], vuote: [], conti, richieste: [] })
  }
  const q = {
    progetti: [{ nome: 'A', agenti: [null, avatar, { stato: '__proto__', nome: 5, da: Infinity, contestoPct: NaN }] }, {}],
    bot: [null, { ...bot, item: [null, { consegne: [null] }], worker: [null, { agenti: [null] }] }],
    team: [null, { bot: 1 }, { bot: null }]
  }
  const copia = structuredClone(q)
  const r = scena(q)
  assert.deepEqual(q, copia)
  assert.deepEqual(r.conti, { ...conti, tutti: 2, riposo: 2 })
  assert.deepEqual(r.vuote, [{ nome: '', schede: 0 }])
  assert.deepEqual(scena(q), r)
  assert.deepEqual(differenze({ gruppi: [null] }, { gruppi: [{ attori: [null] }] }), { entrati: [], usciti: [], cambiati: [] })
})

test('extra matches terminal, chat or unambiguous title/folder, without overwriting known data', () => {
  const e = { sessione: 's', chiavi: ['t', 'N/~/p'], modello: 'new', sforzo: 'high', contesto: 90,
    turno: { da: 100, fine: null, esito: 'corso' }, risponde: true, richiesta: 'Hello', todo: { fatti: 1, totale: 2, ora: 'A' },
    pr: { numero: 5 }, strumento: { nome: 'Read', cosa: 'demo' } }
  const leggi = (a: Campi, agenti = [e]) => scena(quadro([{ stato: 'al lavoro', da: 2, ...a }]), { extra: { agenti }, ora: 105 }).gruppi[0].attori[0]
  for (const a of [{ terminale: 't' }, { terminale: 'orca_session_id:s' }, { chat: 's' }, { nome: 'N', cartella: '~/p' }]) {
    const r = leggi(a)
    assert.deepEqual([r.modello, r.sforzo, r.contesto, r.da, r.fine, r.durata, r.sessione, r.risponde], ['new', 'high', 90, 100, null, 5, 's', true])
    assert.deepEqual([r.richiesta, r.todo, r.pr, r.strumento], ['Hello', e.todo, e.pr, e.strumento])
  }
  const r = leggi({ terminale: 't', modello: 'M', contesto: 0, sforzo: 'low' })
  assert.deepEqual([r.modello, r.contesto, r.sforzo], ['M', 0, 'low'])
  assert.equal(leggi({ terminale: 't', server: 'remote' }).sessione, null)
  assert.equal(leggi({ nome: 'N', cartella: '~/p' }, [e, { ...e, sessione: 'other' }]).risponde, false)
})

test('un identificatore esplicito senza riscontro esclude la chat omonima nella stessa cartella', () => {
  const extra = { agenti: [{ sessione: 'altra', chiavi: ['Vela//p'], risponde: true }] }
  for (const campi of [{ sessione: 's' }, { terminale: 't' }, { terminale: 'orca_session_id:s' }, { chat: 'c' }, {}]) {
    const a = { ...avatar, stato: 'aspetta te', cartella: '/p', ...campi }
    const b = Object.keys(campi).length ? bot : { ...bot, chatHome: { id: 'c' } }
    const s = scena(quadro([a], { bot: [b] }), { extra })
    assert.equal(s.gruppi[0].attori[0].risponde, false)
    assert.deepEqual([s.richieste[0].sessione, s.richieste[0].modo], [null, 'apri'])
  }
})

test('il bot in errore aspetta solo se ha una richiesta aperta', () => {
  const a = { ...avatar, stato: 'errore' }
  const s = scena(quadro([a], { bot: [bot] }))
  assert.deepEqual(s.conti, { ...conti, tutti: 1, errore: 1 })
  assert.deepEqual([s.gruppi[0].attori[0].stato, s.richieste[0].tipo], ['errore', 'errore'])
  assert.equal(uno(a, { ...bot, item: [{ stato: 'needs_you' }] }).stato, 'aspetta')
})

test('unread successful and failed turns, then pending questions determine state and duration', () => {
  const leggi = (esito: string, nonLetto: boolean, stato = 'fermo', domande: Campi[] = []) =>
    scena(quadro([{ terminale: 't', stato }]), { extra: { agenti: [{ sessione: 't', turno: { esito, da: 10, fine: 40 }, nonLetto, domande }] } })
  const a = leggi('riuscito', true).gruppi[0].attori[0]
  assert.deepEqual([a.stato, a.fine, a.durata], ['finito', 40, 30])
  assert.equal(leggi('riuscito', false).conti.riposo, 1)
  assert.equal(leggi('riuscito', true, 'al lavoro').conti.lavoro, 1)
  assert.equal(leggi('fallito', true).conti.errore, 1)
  assert.equal(leggi('fallito', false).conti.errore, 0)
  assert.equal(leggi('fallito', true, 'fermo', [{ tipo: 'piano', id: 'p' }]).conti.aspetta, 1)
})

test('a bot item wins over its queue summary and keeps the actual UID, indices and chat', () => {
  const domanda = { chiede: 'Which?', evento: 'ev', contesto: 'C', domande: [
    { chiede: 'A', opzioni: [], consigliata: null },
    { chiede: 'B', multi: true, consigliata: 0, opzioni: [{ etichetta: 'Yes\nplease', dettaglio: 'D' }] }
  ] }
  const b = { ...bot, item: [{ uid: 'i', numero: 5, domanda, stato: 'needs_you', chat: 'room', ultimaAttivita: 500 }] }
  const q = quadro([avatar], { bot: [b], attese: [{ origine: 'item', chi: bot.nome, chiave: 'item:b1:i:ev' }], coda: { diTutti: true } })
  const { richieste, conti } = scena(q)
  assert.equal(conti.aspetta, 1)
  assert.equal(richieste.length, 1)
  const r = richieste[0]
  assert.equal(r.chiave, 'bot:Porto/Vela')
  assert.deepEqual([r.modo, r.apri.chat, r.quesiti[1].multi, r.quesiti[1].consigliata], ['scelta', 'room', true, 0])
  assert.deepEqual(r.item, { uid: 'b1:i', evento: 'ev', numero: 5, q: [0, 1] })
  assert.equal(testoRisposta(r, 1, 0), 'Item 5: B → Yes please')
  assert.equal(testoRisposta(r, 0, 0), null)
  assert.equal(scena({ ...q, progetti: [] }).richieste[0].chiave, null)
})

test('pending cards suppress a plain wait but preserve distinct questions, older first per priority', () => {
  const agenti = gruppo(3, 'aspetta te')
  const q = quadro([...agenti, { stato: 'errore', terminale: 'err' }], {
    attese: agenti.map(a => ({ chiave: 'agente:' + a.terminale, apri: { terminale: a.terminale }, chi: a.nome, dove: 'Porto' }))
  })
  const domande = ['domanda', 'piano', 'permesso', 'domanda'].map((tipo, i) => ({ tipo, id: 'r' + i, titolo: 'Q', da: 9 - i }))
  const extra = { agenti: [{ sessione: 't00', domande, risponde: true }, { sessione: 't01', risponde: true }] }
  const r = scena(q, { extra }).richieste
  assert.deepEqual(r.map(d => d.tipo), ['permesso', 'piano', 'domanda', 'domanda', 'attesa', 'attesa', 'errore'])
  assert.deepEqual(r.slice(0, 4).map(d => d.da), [7, 8, 6, 9])
  assert.equal(r.filter(d => d.modo === 'messaggio').length, 1)
  assert.equal(r.find(d => d.modo === 'messaggio')?.sessione, 't01')
  assert.equal(new Set(r.map(d => d.id)).size, r.length)
  assert.deepEqual(scena(q, { extra, ora: 999 }).richieste.map(d => d.id), r.map(d => d.id))
})

const id = '00000000-0000-4000-8000-000000000001'
const altro = '00000000-0000-4000-8000-000000000002'
const chat = { orcaSessionId: id, kind: 'chat', worktreeId: 'W', hostId: 'local' }
function worker(cli: (args: string[]) => Promise<any>, opzioni: Campi = {}) {
  const metodi: Record<string, (d?: Campi) => Promise<any>> = {}
  const panels = { handle: (k: string, f: typeof metodi[string]) => { metodi[k] = f } }
  avviaGilda({ panels } as any, { database: false, ...opzioni, cli })
  return { extra: metodi['gilda.extra'], invia: metodi['gilda.invia'] }
}

test('worker is lazy, coalesces rounds and pages through live workers with verified workspace and runtime', async () => {
  let ora = 0, letture = 0
  const { extra } = worker(async args => {
    if (args[0] === 'agent') { letture++; return { agents: [chat, { ...chat, orcaSessionId: altro, hostId: 'remote' }] } }
    if (args[0] === 'worktree') return { worktrees: [{ worktreeId: 'W', path: '/p', linkedPR: { number: 8, title: 'PR', url: 'https://example.org' },
      agents: [{ ...chat, state: 'working', address: 't', taskTitle: 'N', activity: { unread: true },
        toolName: 'Read', toolInput: 'x'.repeat(150), botLatestRequest: { from: 'person', text: 'a\nb'.repeat(150) } }] }] }
    if (args[1] === 'worker-list') return args.includes('cursor2') ? { workers: [
      { dispatchId: 'bad', liveness: 'live', workspace: 'other' }, { dispatchId: 'good', liveness: 'live', workspace: 'W', terminal: 'legacy' }
    ] } : { workers: [], nextCursor: 'cursor2' }
    return { dispatch: { assigneePaneKey: 'structured-agent-session-' + id + ':pane' },
      worker: { startOptions: { runtime: { model: args[3], effort: 'max' } } } }
  }, { adesso: () => ora })
  assert.equal(letture, 0)
  const [r, copia] = await Promise.all([extra(), extra()])
  assert.deepEqual(copia, r)
  assert.equal(r.agenti.length, 1)
  const a = r.agenti[0]
  assert.deepEqual([a.modello, a.sforzo, a.pr.numero, a.nonLetto, a.risponde], ['good', 'max', 8, true, true])
  assert.ok(['t', 'legacy', 'N//p', id].every(k => a.chiavi.includes(k)))
  assert.equal(a.strumento.cosa.length, 120)
  assert.equal(a.richiesta.length, 300)
  assert.ok(!a.richiesta.includes('\n'))
  ora = 2999
  await extra()
  assert.equal(letture, 1)
  ora++
  await extra()
  assert.equal(letture, 2)
})

test('sending requires a known local chat and valid input and only dispatches each ID once, even concurrently', async () => {
  const inviati: string[][] = []
  let ora = 0
  const { extra, invia } = worker(async args => {
    if (args[1] === 'list') return { agents: ora ? [] : [chat, { ...chat, orcaSessionId: altro, kind: 'terminal' }] }
    if (args[1] === 'send') {
      inviati.push(args)
      if (args[3] === 'fail') throw new Error('private text')
    }
    return {}
  }, { adesso: () => ora })
  const msg = { sessione: id, richiesta: 'one', testo: '  a; $(echo x) "quoted"  ' }
  assert.equal((await invia(msg)).stato, 'errore')
  await extra()
  for (const campi of [{ sessione: altro }, { sessione: id + ' --now' }, { sessione: id.replace(/1$/, '3') },
    { richiesta: '' }, { testo: '--now' }, { testo: ' ' }, { testo: 'a\0b' }, { testo: '🚀'.repeat(4001) }]) {
    assert.equal((await invia({ ...msg, ...campi })).stato, 'errore')
  }
  assert.equal(inviati.length, 0)
  const risultati = await Promise.all([invia(msg), invia(msg), invia(msg)])
  assert.ok(risultati.every(r => r.stato === 'inviata'))
  assert.deepEqual(inviati, [['agent', 'send', 'orca_session_id:' + id, msg.testo.trim()]])
  assert.equal((await invia({ ...msg, testo: '🚀'.repeat(4000), richiesta: 'two' })).stato, 'inviata')
  for (let n = 0; n < 2; n++) assert.deepEqual(await invia({ ...msg, testo: 'fail', richiesta: 'three' }), { stato: 'errore', motivo: 'CLI' })
  ora = 3001
  assert.equal((await invia({ ...msg, richiesta: 'four' })).stato, 'errore')
  assert.equal(inviati.length, 4)
})

test('le due viste ricavano lo stesso inizio dai secondi del quadro, anche dopo il turno precedente', () => {
  const q = quadro([{ nome: 'Vela', terminale: 't', stato: 'aspetta te', daSecondi: 4 }], { quando: 12000 })
  const extra = { agenti: [{ sessione: 't', risponde: true, turno: { fine: 5000, esito: 'riuscito' } }] }
  const inizio = (ora: number) => scena(q, { ora, extra }).richieste[0].da
  assert.deepEqual([inizio(12000), inizio(20000)], [8000, 8000])
})

test('due finestre condividono il numero della stessa attesa, anche dopo un errore dichiarato', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const numeri: string[] = [], testi: string[] = []
  const { extra, invia } = worker(async args => {
    if (args[1] === 'list') return { agents: [chat, { ...chat, orcaSessionId: altro }] }
    if (args[1] === 'send') { testi.push(args[3]); return { accepted: testi.length > 1 } }
    return {}
  })
  await extra()
  const richiesta = { id: 'agente:P:Vela', da: 0, modo: 'messaggio', chiave: 'Vela', sessione: id }
  const finestra = (r = richiesta) => Object.assign(Object.create(Gilda.prototype), {
    s: { richieste: [r] }, attori: new Map([[r.chiave, { sessione: r.sessione, risponde: true }]]), T: { motivi: {} },
    api: { plugin: { request: (_: string, x: any) => { numeri.push(x.richiesta); return invia(x) } } }
  })
  const a = finestra(), b = finestra()
  const manda = (v: any, testo: string) => v.rispondi({ richiesta: v.s.richieste[0], testo })
  assert.equal((await manda(a, 'prima')).stato, 'errore')
  const esiti = await Promise.all([manda(a, 'riprova'), manda(b, 'doppia')])
  assert.ok(esiti.every(x => x.stato === 'inviata'))
  await manda(b, 'ancora')
  assert.equal(new Set(numeri).size, 1)
  await manda(finestra({ ...richiesta, da: 1 }), 'dopo')
  await manda(finestra({ ...richiesta, sessione: altro }), 'altrove')
  await manda(finestra({ ...richiesta, id: 'diversa' }), 'altra')
  await a.manda(id, 'libero')
  await a.manda(id, 'libero')
  assert.equal(new Set(numeri).size, 6)
  assert.deepEqual(testi, ['prima', 'riprova', 'dopo', 'altrove', 'altra', 'libero', 'libero'])
})

test('scadono le conferme vecchie o oltre le 256, mai un invio in corso', async () => {
  let ora = 0, n = 0, libera!: () => void
  const fermo = new Promise<void>(si => { libera = si })
  const { extra, invia } = worker(async args => {
    if (args[1] === 'list') return { agents: [chat] }
    if (args[1] === 'send') { n++; if (args[3] === 'lento') await fermo }
    return {}
  }, { adesso: () => ora })
  await extra()
  const manda = (richiesta: string) => invia({ richiesta, sessione: id, testo: richiesta })
  const lento = manda('lento')
  for (let i = 0; i <= 256; i++) await manda(String(i))
  await manda('1')
  assert.equal(n, 258)
  await manda('0')
  assert.equal(n, 259)
  ora = 30 * 60000
  await manda('256')
  assert.equal(n, 260)
  const doppio = manda('lento')
  await manda('256')
  libera()
  await Promise.all([lento, doppio])
  await manda('lento')
  assert.equal(n, 260)
})

// Solo lo stato della vista: niente pagina, appunti o invii reali.
const risposta = (manda: (...args: any[]) => unknown) => Object.assign(Object.create(Risposta.prototype), { manda, disegna() {} })
const attesa = (id: string) => ({ id, tipo: 'attesa', modo: 'messaggio', sessione: 's', da: 1 })
const carico = { testo: 'risposta', scelte: [] }

test('attivare dopo aver cambiato pagina non invia né alla prima né alla seconda richiesta', async () => {
  const invii: string[] = []
  const v = risposta(r => { invii.push(r.id); return { stato: 'inviata' } })
  v.azioni = { attivaInvio: async () => true }
  v.mostra(attesa('prima'))
  const b = v.b, e = { stato: 'spento', carico }
  b.esiti.set(0, e)
  const attiva = v.attiva(0, e)
  v.mostra(attesa('seconda'))
  await attiva
  assert.equal(b.esiti.size, 0)
  assert.deepEqual(invii, [])
  const altro = { stato: 'spento', carico }
  v.b.esiti.set(0, altro)
  await v.attiva(0, altro)
  assert.deepEqual(invii, ['seconda'])
})

test('messaggi e attese separano le bozze per sessione e ricontrollano il destinatario', async () => {
  const v = risposta(() => assert.fail())
  for (const tipo of ['messaggio', 'attesa']) {
    const r = { ...attesa('bozza:' + tipo), tipo }
    v.mostra(r)
    v.b.testi.set(0, 'privato')
    v.mostra({ ...r, sessione: 'altra' })
    assert.equal(v.b.testi.size, 0)
    v.mostra(r)
    assert.equal(v.b.testi.get(0), 'privato')
  }
  const r = { ...attesa('cambio'), chiave: 'bot' }
  const g = Object.assign(Object.create(Gilda.prototype), {
    s: { richieste: [r] }, T: { motivi: { sessione: 'chiusa' } }, manda: () => assert.fail(),
    attori: new Map([['bot', { sessione: 'altra', risponde: true }]])
  })
  assert.equal((await g.invia({ attore: r, testo: 'a' })).motivo, 'chiusa')
  assert.equal((await g.rispondi({ richiesta: r, testo: 'a' })).motivo, 'chiusa')
})

test('riprova una copia come copia e non spedisce mai da una richiesta sparita', async () => {
  const copie: boolean[] = []
  const v = risposta((_, x) => { copie.push(x.copia); return { stato: 'errore' } })
  const r = attesa('copia')
  v.mostra(r)
  await v.spedisci(0, { ...carico, copia: true })
  await v.spedisci(0, v.b.esiti.get(0).carico)
  v.mostra(r, 'en', { sparita: true })
  v.b.testi.set(0, 'testo')
  v.spedisciTesto(0)
  await v.spedisci(0, v.b.esiti.get(0).carico)
  assert.deepEqual(copie, [true, true])
})

test('un esito tardivo non risponde al nuovo quesito e non ne cancella la bozza', async () => {
  const v = risposta(async () => ({ stato: 'inviata' }))
  const r = attesa('nuova')
  for (const cambio of [{ da: 2 }, { titolo: 'altro' }, { quesiti: [{ testo: 'altro' }] }]) {
    v.mostra(r)
    v.b.testi.set(0, carico.testo)
    const prima = v.spedisci(0, carico)
    v.mostra({ ...r, ...cambio })
    await prima
    assert.equal(v.b.esiti.size, 0)
    assert.equal(v.b.testi.get(0), carico.testo)
  }
})

test('le scelte successive si fermano se la domanda sparisce o cambia durante la prima', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const r = { id: 'item', modo: 'scelta', item: { uid: 'a', evento: 'e' },
    quesiti: [{ testo: 'Quali?', multi: true, opzioni: [{ etichetta: 'A' }, { etichetta: 'B' }] }] }
  for (const dopo of [[], [{ ...r, quesiti: [{ ...r.quesiti[0], testo: 'Altre?' }] }]]) {
    const s = { richieste: [r] }, scelte: number[] = []
    const g = Object.assign(Object.create(Gilda.prototype), { s, T: { risposta: { sparita: 'sparita' } },
      api: { plugin: { request: async (_: string, x: { o: number }) => {
        scelte.push(x.o); s.richieste = dopo; return { stato: 'inviata' }
      } } } })
    assert.equal((await g.rispondi({ richiesta: r, scelte: [0, 1] })).motivo, 'sparita')
    assert.deepEqual(scelte, [0])
  }
})

test('restano al massimo 40 bozze assenti per meno di mezz’ora, anche fuori pagina', () => {
  const v = risposta(() => assert.fail())
  const pagina = attesa('vista')
  const b = Object.assign(Object.create(Bacheca.prototype), {
    richieste: [pagina], id: pagina.id, visti: new Set([pagina.id]), disegna() {}
  })
  const altre = Array.from({ length: 41 }, (_, i) => attesa('assente:' + i))
  for (const r of altre) { v.mostra(r); v.b.testi.set(0, r.id) }
  v.mostra(pagina)
  b.mostra([pagina], { ora: 1 })
  b.mostra([pagina], { ora: 30 * 60000 })
  v.mostra(altre[0])
  assert.equal(v.b.testi.size, 0)
  v.mostra(altre[1])
  assert.equal(v.b.testi.get(0), altre[1].id)
  b.mostra([pagina], { ora: 30 * 60000 + 1 })
  v.mostra(altre[40])
  assert.equal(v.b.testi.size, 0)
})

test('un guasto conserva i dati, dopo 25 secondi scadono solo domande e permesso', async t => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 1000 })
  const agente = { sessione: id, modello: 'M', risponde: true, domande: [{ id: 'q' }] }
  const x = { quando: 1000, agenti: [agente] }
  let guasto = false
  const g = Object.assign(Object.create(Gilda.prototype), { disegna() {}, api: { plugin: {
    request: async () => { if (guasto) throw new Error('CLI'); return x }
  } } })
  await g.caricaExtra()
  guasto = true
  t.mock.timers.tick(5000)
  await g.caricaExtra()
  t.mock.timers.tick(20000)
  assert.equal(g.extra, x)
  t.mock.timers.tick(1)
  assert.deepEqual(g.extra.agenti, [{ ...agente, risponde: false, domande: [] }])
  assert.equal(agente.risponde, true)
})

test('un guasto a entrambe le letture non equivale a una lista vuota e non autorizza invii', async t => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 1000 })
  let guasto = false, invii = 0
  const { extra, invia } = worker(async args => {
    if (args[1] === 'send') invii++
    if (guasto) throw new Error('CLI')
    return args[1] === 'list' ? { agents: [chat] } : {}
  })
  const g = Object.assign(Object.create(Gilda.prototype), { disegna() {}, api: { plugin: { request: extra } } })
  await g.caricaExtra()
  const prima = g.extra
  assert.equal(prima.agenti[0].risponde, true)
  guasto = true
  t.mock.timers.tick(5000)
  await g.caricaExtra()
  assert.equal(g.extra, prima)
  assert.equal((await invia({ sessione: id, richiesta: 'test', testo: 'test' })).stato, 'errore')
  assert.equal(invii, 0)
  guasto = false
  await g.caricaExtra()
  t.mock.timers.tick(20001)
  assert.equal(g.extra.agenti[0].risponde, true)
  assert.equal(g.extra.quando, 6000)
})

test('senza attori il libro si chiude', () => {
  let chiuso = false
  const g = Object.assign(Object.create(Gilda.prototype), {
    viva: true, q: quadro([]), volti: {}, intesta() {}, scrivi() {}, gatti() {}, calmo: {},
    radice: { classList: { toggle() {} } }, bacheca: { mostra() {} }, libro: { chiudi() { chiuso = true } }
  })
  g.disegna()
  assert.equal(chiuso, true)
})

test('unavailable CLI and database leave usable partial data and never enable a terminal reply', async () => {
  const { extra } = worker(async args => {
    if (args[0] === 'worktree') return { worktrees: [{ agents: [{ address: 't', toolName: 'old', state: 'done' }] }] }
    throw new Error('offline')
  }, { database: '/nonexistent/demo.db' })
  const [a] = (await extra()).agenti
  assert.deepEqual([a.sessione, a.strumento, a.modello, a.risponde], ['t', null, '', false])
})

test('local history uses the current epoch, human prompts, pending cards and bounded provider tails', async t => {
  const sqlite = await import('node:sqlite').catch(() => null)
  if (!sqlite) return t.skip('optional node:sqlite')
  const casa = await mkdtemp(join(tmpdir(), 'gilda-test-'))
  t.after(() => rm(casa, { recursive: true, force: true }))
  const database = join(casa, 'domain.db')
  const db = new sqlite.DatabaseSync(database)
  try {
    db.exec(`CREATE TABLE agent_session_records(session_id,record_json);
      CREATE TABLE journal_chat_state(session_id,epoch);
      CREATE TABLE journal_items(session_id,epoch,ordinal,kind,hidden,root,message_role,prompt,lifecycle_state,payload_json)`)
    for (const [sessionId, provider] of [[id, 'claude'], [altro, 'codex']]) {
      db.prepare('INSERT INTO agent_session_records VALUES (?,?)').run(sessionId, JSON.stringify({
        options: { model: 'configured' }, providerHandleChain: [{ handle: { provider, sessionId } }]
      }))
      db.prepare('INSERT INTO journal_chat_state VALUES (?,?)').run(sessionId, 1)
    }
    const add = (i: number, body: any, lifecycle = 'pending', epoch = 1, hidden = 0) =>
      db.prepare('INSERT INTO journal_items VALUES (?,?,?,?,?,1,?,?,?,?)').run(id, epoch, i, body.kind, hidden, 'user',
        Number(body.kind === 'message'), lifecycle, JSON.stringify({ itemId: String(i), observedAt: 7, body }))
    add(1, { kind: 'turn', state: 'completed', outcome: 'success', startedAt: 10, completedAt: 20 })
    add(2, { kind: 'message', blocks: [{ text: 'Read\nthis' }] })
    add(3, { kind: 'message', from: 'bot', blocks: [{ text: 'ignored' }] })
    add(4, { kind: 'question', questions: [{ question: 'Which?', multiSelect: true, options: [{ label: 'A', description: 'one' }] }] })
    add(5, { kind: 'approval', title: 'Access' })
    add(6, { kind: 'approval', toolName: 'ExitPlanMode', subject: { text: 'Plan' } })
    add(7, { kind: 'question' }, 'resolved')
    add(8, { kind: 'question' }, 'pending', 0)
    add(9, { kind: 'question' }, 'pending', 1, 1)
  } finally { db.close() }
  const c = join(casa, '.claude', 'projects', 'demo'), x = join(casa, '.codex', 'sessions', '2026', '01', '01')
  await mkdir(c, { recursive: true })
  await mkdir(x, { recursive: true })
  const righe = (...d: unknown[]) => d.map(v => JSON.stringify(v)).join('\n')
  const messaggio = { sessionId: id, type: 'assistant', perTurnEffort: 'high', message: {
    model: 'actual', usage: { input_tokens: 2, cache_read_input_tokens: 3, cache_creation_input_tokens: 7, output_tokens: 10 },
    content: [{ type: 'tool_use', name: 'TodoWrite', input: { todos: [{ status: 'completed' }, { status: 'in_progress', content: 'Run' }] } }]
  } }
  await writeFile(join(c, id + '.jsonl'), righe(messaggio, { type: 'user', text: 'x'.repeat(130000) },
    { ...messaggio, isSidechain: true, message: { model: 'ignore' } }, { ...messaggio, message: { model: '<synthetic>' } }))
  await writeFile(join(x, 'rollout-demo-' + altro + '.jsonl'), righe(
    { type: 'turn_context', payload: { model: 'codex-demo', effort: 'medium' } },
    { type: 'event_msg', payload: { type: 'token_count', info: { last_token_usage: { input_tokens: 42, cached_input_tokens: 12 } } } }))
  const { extra } = worker(async args => args[0] === 'agent' ? { agents: [chat, { ...chat, orcaSessionId: altro }] } : {}, { casa, database })
  const [a, b] = (await extra()).agenti
  assert.deepEqual([a.modello, a.sforzo, a.contesto, a.richiesta], ['actual', 'high', 12, 'Read this'])
  assert.deepEqual(a.todo, { fatti: 1, totale: 2, ora: 'Run' })
  assert.deepEqual(a.turno, { da: 10, fine: 20, esito: 'riuscito' })
  assert.deepEqual(a.domande.map((d: any) => d.tipo), ['piano', 'permesso', 'domanda'])
  assert.deepEqual(a.domande[2].quesiti, [{ testo: 'Which?', multi: true, opzioni: [{ etichetta: 'A', dettaglio: 'one' }] }])
  assert.deepEqual([b.modello, b.sforzo, b.contesto], ['codex-demo', 'medium', 42])
})

test('only real messages between agents are reported, without their text, and a sub-agent is done when it left an answer', async t => {
  const sqlite = await import('node:sqlite').catch(() => null)
  if (!sqlite) return t.skip('optional node:sqlite')
  const casa = await mkdtemp(join(tmpdir(), 'gilda-test-'))
  t.after(() => rm(casa, { recursive: true, force: true }))
  const database = join(casa, 'domain.db'), db = new sqlite.DatabaseSync(database)
  t.after(() => db.close())
  db.exec(`CREATE TABLE agent_session_records(session_id,record_json); CREATE TABLE journal_chat_state(session_id,epoch);
    CREATE TABLE journal_items(session_id,epoch,ordinal,kind,hidden,root,message_role,prompt,lifecycle_state,payload_json)`)
  for (const s of [id, altro]) db.prepare('INSERT INTO journal_chat_state VALUES (?,1)').run(s)
  let ora = 500000, n = 0
  const add = (s: string, body: any, x: any = {}) => db.prepare('INSERT INTO journal_items VALUES (?,1,?,?,0,1,?,0,NULL,?)').run(s, ++n, body.kind, body.role || null, JSON.stringify({ itemId: 'i' + n, observedAt: ora - 1000, body, ...x }))
  const da = (s: string) => ({ kind: 'message', role: 'user', from: { kind: 'agent', senders: [{ party: { orcaSessionId: s } }] }, blocks: [{ text: 'SECRET' }] })
  const invio = (to: string, pin = '') => ({ kind: 'tool-call', name: 'SendMessage', state: 'completed', input: { to, message: 'SECRET' }, output: { head: pin && `{"pin":{"id":"${pin}"}}` } })
  add(altro, da(id)); add(altro, da(id), { observedAt: ora - 130000 }); add(altro, da(altro))
  add(altro, { kind: 'message', role: 'user', blocks: [{ text: 'from a person' }] })
  add(id, invio('nick', 'p1')); add(id, invio('main'), { agentId: 'p2' }); add(id, invio('someone else')); add(id, { ...invio('nick', 'p1'), state: 'running' })
  const figlio = (k: number) => ({ id: 'c' + k, providerId: 'p' + k, kind: 'agent', state: 'working', description: 'D' + k, firstObservedAt: 1 })
  let children = [figlio(1), figlio(2)]
  const { extra } = worker(async args => args[0] === 'worktree' ? { worktrees: [{ agents: [{ ...chat, children }, { ...chat, orcaSessionId: altro }] }] } : {}, { casa, database, adesso: () => ora })
  const r = await extra()
  assert.deepEqual(r.posta.map((m: any) => m.da + '>' + m.a).sort(), [`${id}/c2>${id}`, `${id}>${altro}`, `${id}>${id}/c1`].sort())
  assert.ok(!JSON.stringify(r).includes('SECRET'))
  // c1 leaves an answer, c2 is stopped halfway: both vanish from Orca's list, only c1 has something to hand over.
  add(id, { kind: 'message', role: 'assistant' }, { agentId: 'p1' }); add(id, { kind: 'tool-call', name: 'Read', state: 'running' }, { agentId: 'p2' })
  children = []; ora += 5000
  const stati = async () => (await extra()).agenti.find((a: any) => a.sessione === id).aiutanti.map((x: any) => x.id + x.stato)
  assert.deepEqual(await stati(), ['c1finito'])
  assert.equal((await extra()).posta.length, 3, 'messages survive the end of who wrote them')
  ora += 61000
  assert.deepEqual(await stati(), [])
})

test('pane references resolve across worktrees, including terminal panes and structured session leaves', async () => {
  const panes = [
    { address: 'child', parentPaneKey: 'terminal-pane' },
    { address: 'terminal', paneKey: 'terminal-pane', parentPaneKey: 'structured-agent-session-' + id + ':another' },
    { address: 'orphan', parentPaneKey: 'missing' }
  ]
  const { extra } = worker(async args => {
    if (args[0] === 'agent') return { agents: [chat, { orcaSessionId: altro, paneKey: 'terminal-pane', kind: 'terminal' }] }
    if (args[0] === 'worktree') return { worktrees: [{ agents: panes }, { agents: [{ ...chat, paneKey: 'structured-agent-session-' + id + ':first' }] }] }
    return {}
  })
  const { agenti } = await extra()
  assert.deepEqual(agenti.map((a: any) => [a.sessione, a.capo]), [['child', altro], [altro, id], ['orphan', null], [id, null]])
  assert.ok(agenti[1].chiavi.includes('terminal'))
  assert.equal(agenti[1].risponde, false)
})

test('worker keeps running commands and agents, then agents finished strictly less than a minute ago', async () => {
  const ora = 90000
  const recent = { kind: 'agent', state: 'done', firstObservedAt: 2, observedAt: ora - 59999 }
  const children = [
    { ...recent, id: 'fresh' }, { ...recent, id: 'expired', observedAt: ora - 60000 },
    { ...recent, id: 'command', kind: 'command' }, { ...recent, id: 'future', observedAt: ora + 1 },
    { kind: 'agent', id: 'a', state: 'working', firstObservedAt: 1, name: 'Name', description: '星'.repeat(130), model: 'model' },
    { kind: 'command', id: 'c', state: 'running', operation: { toolName: 'Read' } },
    null, { state: 'working', kind: 'other', id: 'x' }
  ]
  const tanti = Array.from({ length: 26 }, (_, i) => ({ ...children[4], id: String(i) }))
  const { extra } = worker(async args => args[0] === 'worktree' ? { worktrees: [{ agents: [
    { address: 'w', children }, { address: 'full', children: [...children, ...tanti] }
  ] }] } : {}, { adesso: () => ora })
  const [a, b] = (await extra()).agenti
  assert.deepEqual(a.aiutanti, [
    { id: 'a', tipo: 'agente', stato: 'lavoro', nome: '星'.repeat(120), modello: 'model', da: 1 },
    { id: 'c', tipo: 'comando', stato: 'lavoro', nome: 'Read', modello: '', da: null },
    { id: 'fresh', tipo: 'agente', stato: 'finito', nome: '', modello: '', da: 2 }
  ])
  assert.equal(b.aiutanti.length, 24)
  assert.ok(b.aiutanti.every((x: any) => x.stato === 'lavoro'))
})

const presenti = (s: ReturnType<typeof scena>) => s.gruppi.flatMap(g => g.capo ? [g.capo, ...g.attori] : g.attori)
const terminale = (t: string, stato = 'al lavoro') => ({ nome: t, terminale: t, stato })

test('a cross-project tree has one leader, all descendants, a majority name and direct counts', () => {
  const q = { bot: [{ ...bot, chatHome: { id: 'home' } }], progetti: [
    progetto('Bots', [avatar]), progetto('A', [terminale('a'), terminale('free')]),
    progetto('B', [terminale('b'), terminale('c')]), progetto('C', [terminale('d', 'fermo')])
  ] }
  const extra = { agenti: [{ sessione: 'home' }, { sessione: 'a', capo: 'home' }, { sessione: 'b', capo: 'a' }, { sessione: 'c', capo: 'a' }] }
  const r = scena(q, { extra })
  const [g, free, idle] = r.gruppi
  assert.deepEqual([g.id, g.nome, g.botte, g.capo.sotto, g.capo.capo], ['capo:bot:Bots/Vela', 'B', true, 1, null])
  assert.deepEqual(g.attori.map(a => [a.chiave, a.capo, a.sotto]), [['a', g.capo.chiave, 2], ['b', 'a', 0], ['c', 'a', 0]])
  assert.deepEqual([free.nome, free.capo, idle.nome, idle.capo], ['A', null, 'C', null])
  assert.equal(new Set(presenti(r).map(a => a.chiave)).size, 6)
  assert.equal(presenti(r).length, r.conti.tutti)
  assert.deepEqual(r.vuote, [])
  assert.deepEqual(differenze(scena(q), r), { entrati: [], usciti: [], cambiati: [] })
  assert.ok(differenze(r, null).usciti.includes(g.capo))
})

test('cycles, self references and missing parents are detached while valid branches remain', () => {
  const agenti = ['a', 'b', 'c', 'd', 'e', 'f'].map(t => terminale(t))
  const extra = { agenti: ['b', 'c', 'a', 'd', 'missing', 'b'].map((capo, i) => ({ sessione: agenti[i].terminale, capo })) }
  const r = scena(quadro(agenti), { extra })
  assert.deepEqual(Object.fromEntries(presenti(r).map(a => [a.chiave, a.capo])), { a: null, b: null, c: null, d: null, e: null, f: 'b' })
  assert.equal(r.gruppi[0].capo.chiave, 'b')
  const inverso = scena(quadro(agenti.slice().reverse()), { extra: { agenti: extra.agenti.slice().reverse() } })
  assert.deepEqual(r, inverso)
})

test('legacy bot children use terminal keys only and do not override an authoritative snapshot', () => {
  const q = quadro([avatar, terminale('x'), terminale('y')], { bot: [{ ...bot, figli: [{ chiave: 't:x' }, { chiave: 'other:y' }] }] })
  const g = scena(q).gruppi
  assert.equal(g[0].capo.chiave, 'bot:Porto/Vela')
  assert.deepEqual(g[0].attori.map(a => a.chiave), ['x'])
  assert.equal(g[1].attori[0].chiave, 'y')
  assert.equal(scena(q, { extra: { agenti: [{ sessione: 'x', capo: null }] } }).gruppi[0].capo, null)
})

test('a sub-agent creates a team even without workers, a command alone only keeps watch', () => {
  const q = quadro(['a', 'b', 'c', 'd'].map(t => terminale(t)))
  const turno = { da: 10, fine: 30, esito: 'riuscito' }
  const extra = { agenti: [
    { sessione: 'a', turno, aiutanti: [{ tipo: 'agente', stato: 'lavoro' }] },
    { sessione: 'b', turno, aiutanti: [{ tipo: 'comando', stato: 'lavoro' }] },
    { sessione: 'c', turno, aiutanti: [{ tipo: 'agente', stato: 'finito' }] },
    { sessione: 'd', turno: { esito: 'corso' }, aiutanti: [{ tipo: 'comando', stato: 'lavoro' }] }
  ] }
  const r = scena(q, { extra })
  assert.deepEqual(r.gruppi.map(g => [g.id, g.attori.length]), [['capo:a', 0], ['capo:c', 0], ['Porto:0', 2]])
  assert.deepEqual(presenti(r).map(a => a.attivita), ['veglia', 'lavora', 'veglia', 'lavora'])
  assert.equal(r.gruppi[0].capo.aiutanti.length, 1)
  const cambiata = scena(quadro([terminale('c', 'errore'), terminale('d', 'aspetta te'), terminale('a'), terminale('b')]), { extra })
  assert.deepEqual(cambiata.gruppi.map(g => g.id), r.gruppi.map(g => g.id))
})

test('only one preferred cat, no reserved kitten, and manual assignments survive refresh', () => {
  assert.equal(PERSONAGGI, 18)
  const host = 'bot:P/Vela', assistant = 'bot:P/小助理'
  const keys = [host, assistant, ...gruppo(160, 'fermo').map(a => a.terminale)]
  const ora = 900000000
  const prima = assegna({ t00: { p: 15, v: 3, visto: ora }, t01: { p: 17, v: 4, visto: 1, mio: true } }, keys, { ora })
  assert.equal(prima[assistant].p, 16)
  assert.ok(Object.values(prima).every(x => x.p !== 15))
  assert.deepEqual(prima.t01, { p: 17, v: 4, visto: ora, mio: true })
  const q = { coda: { bot: 'Vela' }, progetti: [progetto('P', [avatar, { nome: '小助理', bot: true }])] }
  const seconda = assegna(prima, keys, { ora, q })
  assert.equal(seconda[host].p, 16)
  assert.equal(Object.values(seconda).filter(x => x.p === 16).length, 1)
  const scelto = { ...seconda, [host]: { p: 2, v: 4, mio: true, visto: ora } }
  const terza = assegna(scelto, keys, { ora, q })
  assert.deepEqual(terza[host], scelto[host])
  assert.equal(terza[assistant].p, 16)
  assert.equal(presenti(scena(q, { volti: terza })).find(a => a.chiave === host).personaggio, 2)
  assert.equal(presenti(scena(q)).find(a => a.chiave === host).personaggio, 16)
  assert.ok(presenti(scena(quadro(gruppo(100, 'fermo')))).every(a => ![15, 16].includes(a.personaggio)))
})

test('request snippets choose the first question and the most urgent card even for leaders', () => {
  const q = quadro([terminale('x'), { ...terminale('y'), domanda: 'Plain\nquestion' }])
  const extra = { agenti: [{ sessione: 'x', domande: [
    { tipo: 'domanda', id: 'd', titolo: 'Other' },
    { tipo: 'permesso', id: 'p', titolo: 'Fallback', quesiti: [{ testo: '**Question**\n' + '星'.repeat(70) }] }
  ] }, { sessione: 'y', capo: 'x' }] }
  const r = scena(q, { extra })
  assert.equal(r.richieste[0].breve, 'Question ' + '星'.repeat(50) + '…')
  assert.equal(r.richieste[1].breve, 'Other')
  assert.equal(r.gruppi[0].capo.domandaBreve, r.richieste[0].breve)
  assert.equal(r.gruppi[0].attori[0].domandaBreve, 'Plain question')
  assert.equal(uno({}).domandaBreve, '')
})

test('prefetch never accepts stale worker pages when a new dispatch changes the cursor chain', async () => {
  let ora = 0
  const pagine: string[] = []
  const { extra } = worker(async args => {
    if (args[0] === 'agent') return { agents: [chat] }
    if (args[1] === 'worker-list') {
      const cursor = args[3]
      pagine.push(cursor || 'first')
      if (!cursor) return { nextCursor: ora ? 'new' : 'old' }
      return { workers: [{ dispatchId: cursor, workspace: 'W', liveness: 'live' }] }
    }
    if (args[1] === 'worker-show') return {
      dispatch: { assigneePaneKey: 'structured-agent-session-' + id + ':leaf' },
      worker: { startOptions: { runtime: { model: args[3], effort: 'high' } } }
    }
    return {}
  }, { adesso: () => ora })
  assert.equal((await extra()).agenti[0].modello, 'old')
  ora = 3001
  assert.equal((await extra()).agenti[0].modello, 'new')
  assert.deepEqual(pagine, ['first', 'old', 'first', 'old', 'new'])
})

test('the scene keeps everyone busy and every bot, and only the three latest of those at rest', async () => {
  const { recenti } = await import('../panel/gilda/dati.js')
  const a = (chiave: string, stato: string, da: number, x = {}) => ({ chiave, stato, da, fine: null, bot: false, attivita: 'lavora', aiutanti: [], ...x })
  const s = {
    conti: { tutti: 11, lavoro: 2, aspetta: 1, errore: 0, finito: 1, riposo: 7 },
    gruppi: [
      { id: 'capo:c', capo: a('c', 'riposo', 1), attori: [a('w1', 'lavoro', 1), a('w2', 'finito', 1), a('r1', 'riposo', 50)] },
      { id: 'p', capo: null, attori: [a('r2', 'riposo', 40), a('r3', 'riposo', 30), a('r4', 'riposo', 20), a('w3', 'aspetta', 1), a('w4', 'lavoro', 1)] },
      { id: 'bot', capo: null, attori: [a('b1', 'riposo', 0, { bot: true })] },
      { id: 'old', capo: null, attori: [a('r5', 'riposo', 10)] }
    ]
  }
  const r = recenti(s)
  const chi = r.gruppi.flatMap((g: any) => [g.capo, ...g.attori]).filter(Boolean).map((x: any) => x.chiave)
  assert.deepEqual(chi, ['c', 'w1', 'w2', 'r1', 'r2', 'r3', 'w3', 'w4', 'b1'])
  assert.equal(r.nascosti, 2)
  assert.equal(r.conti.riposo, 5)
  assert.deepEqual(recenti({}).gruppi, [])
})

/* La disposizione: funzioni pure, provate su sale inventate di ogni forma e larghezza. */
const persona = (chiave: string, stato = 'lavoro', gattini = 0) => {
  let seme = 7
  for (const c of chiave) seme = Math.imul(seme ^ c.charCodeAt(0), 16777619) >>> 0
  return { chiave, stato, seme, mestiere: 'codice', piccoli: Array.from({ length: gattini }, (_, i) => ({ chiave: `sub:${chiave}:${i}`, padre: chiave, piccolo: true, stato: 'lavoro', seme: seme + i * 97 })) }
}
const sale = () => ({
  vuota: [],
  sola: [{ id: 's', nome: 'S', capo: null, attori: [persona('s0')] }],
  squadra: [{ id: 'a', nome: 'A', capo: persona('a', 'lavoro', 3), attori: Array.from({ length: 8 }, (_, i) => persona('a' + i, i % 4 ? 'lavoro' : 'aspetta', i === 5 ? 7 : 0)) },
    { id: 'r', nome: 'R', capo: null, attori: Array.from({ length: 9 }, (_, i) => persona('r' + i, 'riposo')) }],
  folla: Array.from({ length: 14 }, (_, g) => ({ id: 'g' + g, nome: 'G' + g, capo: g % 3 ? persona(`c${g}`, 'lavoro', g % 5) : null, attori: Array.from({ length: (g * 5) % 27 }, (_, i) => persona(`${g}.${i}`, ['lavoro', 'aspetta', 'errore', 'finito'][(g + i) % 4], i % 6 ? 0 : 2)) }))
})

test('the hall places everybody once, inside the walls, without sharing a seat, at any width and scene', () => {
  for (const prima of NOMI_SCENE) for (const [nome, gruppi] of Object.entries(sale())) for (const W of [260, 330, 476, 619, 620, 900, 1290, 1920]) for (const basso of [false, true]) {
    const p = disponi({ gruppi, W, alt: 760, prima, basso }), dove = `${prima} ${nome} ${W} ${basso}`
    const attesi = gruppi.flatMap(g => [g.capo, ...g.attori]).flatMap(a => a ? [a.chiave, ...a.piccoli.map(k => k.chiave)] : [])
    assert.deepEqual([...p.posti.keys()].sort(), attesi.sort(), dove)
    assert.ok(p.H >= 760 && Number.isFinite(p.H), dove)
    const v = [...p.posti.values()]
    for (const a of v) assert.ok(a.x > 14 && a.x < W - 14 && a.y > 60 && a.y + a.targa < p.H - 14 && a.lw > 20, `${dove} ${a.a.chiave} ${a.x} ${a.y}`)
    for (let i = 0; i < v.length; i++) for (let j = i + 1; j < v.length; j++) assert.ok(Math.abs(v[i].x - v[j].x) > 36 * p.s || Math.abs(v[i].y - v[j].y) > 30 * p.s, `${dove} ${v[i].a.chiave} ${v[j].a.chiave}`)
    // Un solo posto, senza buchi: ogni pezzo comincia prima che finisca quello sopra, e l'ultimo arriva in fondo.
    p.strati.forEach((z, i) => { if (i) assert.ok(z.y < p.strati[i - 1].y + p.strati[i - 1].h, dove) })
    assert.ok(p.strati.at(-1)!.y + p.strati.at(-1)!.h >= p.H - 1, dove)
  }
})

test('a nameplate takes the width of its name when there is room, and never touches its neighbour', () => {
  const lunghi = (a: any, s: number) => (a.seme % 3 ? 190 : 60) * s
  for (const [nome, gruppi] of Object.entries(sale())) for (const W of [260, 476, 900, 1290]) {
    const p = disponi({ gruppi, W, alt: 760, misura: lunghi }), v: any[] = [...p.posti.values()], alta = (a: any) => (a.tipo === 'terra' ? 15 : 33) * p.s
    for (const a of v) assert.ok(a.lw >= 20 && a.lw <= a.intera && a.x - a.lw / 2 >= 0 && a.x + a.lw / 2 <= W, `${nome} ${W} ${a.a.chiave}`)
    for (let i = 0; i < v.length; i++) for (let j = i + 1; j < v.length; j++) {
      const a = v[i], b = v[j], ya = a.y + a.targa, yb = b.y + b.targa, dx = Math.abs(a.x - b.x)
      if (ya < yb + alta(b) && yb < ya + alta(a) && dx > 46 * p.s) assert.ok((a.lw + b.lw) / 2 <= dx + 1, `${nome} ${W} ${a.a.chiave} ${b.a.chiave}`)
    }
  }
  // Uno solo nella sala: il nome si legge tutto, ben oltre la misura solita.
  const solo: any = disponi({ gruppi: sale().sola, W: 900, alt: 760, misura: () => 190 }).posti.get('s0')
  assert.equal(solo.lw, 190)
})

test('the hall mirrors dispatch: the leader in the middle, one thread per member, kittens in the circle of whoever called them', () => {
  const gruppi = sale().squadra
  for (const W of [476, 1290]) {
    const p = disponi({ gruppi, W, alt: 800 }), capo = p.posti.get('a')!
    assert.deepEqual(p.fili.map(f => f.da + '>' + f.a).sort(), gruppi[0].attori.map(a => 'a>' + a.chiave).sort())
    const xs = gruppi[0].attori.map(a => p.posti.get(a.chiave)!.x)
    assert.ok(capo.x > Math.min(...xs) && capo.x < Math.max(...xs))
    assert.deepEqual(p.cerchi.map(c => c.di).sort(), ['a', 'a5'])
    for (const c of p.cerchi) for (const [k, q] of p.posti) if (k.startsWith(`sub:${c.di}:`)) {
      assert.ok(Math.abs(q.x - c.x) <= c.w / 2 && q.y > p.posti.get(c.di)!.y && q.y <= c.y + c.h / 2 + 4, k)
    }
  }
})

/** Il mobile (non il proprio) in cui sta coi piedi, se ce n'è uno: con un filo di tolleranza sui bordi. */
const dentroUnMobile = (p: any, chi: string, x: number, y: number) => p.arredi.find((o: any) => {
  const [m, su, giu] = ingombro(o, p.s), f = 3 * p.s
  return o.di !== chi && Math.abs(x - o.x) < m - f && y > o.y - su + f && y < o.y + giu - f
})

test('nobody walks through a desk, a table, a chair or a wall, whoever they go to see', () => {
  let strade = 0
  for (const prima of NOMI_SCENE) for (const [nome, gruppi] of Object.entries(sale())) for (const W of [330, 476, 900, 1500]) {
    const p: any = disponi({ gruppi, W, alt: 760, prima }), v: any[] = [...p.posti.values()]
    for (const q of v) q.libero = (y: number) => libero(p.t, y)
    const attori = v.filter((_, i) => i % Math.ceil(v.length / 9) === 0).map(q => new Attore(q.a, q, p.s, null))
    const mete = (a: any) => [...attori.filter(b => b !== a).slice(0, 5).map(b => b.accanto(a.x)), ...p.luoghi.map((l: any) => [l.x, l.y]), p.porta]
    for (const a of attori) for (const meta of mete(a)) {
      let da = [a.posto.x, a.posto.y]
      const giro = [...a.strada(meta)]
      a.x = meta[0]; a.y = meta[1]; a.fuori = true
      giro.push(...a.ritorno())
      a.x = a.posto.x; a.y = a.posto.y; a.fuori = false
      strade++
      for (const [x, y] of giro) {
        const n = Math.ceil(Math.hypot(x - da[0], y - da[1]) / 4) || 1
        for (let i = 0; i <= n; i++) {
          const px = da[0] + ((x - da[0]) * i) / n, py = da[1] + ((y - da[1]) * i) / n, o = dentroUnMobile(p, a.d.chiave, px, py)
          assert.ok(!o, `${prima} ${nome} ${W}: ${a.d.chiave} verso ${meta.map(Math.round)} attraversa ${o?.foglio} ${o?.di} in ${Math.round(px)},${Math.round(py)}`)
        }
        da = [x, y]
      }
      assert.deepEqual(giro.at(-1), [a.posto.x, a.posto.y])
    }
  }
  assert.ok(strade > 800, String(strade))
})

test('a title that is a cut link becomes the whole name, without the dots the cut left behind', () => {
  const s: any = scena({ schede: [], progetti: [{ nome: 'P', agenti: [{ nome: 'https://github.com/a/orca-regia-plugin…', stato: 'al lavoro' }, { nome: 'https://example.org/…', stato: 'al lavoro' }] }] }, {}, {})
  const nomi = s.gruppi.flatMap((g: any) => g.attori).map((a: any) => a.breve)
  assert.ok(nomi.includes('orca-regia-plugin'), nomi.join())
  assert.ok(nomi.every(Boolean))
})

test('nobody gets up without a reason: only a real message or result sends a cat to another, once, and back', () => {
  const gruppi = sale().squadra, p: any = disponi({ gruppi, W: 1290, alt: 800 }), vita: any = new Vita(), attori = new Map<string, any>()
  p.scena.libero = (y: number) => libero(p.t, y)
  for (const [k, q] of p.posti as Map<string, any>) { q.libero = p.scena.libero; attori.set(k, new Attore(q.a, q, p.s, null)) }
  let t = 0
  const passa = (secondi: number, ognuno: (a: any, k: string) => void) => { for (let i = 0; i < secondi * 30; i++) { t += 1 / 30; vita.passa(1 / 30, t, { attori, p }); for (const [k, a] of attori) { a.passa(1 / 30, t); ognuno(a, k) } } }
  passa(1200, (a, k) => assert.ok(!a.fuori && !a.fila.length, k + ' se ne va in giro da solo'))
  const giro = (da: string, a: string) => {
    let vicino = Infinity
    const mossi = new Set<string>(), x = attori.get(da), y = attori.get(a)
    vita.recapita(x, y)
    passa(60, (c, k) => { if (c.fuori) mossi.add(k); if (c === x) vicino = Math.min(vicino, Math.hypot(x.x - y.x, x.y - y.y)) })
    assert.deepEqual([...mossi], [da]); assert.ok(vicino < 80 * p.s, `${da} ${a} ${vicino}`); assert.ok(!x.fuori)
  }
  giro('a1', 'a'); giro('a', 'a2'); giro('sub:a:0', 'a'); giro('a', 'sub:a:1'); giro('a1', 'a2')
  // Chi aspetta te resta al suo posto: il messaggio vola. E un gattino che ha finito porta il risultato una volta sola.
  vita.recapita(attori.get('a0'), attori.get('a'))
  passa(5, (c, k) => assert.ok(!c.fuori, k))
  const k = attori.get('sub:a:2')
  let uscite = 0, era = false
  k.cambia({ ...k.d, stato: 'finito' }); vita.finito(k, attori.get('a'))
  passa(120, () => { if (k.fuori && !era) uscite++; era = k.fuori })
  assert.equal(uscite, 1)
})

test('hours of life in the hall: nobody gets lost or stuck, whoever waits for you is at the desk, effects stay bounded', () => {
  let n = 99
  const vero = Math.random
  Math.random = () => { n = (Math.imul(n, 1664525) + 1013904223) >>> 0; return n / 4294967296 }
  try {
    for (const [prima, W] of [['taverna', 1290], ['piazza', 476], ['biblio', 900]] as const) {
      const gruppi: any[] = sale().squadra, attori = new Map<string, any>(), vita = new Vita(), visti = new Set<number>(), fuori = new Map<string, number>()
      let p: any
      const disponiTutti = () => {
        p = disponi({ gruppi, W, alt: 760, prima, basso: vero() < 0 })
        p.scena.libero = (y: number) => libero(p.t, y)
        for (const [k, q] of p.posti as Map<string, any>) {
          q.libero = p.scena.libero
          const a = attori.get(k)
          if (!a) { const x = new Attore(q.a, q, p.s, p.H && attori.size ? (q.a.piccolo ? 'magia' : p.porta) : null); attori.set(k, x); } else { const ora = a.cambia({ ...q.a }); a.esce = false; a.sposta(q, p.s, false); if (ora === 'finito') vita.finito(a, attori.get(q.a.padre || 'a')) }
        }
        for (const [k, a] of attori) if (!p.posti.has(k) && !a.esce) a.esci(p.porta)
      }
      let dentro = 0, cammino = 0
      disponiTutti()
      for (let i = 0; i < 30 * 60 * 20; i++) {
        const dt = 1 / 30, t = i * dt
        if (i % 900 === 899) {
          const m = gruppi[0].attori, a = m[(i / 900 | 0) % m.length]
          m[m.indexOf(a)] = { ...a, stato: ['lavoro', 'aspetta', 'errore', 'finito'][(i / 900 | 0) % 4], piccoli: i % 1800 === 899 ? [] : persona(a.chiave, 'lavoro', 3).piccoli }
          if (i % 5400 === 5399) m.length > 5 ? m.pop() : m.push(persona('n' + i))
          disponiTutti()
          vita.colomba([...attori.values()][0])
          for (let k = 0; k < 6; k++) { const v = [...attori.values()]; vita.recapita(v[(i * 7 + k * 5) % v.length], v[(i + k * 3) % v.length] === v[(i * 7 + k * 5) % v.length] ? attori.get('a') : v[(i + k * 3) % v.length]) }
        }
        if (i % 2000 === 1000) vita.saluta([...attori.values()][i % attori.size])
        vita.passa(dt, t, { attori, p })
        for (const [k, a] of attori) {
          a.passa(dt, t); visti.add(a.posa)
          if (a.esce && a.alfa <= 0) { attori.delete(k); fuori.delete(k); continue }
          // Mentre il tavolo scivola verso il posto nuovo può venire da fuori: la sala si è appena accorciata.
          assert.ok(Number.isFinite(a.x + a.y + a.salto))
          if (!a.scivola && !a.fuori) assert.ok(a.x > -60 && a.x < W + 60 && a.y > -60 && a.y < p.H + 60, `${k} ${a.x} ${a.y}`)
          assert.ok(Number.isInteger(a.posa) && a.posa >= 0 && a.posa < (a.d.piccolo ? 16 : 32), `${k} ${a.posa}`)
          const f = a.fuori ? (fuori.get(k) || 0) + dt : 0
          fuori.set(k, f)
          assert.ok(f < 75, `${k} in giro da troppo`)
          if (a.fuori && !a.scivola && !a.esce && a.fila.length && dentroUnMobile(p, k, a.x, a.y)) dentro += dt; if (a.fuori) cammino += dt
          if (a.d.stato === 'aspetta') assert.ok(f < 30, `${k} aspetta ma non torna`)
        }
        assert.ok(vita.voli.length < 24 && vita.schizzi.length < 330)
      }
      // Solo quando la sala si riordina un tavolo può arrivare addosso a chi passa.
      assert.ok(dentro < cammino * 0.004, `${prima}: ${dentro.toFixed(1)}s dentro un mobile su ${cammino.toFixed(0)}`)
      assert.ok(visti.size > 26, `solo ${visti.size} pose`)
    }
  } finally { Math.random = vero }
})
