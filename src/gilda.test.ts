// Invented snapshots only. Worker tests inject an executor and never contact a running agent.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { avviaGilda } from './gilda'
import { FORSE } from './fonti'
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { PERSONAGGI, SCEGLIBILI, RESTA, assegna, continuita, testoRisposta, MESTIERI, chiaveAttore, differenze, mestiereDi, partenze, pulito, recenti, scena, stessiPosti, aperti } from '../panel/gilda/dati.js'
import { Bacheca, Risposta } from '../panel/gilda/bacheca.js'
import { Gilda } from '../panel/gilda/gilda.js'
import { Libro } from '../panel/gilda/libro.js'
import { GATTI, Teatro, tingi } from '../panel/gilda/teatro.js'
import { disponi, libero, NOMI_SCENE, altaTarga, CORPO } from '../panel/gilda/palco.js'
import { titolo } from '../panel/gilda/righe.js'
import { Attore } from '../panel/gilda/attori.js'
import { ingombro } from '../panel/gilda/strade.js'
import { Vita } from '../panel/gilda/vita.js'
import { TESTI, testo } from '../panel/gilda/testi.js'
import { BOTS, HOME, demoCli } from '../demo/demo.mjs'
import { componi, normaCli } from './norma'
import { NEUTRE } from './opzioni'
import type { Bot, Quadro } from './protocol'
import type { Dipendenze } from './fonti'
import { avvia, deactivate } from './worker'
import { mockHost, mountWorker } from 'orca/testing'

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
    chiave: 'Porto/Research/', nome: 'Research', breve: 'Research', titolo: 'Research', bot: false, botId: null,
    stato: 'aspetta', anche: true, mestiere: 'ricerca', fa: 'Go?', testo: '星'.repeat(599) + '…',
    capo: null, casa: false, chat: '', dove: 'Porto', aiutanti: [], altri: { agenti: 0, comandi: 0 }, sotto: 0, attivita: 'lavora', partito: false, cessato: 0, domandaBreve: 'Go?',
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
    assert.deepEqual(scena(q), { gruppi: [], vuote: [], conti, richieste: [], mandate: [] })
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

test('a turn that ended well is done for ten minutes, opened or not; one that failed is an error until it is opened; a pending question comes first', () => {
  const leggi = (esito: string, nonLetto: boolean, stato = 'fermo', domande: Campi[] = [], ora = 50) =>
    scena(quadro([{ terminale: 't', stato }]), { ora, extra: { agenti: [{ sessione: 't', turno: { esito, da: 10, fine: 40 }, nonLetto, domande }] } })
  for (const nonLetto of [true, false]) {
    const a = leggi('riuscito', nonLetto).gruppi[0].attori[0]
    assert.deepEqual([a.stato, a.fine, a.durata], ['finito', 40, 30])
    assert.equal(leggi('riuscito', nonLetto, 'fermo', [], 40 + RESTA.finito).conti.riposo, 1)
  }
  assert.equal(leggi('riuscito', true, 'al lavoro').conti.lavoro, 1)
  assert.equal(leggi('fallito', true).conti.errore, 1)
  assert.equal(leggi('fallito', false).conti.errore, 0)
  assert.equal(leggi('fallito', true, 'fermo', [{ tipo: 'piano', id: 'p' }]).conti.aspetta, 1)
})

test('a bot item wins over its queue summary and keeps the actual UID, indices and chat', () => {
  const domanda = { chiede: 'Which?', evento: 'ev', impronta: 'f1', contesto: 'C', domande: [
    { chiede: 'A', opzioni: [], consigliata: null },
    { chiede: 'B', multi: true, consigliata: 0, opzioni: [{ etichetta: 'Yes\nplease', dettaglio: 'D' }] }
  ] }
  const b = { ...bot, item: [{ uid: 'i', numero: 5, titolo: 'Pick a lens', domanda, stato: 'needs_you', chat: 'room', ultimaAttivita: 500 }] }
  const q = quadro([avatar], { bot: [b], attese: [{ origine: 'item', chi: bot.nome, chiave: 'item:b1:i:ev' }], coda: { diTutti: true } })
  const { richieste, conti } = scena(q)
  assert.equal(conti.aspetta, 1)
  assert.equal(richieste.length, 1)
  const r = richieste[0]
  assert.equal(r.chiave, 'bot:Porto/Vela')
  assert.deepEqual([r.modo, r.apri.chat, r.quesiti[1].multi, r.quesiti[1].consigliata], ['scelta', 'room', true, 0])
  assert.deepEqual(r.item, { uid: 'b1:i', evento: 'ev', numero: 5, titolo: 'Pick a lens', impronta: 'f1', q: [0, 1] })
  assert.equal(testoRisposta(r, 1, 0), 'Item 5: B → Yes please')
  assert.equal(testoRisposta(r, 0, 0), null)
  assert.equal(scena({ ...q, progetti: [] }).richieste[0].chiave, null)
})

test('pending cards suppress a plain wait but preserve distinct questions, older first per priority', () => {
  const agenti = gruppo(3, 'aspetta te')
  const q = quadro([...agenti, { stato: 'errore', terminale: 'err', da: 5 }], {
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
      if (args[3] === 'fail') return { accepted: false }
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

test('two windows share the number of one wait: a second text is never taken for sent, and answering again sends it', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const numeri: string[] = [], testi: string[] = []
  const { extra, invia } = worker(async args => {
    if (args[1] === 'list') return { agents: [chat, { ...chat, orcaSessionId: altro }] }
    if (args[1] === 'send') { testi.push(args[3]); return { accepted: testi.length > 1 } }
    return {}
  })
  await extra()
  const richiesta = { id: 'agente:P:Vela', da: 0, modo: 'messaggio', chiave: 'Vela', sessione: id }
  const colombe: string[] = []
  const finestra = (r = richiesta) => Object.assign(Object.create(Gilda.prototype), {
    s: { richieste: [r] }, attori: new Map([[r.chiave, { sessione: r.sessione, risponde: true }]]), T: { motivi: {} },
    teatro: { posta: (k: string) => colombe.push(k) },
    api: { plugin: { request: (_: string, x: any) => { numeri.push(x.richiesta); return invia(x) } } }
  })
  const a = finestra(), b = finestra()
  const manda = (v: any, testo: string, giro = 0) => v.rispondi({ richiesta: v.s.richieste[0], testo, giro })
  assert.equal((await manda(a, 'prima')).stato, 'errore')
  assert.deepEqual(await Promise.all([manda(a, 'riprova'), manda(b, 'doppia')]), [{ stato: 'inviata' }, { stato: 'gia', detto: 'riprova' }])
  assert.deepEqual(await manda(b, 'ancora'), { stato: 'gia', detto: 'riprova' })
  assert.equal((await manda(b, 'riprova')).stato, 'inviata')
  assert.equal(new Set(numeri).size, 1)
  assert.deepEqual(testi, ['prima', 'riprova'])
  assert.equal((await manda(b, 'ancora', 1)).stato, 'inviata')
  await manda(finestra({ ...richiesta, da: 1 }), 'dopo')
  await manda(finestra({ ...richiesta, sessione: altro }), 'altrove')
  await manda(finestra({ ...richiesta, id: 'diversa' }), 'altra')
  await a.manda(id, 'libero')
  await a.manda(id, 'libero')
  assert.equal(new Set(numeri).size, 7)
  assert.deepEqual(testi, ['prima', 'riprova', 'ancora', 'dopo', 'altrove', 'altra', 'libero', 'libero'])
  assert.equal(colombe.length, 6)
})

test('without an answer from Orca nothing goes out again until the person confirms, and then once', async () => {
  let muto = true
  const testi: string[] = []
  const { extra, invia } = worker(async args => {
    if (args[1] === 'list') return { agents: [chat] }
    if (args[1] === 'send') { testi.push(args[3]); if (muto) throw new Error('timeout') }
    return {}
  })
  await extra()
  const m = { sessione: id, richiesta: 'n', testo: 'ciao' }, forse = { stato: 'forse', testo: 'ciao' }
  assert.deepEqual(await Promise.all([invia(m), invia(m)]), [forse, forse])
  assert.deepEqual(await invia(m), forse)
  assert.deepEqual(await invia({ ...m, testo: 'altro' }), forse)
  assert.deepEqual(testi, ['ciao'])
  assert.deepEqual(await invia({ ...m, conferma: true }), forse)
  assert.deepEqual(testi, ['ciao', 'ciao'])
  muto = false
  assert.deepEqual(await Promise.all([invia({ ...m, conferma: true }), invia({ ...m, conferma: true })]), [{ stato: 'inviata' }, { stato: 'inviata' }])
  assert.deepEqual(await invia({ ...m, conferma: true }), { stato: 'inviata' })
  assert.deepEqual(testi, ['ciao', 'ciao', 'ciao'])
  // Another message is another number: the doubt about the first one does not hold it back.
  assert.equal((await invia({ ...m, richiesta: 'n2', testo: 'altro' })).stato, 'inviata')
})

test('a refusal of the real CLI is told from an unknown outcome', { skip: process.platform === 'win32' }, async t => {
  const casa = await mkdtemp(join(tmpdir(), 'gilda-cli-'))
  t.after(() => rm(casa, { recursive: true, force: true }))
  const cli = join(casa, 'orca'), no = (error: Campi) => `echo '${JSON.stringify({ ok: false, error })}'; exit 1`
  await writeFile(cli, `#!/bin/sh
case "$1 $2" in
"agent list") echo '${JSON.stringify({ ok: true, result: { agents: [chat] } })}';;
"agent send") case "$4" in
  taken) echo '{"ok":true,"result":{"status":"accepted"}}';;
  refused) ${no({ code: 'agent_unavailable', message: 'The chat is closed. Nothing was sent.' })};;
  noeffect) ${no({ code: 'agent_not_found', message: 'No such agent', data: { effectsApplied: false } })};;
  unsent) ${no({ code: 'runtime_unavailable', message: 'Orca is not running', data: { requestSent: false } })};;
  unknown) ${no({ code: 'operation_unknown', message: 'The send may already have reached the chat', data: { orchestrationRequestId: 'r' } })};;
  late) ${no({ code: 'runtime_timeout', message: 'Timed out', data: { orchestrationRequestId: 'r' } })};;
  garbage) echo oops;;
  killed) kill -9 $$;;
  esac;;
*) echo '{"ok":true,"result":{}}';;
esac
`, { mode: 0o755 })
  let bin = cli
  const metodi: Record<string, (d?: Campi) => Promise<any>> = {}
  avviaGilda({ panels: { handle: (k: string, f: any) => { metodi[k] = f } } } as any, { database: false, casa, eseguibile: async () => bin })
  await metodi['gilda.extra']()
  const esiti: Record<string, string> = {}
  const testi = ['taken', 'refused', 'noeffect', 'unsent', 'unknown', 'late', 'garbage', 'killed']
  for (const testo of testi) esiti[testo] = (await metodi['gilda.invia']({ sessione: id, richiesta: testo, testo })).stato
  // A CLI that is not there never started.
  bin = join(casa, 'gone')
  esiti.missing = (await metodi['gilda.invia']({ sessione: id, richiesta: 'missing', testo: 'missing' })).stato
  assert.deepEqual(esiti, { taken: 'inviata', refused: 'errore', noeffect: 'errore', unsent: 'errore', unknown: 'forse', late: 'forse', garbage: 'forse', killed: 'forse', missing: 'errore' })
})

test('worker details are asked two at a time, and those that came incomplete or failed only once a minute', async () => {
  let ora = 0, adesso = 0, massimo = 0, chieste: string[] = []
  const { extra } = worker(async args => {
    if (args[0] === 'agent') return { agents: [chat] }
    if (args[1] === 'worker-list') return { workers: Array.from({ length: 40 }, (_, i) => ({ dispatchId: 'd' + i, workspace: 'W', liveness: 'live' })) }
    if (args[1] !== 'worker-show') return {}
    chieste.push(args[3])
    massimo = Math.max(massimo, ++adesso)
    await new Promise(si => setImmediate(si))
    adesso--
    if (args[3] === 'd1') throw new Error('timeout')
    // d0 says everything, the others never give an effort.
    return { dispatch: { assigneePaneKey: 'structured-agent-session-' + id + ':leaf' }, worker: { startOptions: { runtime: { model: 'M', ...(args[3] === 'd0' && { effort: 'high' }) } } } }
  }, { adesso: () => ora })
  const giri: number[] = []
  for (; ora < 20000; ora += 5000) { chieste = []; assert.equal((await extra()).agenti[0].modello, 'M'); giri.push(chieste.length) }
  assert.deepEqual(giri, [40, 0, 0, 0])
  assert.equal(massimo, 2)
  ora = 60000
  chieste = []
  await extra()
  assert.equal(chieste.length, 39)
  assert.ok(!chieste.includes('d0'))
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
      api: { plugin: { request: async (nome: string, x: { o: number }) => {
        if (nome !== 'regia.scelta') return [] as any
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

/** Two chats of a bot (`id` its Home), and workspaces as `orca worktree ps` gives them: the ones the bot made carry `botOwner`. */
const deiBot = (origine: unknown, campi: Campi = {}) => ({ bot: 'Vela', botOwner: { installationId: 'here', botId: 'b1', how: 'created', originChatSessionId: origine, ...campi } })
const pannello = (sessione: string) => `structured-agent-session-${sessione}:leaf`
const capi = async (worktrees: Campi[]) => {
  const casa = { bot: 'Vela', botHome: true, agents: [{ orcaSessionId: id, paneKey: pannello(id) }, { orcaSessionId: altro, paneKey: pannello(altro) }] }
  const { extra } = worker(async args => args[1] === 'ps' ? { worktrees: [casa, ...worktrees] } : {})
  return Object.fromEntries((await extra()).agenti.filter((a: any) => a.capo || ![id, altro].includes(a.sessione)).map((a: any) => [a.sessione, a.capo]))
}

test('a worker Orca no longer links stays under the bot chat that made its workspace', async () => {
  assert.deepEqual(await capi([
    { ...deiBot(id), agents: [{ orcaSessionId: 'linked', state: 'working', parentPaneKey: pannello(id) }] },
    { ...deiBot(id), agents: [{ orcaSessionId: 'done', state: 'done', parentPaneKey: null }, { orcaSessionId: 'second', state: 'done' }] },
    { ...deiBot(altro), agents: [{ orcaSessionId: 'other chat', state: 'done', parentPaneKey: null }] }
  ]), { linked: id, done: id, second: id, 'other chat': altro })
})

test('the parent Orca gives always wins over the owner of the workspace, also when it is gone', async () => {
  assert.deepEqual(await capi([
    { ...deiBot(id), agents: [{ orcaSessionId: 'w', parentPaneKey: pannello(altro) }, { orcaSessionId: 'nested', parentPaneKey: pannello('w') }, { orcaSessionId: 'orphan', parentPaneKey: 'closed-pane' }] },
    // Started by a worker, in a workspace of its own: once unlinked it is still of the same bot.
    { ...deiBot(id), agents: [{ orcaSessionId: 'nested, unlinked' }] }
  ]), { w: altro, nested: 'w', orphan: null, 'nested, unlinked': id })
})

test('the owner of a workspace counts only when a chat still here made it: not handed over, not a home, not malformed, not of a server', async () => {
  const uno = async (w: Campi) => (await capi([{ ...w, agents: [{ orcaSessionId: 'x', state: 'done' }] }])).x
  assert.equal(await uno(deiBot(id)), id)
  assert.equal(await uno(deiBot('a chat that is gone')), null)
  assert.equal(await uno(deiBot('x')), null, 'its own chat')
  assert.equal(await uno(deiBot(id, { how: 'handed-over' })), null)
  assert.equal(await uno(deiBot(id, { how: undefined })), null)
  assert.equal(await uno({ ...deiBot(id), botHome: true }), null)
  for (const botOwner of [undefined, null, '', id, 7, true, [], {}, { how: 'created' }]) assert.equal(await uno({ bot: 'Vela', botOwner }), null, JSON.stringify(botOwner))
  for (const originChatSessionId of [null, '', 7, {}, [id]]) assert.equal(await uno(deiBot(originChatSessionId)), null, JSON.stringify(originChatSessionId))
  assert.equal(await uno({ ...deiBot(id), hostId: 'server' }), undefined)
})

test('the owner of a workspace never closes a circle, so the real links in it stay', async () => {
  const ciclo = (agents: Campi[]) => capi([{ agents: [{ orcaSessionId: 'chat', parentPaneKey: pannello('w') }] }, { ...deiBot('chat'), agents }])
  assert.deepEqual(await ciclo([{ orcaSessionId: 'w' }, { orcaSessionId: 'z' }]), { chat: 'w', w: null, z: 'chat' })
  // A circle Orca itself gives is left to the hall, which breaks it; whoever hangs from it must not hang the worker.
  assert.deepEqual(await ciclo([{ orcaSessionId: 'w', parentPaneKey: pannello('chat') }, { orcaSessionId: 'z' }]), { chat: 'w', w: 'chat', z: 'chat' })
  assert.deepEqual(await capi([{ ...deiBot('a'), agents: [{ orcaSessionId: 'b' }] }, { ...deiBot('b'), agents: [{ orcaSessionId: 'a' }] }]), { b: 'a', a: null })
})

test('the finished workers of a bot are in its squad, not in a second one with the name of the project', async () => {
  const lavori = ['w1', 'w2', 'f1', 'f2', 'f3', 'f4']
  const { extra } = worker(async args => args[1] === 'ps' ? { worktrees: [
    { bot: 'Vela', botHome: true, agents: [{ orcaSessionId: id, paneKey: pannello(id) }] },
    ...lavori.map(t => ({ ...deiBot(id), agents: [{ orcaSessionId: t, address: t, state: t[0] === 'w' ? 'working' : 'done', parentPaneKey: t[0] === 'w' ? pannello(id) : null }] }))
  ] } : {})
  const q = { bot: [{ ...bot, chatHome: { id } }], progetti: [progetto('Bots', [avatar]), progetto('Porto', [...lavori.map(t => terminale(t, t[0] === 'w' ? 'al lavoro' : 'finito')), terminale('by hand', 'finito')])] }
  const { gruppi } = scena(q, { extra: await extra() })
  assert.deepEqual(gruppi.map(g => [g.nome, g.capo?.nome ?? null, g.attori.map(a => a.chiave).sort()]), [['Porto', 'Vela', lavori.slice().sort()], ['Porto', null, ['by hand']]])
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

/** Children as `orca worktree ps` gives them. */
const figlio = (kind: string, id: string, x: Campi = {}) => ({ id, providerId: 'p-' + id, kind, state: 'working', membership: 'live', description: id, firstObservedAt: 5, ...x })
const figli = (kind: string, n: number, da = 0) => Array.from({ length: n }, (_, i) => figlio(kind, kind[0] + String(i).padStart(2, '0'), { firstObservedAt: da + i }))
const conFigli = (leggi: () => Campi[], opzioni: Campi = {}) => worker(async args => args[1] === 'ps' ? { worktrees: [{ agents: [{ address: 'w', state: 'working', children: leggi() }] }] } : {}, opzioni).extra

test('24 helpers per chat: sub-agents come before background commands, the oldest first, and who has no place is still counted', async () => {
  const di = async (children: Campi[]) => (await conFigli(() => children)()).agenti[0]
  const quanti = (a: any, tipo: string) => a.aiutanti.filter((x: any) => x.tipo === tipo).length
  const a = await di([...figli('command', 10).reverse(), ...figli('agent', 20)])
  assert.deepEqual([quanti(a, 'agente'), quanti(a, 'comando'), a.altri], [20, 4, { agenti: 0, comandi: 6 }])
  assert.deepEqual(a.aiutanti.slice(20).map((x: any) => x.nome), ['c00', 'c01', 'c02', 'c03'])
  const b = await di([...figli('command', 3), ...figli('agent', 26)])
  assert.deepEqual([quanti(b, 'agente'), quanti(b, 'comando'), b.altri], [24, 0, { agenti: 2, comandi: 3 }])
  assert.deepEqual((await di([...figli('agent', 2), ...figli('command', 6)])).altri, { agenti: 0, comandi: 0 })
  // A sub-agent that has just finished keeps its place too.
  const c = await conFigli(() => [...figli('command', 24), figlio('agent', 'done', { state: 'done', observedAt: 9000 })], { adesso: () => 10000 })()
  assert.deepEqual([quanti(c.agenti[0], 'agente'), quanti(c.agenti[0], 'comando'), c.agenti[0].altri], [1, 23, { agenti: 0, comandi: 1 }])
})

test('a background command that ends is simply gone: Orca does not say how it went, and neither does the hall', async () => {
  let children = [figlio('command', 'c'), figlio('command', 'd')], ora = 100000
  const extra = conFigli(() => children, { adesso: () => ora })
  const quali = async () => (await extra()).agenti[0].aiutanti.map((x: any) => [x.nome, x.tipo, x.stato])
  assert.deepEqual(await quali(), [['c', 'comando', 'lavoro'], ['d', 'comando', 'lavoro']])
  children = [figlio('command', 'c', { state: 'done', observedAt: ora })]; ora += 5000
  assert.deepEqual(await quali(), [])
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

/** The view of the hall without a page: what it writes on the signs and in the details. */
const vista = (lingua: string, campi: Campi = {}): any => Object.assign(Object.create(Gilda.prototype), { T: testo(lingua), s: { richieste: [] }, foto: new Map(), attori: new Map(), ...campi })

test('the worker tells the title of each chat as Orca shows it, from the listing or from the workspace', async () => {
  const lungo = 'Redraw every tide chart  for small screens '.repeat(3).trim()
  const { extra } = worker(async args => args[0] === 'agent' ? { agents: [{ ...chat, title: 'From the list' }, { orcaSessionId: altro, title: 'Old title' }] }
    : args[1] === 'ps' ? { worktrees: [{ agents: [{ orcaSessionId: altro, conversationName: 'New title', taskTitle: 'A task' }, { orcaSessionId: 'long', conversationName: lungo }, { orcaSessionId: 'none' }] }] } : {})
  assert.deepEqual(Object.fromEntries((await extra()).agenti.map((a: any) => [a.sessione, a.chat])), { [altro]: 'New title', long: lungo.replace(/\s+/g, ' '), none: '', [id]: 'From the list' })
})

test('the sign of a squad names the chat of the bot that leads it, and the project only when no bot does', () => {
  const lavori = [terminale('w1'), terminale('w2')]
  const nome = (lingua: string, capo: Campi, b: Campi, e: Campi) => {
    const q = { bot: [{ ...bot, ...b }], progetti: [progetto('Bots', [{ ...avatar, ...capo }]), progetto('tide-atlas', lavori)] }
    const { gruppi } = scena(q, { extra: { agenti: [{ sessione: 'home', chiavi: ['orca_session_id:home'], chat: 'Vela' }, { sessione: 'other', chiavi: ['orca_session_id:other'], chat: 'Tide <charts>' }, ...lavori.map(a => ({ sessione: a.terminale, capo: 'home' }))].map(x => ({ ...x, ...(x.sessione === e.di ? e : {}), ...('capo' in x ? { capo: e.di ?? 'home' } : {}) })) } })
    const g = gruppi.find(g => g.capo)!, c = vista(lingua).cartello(g, 2)
    assert.ok(c.html.includes('g-corona') && c.html.includes(testo(lingua).alLavoro(2)))
    assert.ok(!c.html.includes('<charts>'))
    return c.righe.nome
  }
  const casa = { chatHome: { id: 'home' } }, qui = { terminale: 'orca_session_id:home' }, altra = { terminale: 'orca_session_id:other' }
  assert.equal(nome('en', qui, casa, { di: 'home' }), 'Home Chat')
  assert.equal(nome('zh-CN', qui, casa, { di: 'home' }), '主聊天')
  assert.equal(nome('zh-CN', {}, { chatHome: { id: 'home' } }, { di: 'home' }), '主聊天', 'known only by its Home')
  assert.equal(nome('zh-CN', altra, casa, { di: 'other' }), 'Tide <charts>')
  assert.equal(nome('en', altra, casa, { di: 'other', chat: 'Renamed' }), 'Renamed')
  assert.equal(nome('en', altra, casa, { di: 'other', chat: '' }), 'Vela', 'no title')
  assert.equal(nome('en', altra, casa, { di: 'other', chat: undefined }), 'Vela', 'a worker of before')
  assert.equal(nome('en', qui, {}, { di: 'home' }), 'Vela', 'which chat is the Home is not known yet')
  // Without the Guild's own reading there is no chat at all; and a leader that is not a bot, or nobody, keeps the project.
  const vecchio = scena(quadro([avatar, terminale('x')], { bot: [{ ...bot, figli: [{ chiave: 't:x' }] }] })).gruppi[0]
  assert.equal(vista('en').cartello(vecchio, 1).righe.nome, 'Vela')
  const s = scena(quadro([terminale('a'), terminale('b'), terminale('c')]), { extra: { agenti: [{ sessione: 'a', chat: 'A chat' }, { sessione: 'b', capo: 'a' }, { sessione: 'c' }] } })
  assert.deepEqual(s.gruppi.map(g => vista('en').cartello(g, 0).righe.nome), ['Porto', 'Porto'])
})

test('a chat with a new title changes the sign and the details of its bot only: same squads, same order, same seats', () => {
  const lavori = ['w1', 'w2'].map(t => terminale(t)), altri = ['z1', 'z2'].map(t => terminale(t))
  const q = { bot: [{ ...bot, chatHome: { id: 'home' } }, { id: 'b2', nome: 'Alba', chatHome: { id: 'alba' } }], progetti: [progetto('Bots', [{ ...avatar, terminale: 'other' }, { nome: 'Alba', bot: true }]), progetto('mare', lavori), progetto('costa', altri)] }
  const legge = (chat: string) => {
    const s = scena(q, { extra: { agenti: [{ sessione: 'other', chat }, { sessione: 'alba', chat: 'Alba' }, ...lavori.map(a => ({ sessione: a.terminale, capo: 'other' })), ...altri.map(a => ({ sessione: a.terminale, capo: 'alba' }))] } })
    const g = vista('en'), posti = disponi({ gruppi: s.gruppi.map((x: any) => g.conPiccoli(x)), W: 900, alt: 760, misura: () => 80, misuraCartello: (x: any, n: number) => g.cartello(x, n).righe.nome.length * 9 }).posti
    const dove = Object.fromEntries(s.gruppi.flatMap((x: any) => [x.capo, ...x.attori].map((a: any) => [a.nome, g.doveDi(x, a)])))
    return { gruppi: s.gruppi.map((x: any) => [x.id, x.attori.map((a: any) => a.chiave)]), posti: [...posti].map(([k, p]: any) => [k, p.x, p.y]), dove, nomi: s.gruppi.map((x: any) => g.cartello(x, 0).righe.nome).sort() }
  }
  const a = legge('Aaa'), z = legge('Zzz, a much longer title than the one it had before')
  assert.deepEqual([a.gruppi, a.posti], [z.gruppi, z.posti])
  assert.deepEqual([a.nomi, z.nomi], [['Aaa', 'Home Chat'], ['Home Chat', 'Zzz, a much longer title than the one it had before']])
  // In the details a bot that leads has the name of its sign, the others the project they work in; a bot's name is not said twice.
  assert.deepEqual(a.dove, { Vela: 'Aaa', w1: 'mare', w2: 'mare', Alba: 'Home Chat', z1: 'costa', z2: 'costa' })
  assert.equal(legge('Vela').dove.Vela, '')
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
  assert.equal(PERSONAGGI, 19)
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

test('the nineteenth cat is only ever picked by hand: the pick stays, and nobody else changes cat because of it', () => {
  const ora = 900000000, keys = gruppo(160, 'fermo').map(a => a.terminale)
  // Nobody gets it by itself, with memory or without.
  const prima = assegna({}, keys, { ora })
  assert.ok(Object.values(prima).every((x: any) => ![15, 16, 18].includes(x.p)))
  assert.deepEqual([...new Set(Object.values(prima).map((x: any) => x.p))].sort((a: any, b: any) => a - b), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 17])
  assert.ok(presenti(scena(quadro(gruppo(100, 'fermo')))).every(a => a.personaggio !== 18))
  // Picked by hand, for a terminal or for a bot, it survives every refresh and a long absence.
  const host = 'bot:P/Vela', mano = { p: 18, v: 2, visto: 1, mio: true }
  const dopo = assegna({ ...prima, t03: mano, [host]: mano }, [...keys, host], { ora: ora + 1 })
  assert.deepEqual([dopo.t03, dopo[host]], [{ ...mano, visto: ora + 1 }, { ...mano, visto: ora + 1 }])
  for (const k of keys) if (k !== 't03') assert.deepEqual([dopo[k].p, dopo[k].v], [prima[k].p, prima[k].v], k)
  assert.deepEqual(assegna(dopo, [], { ora: ora + 30 * 86400000 }).t03, dopo.t03)
  const a = scena(quadro([{ terminale: 't03' }]), { volti: dopo }).gruppi[0].attori[0]
  assert.deepEqual([a.personaggio, a.variante], [18, 2])
  // The bot that has the assistant's cat by right can still be given this one.
  const q = { coda: { bot: 'Vela' }, progetti: [progetto('P', [avatar])] }
  assert.equal(assegna(dopo, [host], { ora, q })[host].p, 18)
  assert.equal(presenti(scena(q, { volti: dopo })).find(x => x.chiave === host).personaggio, 18)
  // An entry nobody picked, from a file touched by something else, is not kept.
  const strana = { t03: { p: 18, v: 2, visto: ora } }
  assert.ok(![15, 16, 18].includes(assegna(strana, ['t03'], { ora }).t03.p))
  assert.notEqual(scena(quadro([{ terminale: 't03' }]), { volti: strana }).gruppi[0].attori[0].personaggio, 18)
})

test('faces chosen when there were eighteen cats are read as they were, one by one', () => {
  const ora = 900000000
  const vecchi = Object.fromEntries(Array.from({ length: 18 }, (_, p) => p).filter(p => p !== 15).map(p => ['k' + p, { p, v: p % 6, visto: ora - 1, mio: true }]))
  const r = assegna(vecchi, Object.keys(vecchi), { ora })
  for (const [k, f] of Object.entries(vecchi)) assert.deepEqual(r[k], { ...f, visto: ora })
  // Without a saved face the cat comes from the name: these are the ones of the release with eighteen cats.
  const nomi = ['t00', 't01', 't02', 't03', 't04', 't05', 't06', 't07']
  assert.deepEqual(nomi.map(terminale => scena(quadro([{ terminale }])).gruppi[0].attori[0].personaggio), [11, 8, 1, 14, 7, 4, 13, 10])
})

test('the hall and the assignment count the same cats, and every cat has its sheet at the same size', async () => {
  assert.equal(GATTI, PERSONAGGI)
  // WebP: 'RIFF' … 'WEBP' 'VP8X', then flags (0x10 = alpha) and the canvas size less one, 24 bits each.
  const foglio = async (nome: string) => {
    const b = await readFile(new URL(`../panel/gilda/arte/${nome}.webp`, import.meta.url))
    assert.equal(b.toString('latin1', 8, 16), 'WEBPVP8X', nome)
    return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1, Boolean(b[20] & 0x10)]
  }
  for (let p = 0; p < PERSONAGGI; p++) {
    const n = String(p).padStart(2, '0')
    assert.deepEqual(await foglio('gatto-' + n), [928, 928, true], n)
    // The apprentice has no second sheet: it uses the nearest poses of the first.
    if (p !== 15) assert.deepEqual(await foglio('mosse-' + n), [928, 928, true], n)
  }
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

test('the scene keeps everyone busy and every bot, and only the three latest of those at rest', () => {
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

/* Who leaves the hall, and when. Invented agents: `fa` is how many minutes ago somebody ended. */
const ADESSO = Date.UTC(2026, 5, 10, 12), MIN = 60000
type Finto = { t: string; stato?: string; esito?: string | null; fa?: number | null; da?: number | null; capo?: string | null; nonLetto?: boolean; aiutanti?: Campi[]; altri?: Campi; domande?: Campi[]; campi?: Campi }
const sala = (gente: Finto[], { ora = ADESSO, partiti, volti, bots = ['Vela'], memoria }: Campi & { bots?: string[] } = {}) => {
  const q = { quando: ora, bot: bots.map((nome, i) => ({ id: 'b' + i, nome, chatHome: { id: 'home' + i } })), progetti: [
    progetto('Bots', bots.map(nome => ({ nome, bot: true, stato: 'fermo' }))),
    progetto('Porto', gente.map(({ t, stato = 'fermo', da = null, campi }) => ({ nome: t, terminale: t, stato, da, ...campi })))
  ] }
  const extra = { quando: ora, agenti: [...bots.map((_, i) => ({ sessione: 'home' + i })), ...gente.map(({ t, stato, esito, fa = null, capo = null, nonLetto = true, aiutanti = [], altri, domande = [] }) => ({
    sessione: t, capo, nonLetto, aiutanti, altri, domande,
    turno: esito === null ? null : { esito: esito ?? (stato === 'al lavoro' ? 'corso' : 'riuscito'), da: ADESSO - 9e8, fine: fa === null ? null : ADESSO - fa * MIN }
  }))] }
  const s: any = scena(q, { ora, extra, partiti, volti, memoria }), vista: any = recenti(s)
  const in_ = vista.gruppi.flatMap((g: any) => [g.capo, ...g.attori]).filter(Boolean)
  return { q, extra, s, vista, chi: in_.map((a: any) => a.chiave).filter((k: string) => !k.startsWith('bot:')).sort(), di: (t: string) => in_.find((a: any) => a.chiave === t),
    tutti: s.gruppi.flatMap((g: any) => [g.capo, ...g.attori]).filter(Boolean) }
}
const serie = (n: number, prefisso: string, f: (i: number) => Omit<Finto, 't'>): Finto[] => Array.from({ length: n }, (_, i) => ({ t: prefisso + String(i).padStart(3, '0'), ...f(i) }))
/** What was seen: 8 at work, 13 done and unread, three of them for more than 32 hours. */
const visto = () => [...serie(8, 'w', () => ({ stato: 'al lavoro', capo: 'home0' })), ...serie(13, 'f', i => ({ fa: i < 3 ? 32 * 60 + 5 + i : i < 11 ? 30 + i * 40 : i === 11 ? 4 : 9, capo: 'home0' }))]
/** The counters say what is drawn, and whoever is not drawn is in the number of the tooltip. */
const tornano = ({ s, vista }: any) => {
  const disegnati = vista.gruppi.flatMap((g: any) => [g.capo, ...g.attori]).filter(Boolean)
  for (const k of ['lavoro', 'aspetta', 'errore', 'finito', 'riposo']) assert.equal(vista.conti[k], disegnati.filter((a: any) => a.stato === k).length, k)
  assert.equal(vista.nascosti, s.conti.tutti - disegnati.length)
}

test('the workers of a bot that ended stay ten minutes, opened or not: of 8 at work and 13 done, 8 and the 2 just done are left', () => {
  for (const nonLetto of [true, false]) {
    const r = sala(visto().map(x => ({ ...x, nonLetto })))
    assert.deepEqual(r.chi, [...serie(8, 'w', () => ({})).map(x => x.t), 'f011', 'f012'].sort())
    assert.deepEqual([r.vista.conti.lavoro, r.vista.conti.finito, r.vista.conti.riposo, r.vista.nascosti], [8, 2, 1, 11])
    assert.ok(['f011', 'f012'].every(t => r.di(t).stato === 'finito'))
    tornano(r)
  }
  // With the rest of the squad gone, none of them comes back as one of the three at rest.
  const soli = sala(visto().filter(x => x.t[0] === 'f').map(x => ({ ...x, fa: 60 })))
  assert.deepEqual(soli.chi, [])
  assert.equal(soli.vista.nascosti, 13)
})

test('the time runs by itself, to the second, and at any depth below a bot; the start of the state counts when the end is not known', () => {
  const gente: Finto[] = [{ t: 'a', fa: 0, capo: 'home0' }, { t: 'b', fa: 0, capo: 'a' }]
  assert.deepEqual(sala(gente, { ora: ADESSO + RESTA.finito - 1 }).chi, ['a', 'b'])
  assert.deepEqual(sala(gente, { ora: ADESSO + RESTA.finito }).chi, [])
  const senza = (x: Partial<Finto>) => sala([{ t: 'x', capo: 'home0', ...x }]).chi.length
  assert.deepEqual([senza({ da: ADESSO - 5 * MIN }), senza({ da: ADESSO - 11 * MIN }), senza({})], [1, 0, 0])
  // Known only by its seconds: they count from the reading, not from now, or it would never grow old.
  const q = { quando: ADESSO, bot: [{ id: 'b0', nome: 'Vela', figli: [{ chiave: 't:x' }] }], progetti: [progetto('Porto', [avatar, { nome: 'x', terminale: 'x', stato: 'finito', daSecondi: 540 }])] }
  const quanti = (ora: number) => presenti(recenti(scena(q, { ora })) as any).length
  assert.deepEqual([quanti(ADESSO + 59000), quanti(ADESSO + 60000)], [2, 1])
})

test('from what Orca lists to the hall: a bot worker whose turn ended long ago stays while its background command runs, and leaves with it', async () => {
  let children: Campi[] = [figlio('command', 'c')], ora = ADESSO
  const { extra } = worker(async args => args[1] === 'ps' ? { worktrees: [{ bot: 'Vela', botHome: true, agents: [{ orcaSessionId: id, paneKey: pannello(id) }] },
    { agents: [{ orcaSessionId: 'x', address: 'x', state: 'done', parentPaneKey: pannello(id), mainAgent: { state: 'done', outcome: 'success', startedAt: ADESSO - 900 * MIN, completedAt: ADESSO - 600 * MIN }, children }] }] } : {}, { adesso: () => ora })
  const q = { bot: [{ ...bot, chatHome: { id } }], progetti: [progetto('Bots', [avatar]), progetto('Porto', [terminale('x', 'finito')])] }
  const chi = async () => (recenti(scena(q, { ora, extra: await extra() })) as any).gruppi.flatMap((g: any) => g.attori.map((a: any) => a.chiave)).filter((k: string) => k === 'x')
  assert.deepEqual(await chi(), ['x'])
  children = []; ora += 5000
  assert.deepEqual(await chi(), [])
})

test('who still has something going on stays, however old its last turn, and so does whoever sent it', () => {
  const vecchio = { fa: 900, capo: 'home0' }
  const resta = (x: Partial<Finto>, altri: Finto[] = []) => sala([{ t: 'x', ...vecchio, ...x }, ...altri]).chi.includes('x')
  assert.equal(resta({}), false)
  assert.ok(resta({ stato: 'al lavoro' }))
  assert.ok(resta({ stato: 'aspetta te' }))
  assert.ok(resta({ aiutanti: [{ id: 'c', tipo: 'comando', stato: 'lavoro' }] }), 'a background job')
  assert.ok(resta({ aiutanti: [{ id: 'k', tipo: 'agente', stato: 'lavoro' }] }), 'a sub-agent')
  assert.ok(resta({ campi: { subAttivi: 2 } }))
  assert.ok(resta({ domande: [{ tipo: 'domanda', id: 'd', testo: 'Which?' }] }), 'an open question')
  assert.ok(resta({}, [{ t: 'y', stato: 'al lavoro', capo: 'x' }]), 'a worker of its own')
  assert.ok(resta({}, [{ t: 'y', ...vecchio, capo: 'x' }, { t: 'z', stato: 'aspetta te', capo: 'y' }]), 'further down')
  assert.equal(resta({}, [{ t: 'y', ...vecchio, capo: 'x' }]), false)
  // It is not done any more, though: only at rest while the others finish.
  assert.equal(sala([{ t: 'x', ...vecchio, aiutanti: [{ id: 'c', tipo: 'comando', stato: 'lavoro' }] }]).di('x').stato, 'riposo')
})

test('with no bot above, who ended ten minutes ago is at rest, unread too, and only the three latest are there', () => {
  const r = sala([...serie(5, 'p', i => ({ fa: 20 + i })), { t: 'nuovo', fa: 9 }, { t: 'capo', fa: 50 }, { t: 'suo', stato: 'al lavoro', capo: 'capo' }])
  assert.deepEqual(r.chi, ['capo', 'nuovo', 'p000', 'p001', 'p002', 'suo'])
  assert.deepEqual(['nuovo', 'p000'].map(t => r.di(t).stato), ['finito', 'riposo'])
  tornano(r)
})

test('an error leaves by itself with its card: after an hour under a bot, after a day with nobody above', () => {
  const r = (fa: number, x: Partial<Finto> = {}) => { const v = sala([{ t: 'x', esito: 'fallito', fa, ...x }]); tornano(v); return [v.chi.length, v.s.richieste.length, v.vista.conti.errore] }
  const sotto = { capo: 'home0' }
  assert.deepEqual([r(59, sotto), r(60, sotto)], [[1, 1, 1], [0, 0, 0]])
  assert.deepEqual([r(61), r(24 * 60 - 1), r(24 * 60)], [[1, 1, 1], [1, 1, 1], [0, 0, 0]])
  // The state Orca's own engine gives, with no turn: from the start of that state.
  const motore = (da: number) => r(0, { ...sotto, esito: null, stato: 'errore', da: ADESSO - da * MIN })
  assert.deepEqual([motore(59), motore(60)], [[1, 1, 1], [0, 0, 0]])
  // Opened or not, it does not come back as one at rest.
  assert.deepEqual([r(9, { ...sotto, nonLetto: false }), r(11, { ...sotto, nonLetto: false })], [[1, 0, 0], [0, 0, 0]])
  assert.deepEqual(r(24 * 60, { nonLetto: false })[0], 0)
  // What it still has at work keeps it there, not its card.
  assert.deepEqual(r(61, { ...sotto, aiutanti: [{ id: 'c', tipo: 'comando', stato: 'lavoro' }] }), [1, 0, 0])
})

test('what waits for the person stays until it is dealt with, and a chat that merely ended never waits', () => {
  for (const x of [{ stato: 'aspetta te' }, ...['permesso', 'piano', 'domanda'].map(tipo => ({ domande: [{ tipo, id: 'd', testo: 'May I?' }] }))]) for (const capo of [null, 'home0']) {
    const r = sala([{ t: 'x', fa: 60 * 24 * 30, capo, ...x }])
    assert.deepEqual([r.chi, r.s.richieste.length, r.di('x').stato], [['x'], 1, 'aspetta'])
  }
  for (const fa of [1, 11, 5000]) for (const capo of [null, 'home0']) assert.deepEqual(sala([{ t: 'x', fa, capo }]).s.richieste, [])
  // From Orca's own words: `done` and unread is never «waiting for your reply».
  const q = quadroVero(), stati = q.progetti.flatMap(p => p.agenti).map(a => a.stato)
  assert.ok(stati.length && q.attese.filter(a => a.origine === 'agente').length === stati.filter(s => s === 'aspetta te').length)
})

test('a bot is always there: done for ten minutes, in error for a day, then at rest', () => {
  const stato = (esito: string, fa: number) => {
    const q = { quando: ADESSO, bot: [{ ...bot, chatHome: { id: 'home' } }], progetti: [progetto('Bots', [{ ...avatar, stato: 'fermo' }])] }
    const v: any = recenti(scena(q, { ora: ADESSO, extra: { agenti: [{ sessione: 'home', nonLetto: true, turno: { esito, da: 1, fine: ADESSO - fa * MIN } }] } }))
    return v.gruppi[0].attori[0].stato
  }
  assert.deepEqual([stato('riuscito', 9), stato('riuscito', 10), stato('fallito', 60), stato('fallito', 24 * 60)], ['finito', 'riposo', 'errore', 'riposo'])
})

test('of a crowd that ends together only the six latest of each squad are there; nobody else is ever cut', () => {
  const folla = (capo: string | null, p: string) => serie(9, p, i => ({ fa: 1 + i * 0.1, capo }))
  const altri: Finto[] = [...serie(8, 'w', () => ({ stato: 'al lavoro', capo: 'home0' })), ...serie(8, 'e', () => ({ esito: 'fallito', fa: 5, capo: 'home0' })), ...serie(8, 'q', () => ({ stato: 'aspetta te', capo: 'home0' })),
    { t: 'job', fa: 9, capo: 'home0', aiutanti: [{ id: 'c', tipo: 'comando', stato: 'lavoro' }] }]
  const r = sala([...folla('home0', 'a'), ...folla('home1', 'b'), ...folla(null, 'c'), ...altri], { bots: ['Vela', 'Alba'] })
  assert.deepEqual(r.chi, [...['a', 'b', 'c'].flatMap(p => [0, 1, 2, 3, 4, 5].map(i => p + '00' + i)), ...altri.map(x => x.t)].sort())
  tornano(r)
  // A leader that is done too is one of the six.
  assert.equal(sala([{ t: 'capo', fa: 1 }, ...folla('capo', 'd')]).chi.length, 6)
})

test('who left does not come back for a reading that wavers, only for something new', () => {
  let partiti: any, ora = ADESSO
  const legge = (x: Partial<Finto>[], dopo = 0) => { ora = ADESSO + dopo; const r = sala(x.map((y, i) => ({ t: 'x' + i, capo: 'home0', ...y })), { ora, partiti }); partiti = partenze(partiti, r.s, ora); return r.chi }
  assert.deepEqual(legge([{ fa: 9.9 }]), ['x0'])
  assert.deepEqual(legge([{ fa: 9.9 }], 7000), [])
  assert.deepEqual(legge([{ fa: 9.8 }], 8000), [], 'the end moved a little')
  assert.deepEqual(legge([{ fa: 9.8, capo: null }], 9000), [], 'its bot is not known for a moment')
  assert.deepEqual(legge([{ stato: 'al lavoro' }], 20000), ['x0'])
  assert.deepEqual(legge([{ fa: 0 }], 30000), ['x0'])
  // One it started and ended between two readings is new as well.
  partiti = new Map([['x0', ADESSO - MIN]])
  assert.deepEqual(legge([{ fa: 0.5 }]), ['x0'])
  // Cut out of a crowd, with no bot above: it does not sit down at rest later on.
  partiti = undefined
  const folla = serie(8, 'x', i => ({ fa: i * 0.1, capo: null })).map(({ t, ...x }) => x)
  assert.equal(legge(folla).length, 6)
  assert.equal(partiti.size, 2)
  assert.deepEqual(legge(folla, RESTA.finito - 0.65 * MIN), ['x0', 'x1', 'x2', 'x3', 'x4', 'x5'])
  assert.deepEqual(legge(folla, 2 * RESTA.finito), ['x0', 'x1', 'x2'])
  assert.deepEqual([...partenze(partiti, sala([]).s, ora)], [], 'who is not in Orca any more is forgotten')
})

test('who leaves gives the seat to one cat, and everybody else keeps theirs', () => {
  const g = (...chi: string[]) => [{ id: 'g', attori: chi.map(chiave => ({ chiave })) }]
  const file = (prima: string[] | null, ...chi: string[]) => stessiPosti(prima && new Map([['g', prima]]), g(...chi))[0].attori.map((a: any) => a.chiave).join('')
  const sei = ['a', 'b', 'c', 'd', 'e', 'f']
  assert.equal(file(null, ...sei), 'abcdef')
  assert.equal(file(sei, 'a', 'c', 'd', 'e', 'f'), 'afcde')
  assert.equal(file(sei, 'c', 'd'), 'dc')
  assert.equal(file(sei, 'a', 'c', 'd', 'e', 'f', 'n', 'o'), 'ancdefo', 'who comes in takes the free seat')
  assert.equal(file(sei), '')
  assert.equal(file(['f', 'a'], 'a', 'f'), 'fa')
})

test('the tooltip counts everybody who is not shown, whatever they were, and can be reached when nobody is at rest', t => {
  const era = Object.getOwnPropertyDescriptor(globalThis, 'document')
  Object.defineProperty(globalThis, 'document', { value: { activeElement: null }, configurable: true })
  t.after(() => era ? Object.defineProperty(globalThis, 'document', era) : delete (globalThis as any).document)
  const r = sala([{ t: 'w', stato: 'al lavoro', capo: 'home0' }, { t: 'f', fa: 60, capo: 'home0' }, { t: 'e', esito: 'fallito', fa: 90, capo: 'home0' }, ...serie(5, 'p', i => ({ fa: 60 + i }))])
  assert.equal(r.vista.nascosti, 4)
  const testa = (lingua: string, conti: Campi, nascosti: number) => { const g = vista(lingua, { s: { conti, nascosti }, testa: { contains: () => false }, filtro: '' }); g.intesta(); return g.testa.innerHTML as string }
  const h = testa('en', r.vista.conti, 4)
  assert.ok(h.includes('data-k="gf:riposo" title="4 others are not shown: done, failed or at rest"'))
  assert.ok(testa('zh-CN', { lavoro: 1 }, 1).includes('data-k="gf:riposo" title="另有 1 个没有显示：已完成、出错或休息中"'))
  assert.ok(!testa('en', { lavoro: 1 }, 0).includes('gf:riposo'))
})

/** 600 agents: 30 at work, 6 bots, the others old and done. */
const folla600 = () => ({ bots: Array.from({ length: 6 }, (_, i) => 'Bot' + i), gente: [
  ...serie(30, 'w', i => ({ stato: 'al lavoro', capo: 'home' + (i % 6) })), ...serie(500, 'f', i => ({ fa: 11 + i * 7, capo: 'home' + (i % 6) })), ...serie(64, 'p', i => ({ fa: 11 + i * 30 }))
] })

test('with 600 agents the hall holds the few that count, a refresh is quick, and only those get a cat', () => {
  const { bots, gente } = folla600()
  const r = sala(gente, { bots })
  assert.equal(r.tutti.length, 600)
  assert.deepEqual(r.chi, [...gente.filter(x => x.t[0] === 'w').map(x => x.t), 'p000', 'p001', 'p002'].sort())
  assert.equal(r.vista.nascosti, 561)
  tornano(r)
  const g: any = Object.assign(Object.create(Gilda.prototype), { volti: {}, q: r.q, salvaVolti() { salvati++ } })
  let salvati = 0
  assert.equal(g.gatti(r.s, r.vista), true)
  assert.equal(Object.keys(g.volti).length, 39)
  for (let i = 0; i < 5; i++) assert.equal(g.gatti(r.s, r.vista), false, 'nothing to write when nothing changed')
  assert.equal(salvati, 1)
  // One whole refresh, as in Gilda.disegna: the median of nine, far below the five seconds between two of them.
  const tempi = Array.from({ length: 9 }, () => {
    const t = performance.now(), memoria = continuita(undefined, r.q, r.extra), s: any = scena(r.q, { ora: ADESSO, extra: r.extra, volti: g.volti, memoria }), v: any = recenti(s)
    g.gatti(s, v); disponi({ gruppi: v.gruppi.map((x: any) => vista('en').conPiccoli(x)), W: 1280, alt: 760 })
    return performance.now() - t
  }).sort((a, b) => a - b)
  assert.ok(tempi[4] < 500, tempi.map(Math.round).join())
})

test('weeks of hundreds of agents a day: the saved cats stay bounded, never without the ones picked by hand and the bots', () => {
  const GIORNO = 86400000, mano = { p: 18, v: 2, visto: 1, mio: true }
  let volti: any = { mia: mano, 'bot:Bots/Old': { p: 3, v: 1, visto: 1 } }
  for (let g = 0; g < 42; g++) for (let h = 0; h < 8; h++) {
    const chiavi = Array.from({ length: 50 }, (_, i) => `${g}.${h}.${i}`)
    volti = assegna(volti, ['bot:Bots/Vela', ...chiavi], { ora: g * GIORNO + h * 3600000 })
    for (const k of chiavi) assert.ok(volti[k], k)
  }
  assert.ok(Object.keys(volti).length <= 403, String(Object.keys(volti).length))
  assert.deepEqual([volti.mia, volti['bot:Bots/Old'], Boolean(volti['bot:Bots/Vela'])], [mano, { p: 3, v: 1, visto: 1 }, true])
  // Out of sight but still in Orca's list: the same cat when it starts again, even weeks later.
  const f = assegna({}, ['x'], { ora: 0 })
  assert.deepEqual(assegna(f, [], { ora: 30 * GIORNO, noti: ['x'] }).x, f.x)
  assert.equal(assegna(f, [], { ora: 30 * GIORNO }).x, undefined)
  // More people in the hall than the list holds: nobody loses a cat, or it would be given another at every refresh.
  const tanti = Array.from({ length: 600 }, (_, i) => 'z' + i), una = assegna({}, tanti, { ora: 1 })
  assert.deepEqual(assegna(una, tanti, { ora: 1 }), una)
  assert.equal(Object.keys(una).length, 600)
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

test('in a squad too big for one ring those at work sit with the leader, and nobody is left out', () => {
  // By key the finished come first, as in the snapshot: a01…a30, then the ones at work.
  const attori = [...Array.from({ length: 30 }, (_, i) => persona('a' + String(i + 1).padStart(2, '0'), 'finito')), persona('w1'), persona('w2', 'aspetta'), persona('w3', 'errore')]
  const p = disponi({ gruppi: [{ id: 'g', nome: 'G', capo: persona('capo'), attori }], W: 900, alt: 760 })
  assert.equal(p.posti.size, 34)
  assert.equal(p.cartelli.length, 2)
  const conCapo = p.fili.map((f: any) => f.a)
  assert.equal(conCapo.length, 24)
  assert.deepEqual(conCapo.filter((k: string) => k[0] === 'w').sort(), ['w1', 'w2', 'w3'])
  assert.deepEqual(conCapo.filter((k: string) => k[0] === 'a').sort(), attori.slice(0, 21).map(a => a.chiave), 'the others keep their order')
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

/* I titoli su due righe. Un carattere cinese è largo quanto il corpo, una lettera poco più della metà: come PingFang. */
const largoDi = (corpo: number) => (t: string) => [...t].reduce((n, c) => n + (c.codePointAt(0)! > 0x2e80 ? 1 : 0.52) * corpo, 0)
const spezza = (t: string, max: number) => titolo(t, largoDi(10), 10).spezza(max)
const TITOLI = [
  '整理潮汐观测站记录', '为潮汐图表增加深色模式配色', '核对北极星目录里的重复项', 'Redraw the tide chart legend icons', 'Fix the harbor map zoom on small touch screens',
  'Move the lighthouse archives to a new storage layout', 'Compare three star catalogues and list the mismatches', 'Check each coastal station report for missing depth readings by May',
  '给 Lighthouse Maps 加上离线缓存与自动同步检查', 'https://example.org/harbor/tide-atlas-charts-2', 'Icon audit', 'tide-chart-legend-redesign-for-small-screens'
]

test('a title breaks between words into two lines of about the same length, and loses nothing', () => {
  const r = spezza('Move the lighthouse archives to a new storage layout', 160)
  assert.deepEqual(r.righe, ['Move the lighthouse archives', 'to a new storage layout'])
  assert.equal(r.tronco, false)
  for (const t of TITOLI) for (const max of [40, 90, 140, 170, 400]) {
    const { righe, unione, tronco, w } = spezza(t, max), m = largoDi(10)
    assert.equal(righe.length, 2)
    assert.equal(righe.join(unione), t)
    assert.ok(m(righe[0]) <= max && w <= max, `${t} ${max}`)
    if (!tronco) assert.ok(m(righe[1]) <= max, `${t} ${max}`)
    if (!tronco && !/[\u3000-\uffff/]/.test(t) && t.includes(' ')) assert.equal(unione, ' ', `${t} ${max}`)
  }
})

test('Chinese never leaves one character alone, nor a comma or a bracket on the wrong side', () => {
  for (const t of ['整理潮汐观测站记录', '修复「极光」页面。', '升级到新版本，再检查日志', 'Internationalization 图', '核对（北境）观测台的目录']) for (const max of [60, 90, 130]) {
    const { righe, tronco } = spezza(t, max)
    if (tronco) continue
    if (/[^\x00-\xff]{4}/.test(t)) assert.ok([...righe[0]].length > 1 && [...righe[1]].length > 1, `${t} ${righe}`)
    assert.ok(!/^[，。、」）]/.test(righe[1]) && !/[「（]$/.test(righe[0]), `${t} ${righe}`)
  }
})

test('a link or a word longer than the nameplate is cut, a longer title keeps its first line full', () => {
  assert.deepEqual(spezza('https://example.org/harbor/tide-atlas-charts-2', 160).righe, ['https://example.org/', 'harbor/tide-atlas-charts-2'])
  assert.equal(spezza('a'.repeat(40), 120).tronco, false)
  const r = spezza('Check each coastal station report for missing depth readings by May', 150)
  assert.equal(r.tronco, true)
  assert.equal(r.righe[0], 'Check each coastal station')
})

/** La targhetta come la misura il teatro, coi caratteri finti di qui sopra. */
const conTitoli = (scelta: (i: number) => string) => {
  const nomi = new Map<string, string>()
  return (a: any, s: number, tipo: string) => {
    if (!nomi.has(a.chiave)) nomi.set(a.chiave, scelta(nomi.size))
    const px = (CORPO as any)[a.piccolo ? 'terra' : tipo] * (0.6 + 0.4 * s), t = titolo(nomi.get(a.chiave)!, largoDi(px), px), sotto = 14 * 0.52 * px
    if (a.piccolo || a.bot) return Math.ceil(60 * s)
    return { nome: t.largo, sotto, bordo: a.stato === 'aspetta' ? 20 : 16, spezza: t.spezza, intera: t.intera }
  }
}
/** I rettangoli che una targhetta non deve toccare: le altre, le teste dei gatti, i cartelli, le domande. */
const controlla = (p: any, dove: string) => {
  const v: any[] = [...p.posti.values()], s = p.s
  const tocca = (a: number[], b: number[]) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 1 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 1
  const targa = (q: any) => [q.x - q.lw / 2, q.y + q.targa, q.x + q.lw / 2, q.y + q.targa + altaTarga(q.tipo, q.righe ? 2 : 1, s)]
  for (const a of v) {
    const t = targa(a), chi = `${dove} ${a.a.chiave}`
    assert.ok(t[0] >= 0 && t[2] <= p.W && t[3] <= p.H, `${chi} fuori`)
    assert.ok(!a.righe || (a.righe.righe.length === 2 && !a.a.piccolo && !a.a.bot), `${chi} righe`)
    assert.ok(a.righe || a.a.piccolo || a.a.bot || a.lw >= Math.min(a.intera, 90 * s), `${chi} ${a.lw} ${a.intera}`)
    for (const b of v) if (b !== a) {
      const altro = `${chi} su ${b.a.chiave}`
      if (Math.abs(a.x - b.x) > 46 * s || a.tipo !== 'terra' || b.tipo !== 'terra') assert.ok(!tocca(t, targa(b)), altro)
      // La testa e il busto: 60 dei 66 punti del gatto, larghi 32 (un gattino 24 su 36).
      const [m, su] = b.tipo === 'terra' ? [12, 36] : [16, 60]
      if (a.tipo !== 'terra' && b.tipo !== 'sedia') assert.ok(!tocca(t, [b.x - m * s, b.y - su * s, b.x + m * s, b.y]), `${altro}: gatto`)
      if (a.tipo !== 'terra' && (b.tipo === 'banco' || b.tipo === 'tavola')) { const w = (b.tipo === 'tavola' ? 62 : 43) * s; assert.ok(!tocca(t, [b.x - w, b.y, b.x + w, b.terra]), `${altro}: tavolo`) }
      if (a.tipo !== 'terra' && b.dw) assert.ok(!tocca(t, [b.x + b.dx - b.dw / 2, b.y - (b.tipo === 'tavola' ? 156 : 146) * s, b.x + b.dx + b.dw / 2, b.y - 80 * s]), `${altro}: domanda`)
    }
    if (a.tipo !== 'terra') for (const c of p.cartelli) assert.ok(!tocca(t, [c.x, c.y, c.x + c.w, c.y + 20 * s]), `${chi}: cartello ${c.g.id}`)
  }
}

test('nameplates of one or two lines never touch each other, a cat, a desk, a sign or a question', () => {
  const casi: [string, (i: number) => string][] = [['misti', i => TITOLI[(i * 5) % TITOLI.length]], ['lunghi', () => TITOLI[7]], ['cinesi', () => TITOLI[1]]]
  for (const prima of NOMI_SCENE) for (const [nome, gruppi] of Object.entries(sale())) for (const W of [330, 380, 476, 620, 900, 1200, 1920]) for (const [quali, scelta] of casi) {
    controlla(disponi({ gruppi, W, alt: 760, prima, misura: conTitoli(scelta) }), `${prima} ${nome} ${W} ${quali}`)
  }
})

test('with room a title up to 52 columns is whole on two lines, a short one stays on one, and the nameplate is narrower than before', () => {
  for (const W of [380, 1200]) for (const t of TITOLI) {
    const p = disponi({ gruppi: sale().sola, W, alt: 760, misura: conTitoli(() => t) }), q: any = p.posti.get('s0'), f = 0.6 + 0.4 * p.s
    assert.ok(q.lw <= 172 * f + 20 && q.lw < 230 * p.s, `${t} ${q.lw}`)
    assert.equal(Boolean(q.righe), largoDi(1)(t) > 14.8, t)
    const colonne = [...t].reduce((n, c) => n + (c.codePointAt(0)! > 0x2e80 ? 2 : 1), 0)
    if (q.righe && colonne <= 52) assert.equal(q.righe.tronco, false, `${t} ${W}`)
    if (colonne > 60) assert.equal(q.righe.tronco, true, `${t} ${W}`)
  }
})

/** The signs measured by the hall itself, with letters of a known width. `insegne`: the title of each group. */
const conInsegne = (insegne: Record<string, string>, lingua = 'zh-CN') => {
  const metro = { font: '', measureText: (t: string) => ({ width: largoDi(parseFloat(metro.font.split(' ')[1]))(t) }) }
  const g: any = Object.assign(Object.create(Gilda.prototype), { T: testo(lingua) })
  const teatro: any = Object.assign(Object.create(Teatro.prototype), { metro, misure: new Map(), titoli: new Map(), stileCartello: { fontFamily: 'x', getPropertyValue: () => 'x' }, cartello: (x: any, n: number, f: any) => g.cartello({ ...x, nome: insegne[x.id] }, n, f) })
  return (x: any, n: number, s: number) => teatro.misuraCartello(x, n, s)
}
const altoCartello = (c: any, s: number) => (c.righe ? 34 : 20) * s
/** A sign stays on the floor, over its own squad, and off every other sign, cat, desk, icon, nameplate and question. */
const controllaCartelli = (p: any, dove: string) => {
  const s = p.s, tocca = (a: number[], b: number[]) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 0.5 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 0.5
  const quadri = p.cartelli.map((c: any) => [c.x, c.y, c.x + c.w, c.y + altoCartello(c, s)])
  p.cartelli.forEach((c: any, i: number) => {
    const r = quadri[i], chi = `${dove} ${c.g.id}`
    assert.ok(r[0] >= 3.9 && r[2] <= p.W - 3.9, chi + ' outside')
    for (let j = 0; j < i; j++) assert.ok(!tocca(r, quadri[j]), `${chi} on the sign of ${p.cartelli[j].g.id}`)
    for (const q of p.posti.values()) {
      const [m, su] = q.tipo === 'terra' ? [12, 40] : [16, q.tipo === 'sedia' ? 60 : 66]
      assert.ok(!tocca(r, [q.x - m * s, q.y - su * s, q.x + m * s, q.y]), `${chi} on the cat ${q.a.chiave}`)
      if (q.tipo === 'banco' || q.tipo === 'tavola') assert.ok(!tocca(r, [q.x - (q.tipo === 'tavola' ? 62 : 43) * s, q.y, q.x + (q.tipo === 'tavola' ? 62 : 43) * s, q.terra]), `${chi} on the desk of ${q.a.chiave}`)
      assert.ok(!tocca(r, [q.x - q.lw / 2, q.y + q.targa, q.x + q.lw / 2, q.y + q.targa + altaTarga(q.tipo, q.righe ? 2 : 1, s)]), `${chi} on the nameplate of ${q.a.chiave}`)
      if (q.dw) assert.ok(!tocca(r, [q.x + q.dx - q.dw / 2, q.y - 140 * s, q.x + q.dx + q.dw / 2, q.y - 80 * s]), `${chi} on the question of ${q.a.chiave}`)
    }
// The leader is not always in the middle of its squad: the sign is over the squad, wherever the leader sits.
    const suoi = [c.g.capo, ...c.g.attori].map((a: any) => a && p.posti.get(a.chiave)).filter((q: any) => q && q.tipo !== 'sedia').map((q: any) => q.x), x = c.x + c.w / 2
    assert.ok(x > Math.min(...suoi) - 60 * s && x < Math.max(...suoi) + 60 * s, chi + ' away from its squad')
  })
}
const soli = (...stati: string[]) => stati.map((stato, i) => ({ id: 'g' + i, nome: 'P', capo: persona('capo' + i, stato), attori: [] as any[] }))
const PANNELLO = 'tide-charts-panel'

test('two small squads side by side: a title of 17 letters with its count is whole, next to a short one', () => {
  for (const lingua of ['zh-CN', 'en']) for (const nomi of [{ g0: 'lantern_notes', g1: PANNELLO }, { g0: PANNELLO, g1: '主聊天' }, { g0: '主聊天', g1: PANNELLO }]) for (const W of [420, 440, 480, 560, 620, 900]) {
    const p: any = disponi({ gruppi: soli('lavoro', 'lavoro'), W, alt: 300, misura: () => 60, misuraCartello: conInsegne(nomi, lingua) }), dove = `${lingua} ${W} ${Object.values(nomi)}`
    controllaCartelli(p, dove)
    assert.deepEqual(p.cartelli.map((c: any) => c.fila), [0, 0], dove + ': side by side')
    for (const c of p.cartelli) assert.deepEqual([Boolean(c.righe), c.tronco], [false, false], `${dove}: ${c.g.id} ${c.w}`)
  }
})

test('a sign takes what its neighbour leaves, moves only when it must, and goes on two lines before it loses a letter', () => {
  const uno = (nomi: Record<string, string>, W = 420, n = Object.keys(nomi).length) => { const p: any = disponi({ gruppi: soli(...Array(n).fill('lavoro')), W, alt: 300, misura: () => 60, misuraCartello: conInsegne(nomi) }); assert.ok(p.cartelli.every((c: any) => c.fila === 0), 'side by side'); controllaCartelli(p, W + ' ' + Object.values(nomi)); return p }
  const centro = (p: any, i: number) => { const c = p.cartelli.find((c: any) => c.g.id === 'g' + i); return Math.abs(c.x + c.w / 2 - p.posti.get('capo' + i).x) }
  // Both short: each one in the middle of its squad.
  const corti = uno({ g0: '主聊天', g1: 'tide' })
  assert.ok(centro(corti, 0) < 1 && centro(corti, 1) < 1)
  // Long on both sides, and three in a row: whole, on two lines.
  for (const [nomi, W] of [[{ g0: '为潮汐图表增加深色模式配色方案', g1: '核对北极星目录里的重复项与缺页' }, 420], [{ g0: 'Redraw the tide chart legend', g1: 'Move the lighthouse archives' }, 420], [{ g0: 'Redraw the tide chart legend', g1: '整理潮汐观测站记录与照片', g2: 'Move the lighthouse archives' }, 700]] as [Record<string, string>, number][]) {
    const p = uno(nomi, W)
    assert.ok(p.cartelli.some((c: any) => c.righe), JSON.stringify(nomi))
    for (const c of p.cartelli) assert.equal(c.tronco, false, `${nomi[c.g.id]} ${c.w}`)
  }
  // Longer than two lines can hold: cut at the end of the second one, with most of it still there.
  const lungo = 'Redraw every tide chart for small touch screens before the autumn release', p = uno({ g0: lungo, g1: lungo })
  for (const c of p.cartelli) { assert.equal(c.tronco, true); assert.ok(c.righe.righe[0].length >= 10, c.righe.righe[0]); assert.ok(c.w >= 120) }
  // The same title alone in a wide hall is on one line.
  assert.deepEqual(uno({ g0: lungo }, 1200).cartelli.map((c: any) => [Boolean(c.righe), c.tronco]), [[false, false]])
})

test('no sign ever touches anything, in halls of any shape, with titles of any length', () => {
  for (const prima of NOMI_SCENE) for (const [nome, gruppi] of Object.entries(sale())) for (const W of [330, 420, 620, 900, 1200, 1920]) for (const passo of [1, 5]) {
    const nomi = Object.fromEntries(gruppi.map((g, i) => [g.id, TITOLI[(i * passo) % TITOLI.length]])), dove = `${prima} ${nome} ${W} ${passo}`
    const p: any = disponi({ gruppi, W, alt: 760, prima, misura: conTitoli(i => TITOLI[(i * 5) % TITOLI.length]), misuraCartello: conInsegne(nomi) })
    controlla(p, dove)
    controllaCartelli(p, dove)
  }
})

test('a count that comes and goes moves no sign', () => {
  const nomi = { g0: 'Redraw the tide chart legend', g1: PANNELLO }
  for (const W of [420, 900]) {
    const come = (...stati: string[]) => disponi({ gruppi: soli(...stati), W, alt: 300, misura: () => 60, misuraCartello: conInsegne(nomi) }).cartelli.map((c: any) => [c.g.id, c.x, c.y, c.w, c.righe?.righe])
    assert.deepEqual(come('finito', 'finito'), come('lavoro', 'finito'))
    assert.deepEqual(come('lavoro', 'lavoro'), come('lavoro', 'finito'))
  }
})

test('a bot and a kitten keep one line whatever the name', () => {
  const gruppi: any = sale().squadra
  gruppi[0].capo = { ...gruppi[0].capo, bot: true }
  const p = disponi({ gruppi, W: 1200, alt: 760, misura: conTitoli(() => TITOLI[7]) })
  assert.equal(p.posti.get('a')!.righe, undefined)
  for (const [k, q] of p.posti) if (k.startsWith('sub:')) assert.equal(q.righe, undefined)
  assert.ok(p.posti.get('a0')!.righe)
})

test('time that goes by moves nothing: same seats, same nameplates, same lines, in both languages', () => {
  const S = 1000, M = 60 * S, O = 60 * M, durate = [5 * S, 15 * S, 59 * S, M, 9 * M, 10 * M, 59 * M, O, 9 * O, 10 * O, 23 * O, 24 * O, 12 * 24 * O]
  const modelli = ['claude-sonnet-5-6', 'gpt-6.3-astra', 'gemini-flash', 'claude-opus-5-6']
  for (const lingua of ['en', 'zh-CN']) for (const [nome, sala] of Object.entries(sale())) for (const W of [380, 1200]) {
    const g: any = Object.assign(Object.create(Gilda.prototype), { T: testo(lingua), s: { richieste: [] }, foto: new Map(), attori: new Map() })
    // The real measuring of the hall, with letters of a known width.
    const metro = { font: '', measureText: (t: string) => ({ width: largoDi(parseFloat(metro.font.split(' ')[1]))(t) }) }
    const teatro: any = Object.assign(Object.create(Teatro.prototype), { targa: (a: any) => g.targa(a), metro, lettere: 'x', misure: new Map(), titoli: new Map() })
    let n = 0
    const veste = (a: any) => a && { ...a, nome: 'x', titolo: TITOLI[(n * 5) % TITOLI.length], modello: modelli[n++ % 4], piccoli: a.piccoli.map((k: any) => ({ ...k, breve: 'Explore' })) }
    const gruppi: any[] = sala.map((q: any) => ({ ...q, capo: veste(q.capo), attori: q.attori.map(veste) }))
    const foto = (dopo: number) => {
      // Not everybody started together: each one is at another point of the list.
      let i = 0
      const ora = (a: any) => a && { ...a, da: Date.now() - durate[(i++ * 3 + dopo) % durate.length] - 300 }
      const p: any = disponi({ gruppi: gruppi.map(q => ({ ...q, capo: ora(q.capo), attori: q.attori.map(ora) })), W, alt: 760, misura: (a: any, s: number, tipo: string) => teatro.misura(a, s, tipo) })
      return { s: p.s, H: p.H, posti: [...p.posti].map(([k, q]: any) => [k, q.x, q.y, q.lw, q.lm, q.righe?.righe]) }
    }
    const prima = foto(0)
    for (let dopo = 1; dopo < durate.length; dopo++) assert.deepEqual(foto(dopo), prima, `${lingua} ${nome} ${W} +${dopo}`)
  }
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

/* Background tasks: a chat's running commands, as small cats by the chat that started them. */
const compito = (id: string, x: Campi = {}) => ({ id, tipo: 'comando', stato: 'lavoro', nome: 'Task ' + id, modello: '', da: ADESSO - 3 * MIN, ...x })
const sotto = (id: string, x: Campi = {}) => ({ id, tipo: 'agente', stato: 'lavoro', nome: 'Helper ' + id, modello: 'claude-sonnet-5-6', da: ADESSO - 5 * MIN, ...x })

test('every running background command is a small cat by its chat, with a mark and a word that tell it from a sub-agent', t => {
  t.mock.timers.enable({ apis: ['Date'], now: ADESSO })
  for (const [lingua, compiti, uno, tre] of [['en', 'Background tasks', 'Background task', '3 background tasks running'], ['zh-CN', '后台任务', '后台任务', '3 个后台任务运行中']] as const) {
    const r = sala([{ t: 'x', stato: 'al lavoro', aiutanti: [compito('b'), sotto('s'), compito('a', { da: ADESSO - 9 * MIN }), compito('n', { nome: '' })] }])
    const g = vista(lingua, { attori: new Map([['x', r.di('x')]]) }), x = g.conPiccoli(r.vista.gruppi.find((q: any) => q.capo?.chiave === 'x')).capo
    assert.deepEqual(x.piccoli.map((k: any) => [k.nome, Boolean(k.comando), k.stato]), [['Task a', true, 'lavoro'], ['Helper s', false, 'lavoro'], ['Task b', true, 'lavoro'], [uno, true, 'lavoro']])
    const [a, s] = x.piccoli.map((k: any) => g.targa(k))
    assert.ok(a.html.includes('g-compito') && !s.html.includes('g-compito'))
    assert.deepEqual(a.dice.split('\n'), ['Task a', uno + ' · x', testo(lingua).stati.lavoro + ' · ' + testo(lingua).durata(9 * MIN)])
    assert.ok(!s.dice.includes(uno))
    // The paw, the tooltip and the details agree with the hall.
    const targa = g.targa(x)
    assert.ok(targa.html.includes('<i class="g-zampe">4</i>'), targa.html)
    assert.ok(targa.dice.includes(tre) && targa.dice.includes(testo(lingua).libro.subConta(1)), targa.dice)
    const c = Object.assign(g, { q: r.q, s: { richieste: [] } }).contorno(x)
    assert.deepEqual([c.sub.map((k: any) => k.cosa), c.compiti.map((k: any) => [k.cosa, k.da])], [['Helper s'], [['Task b', ADESSO - 3 * MIN], ['Task a', ADESSO - 9 * MIN], [uno, ADESSO - 3 * MIN]]])
    assert.equal(testo(lingua).libro.comandi, compiti)
  }
})

test('a table of words says each thing once: a key written twice would silently take the place of the first', async () => {
  const righe = (await readFile(new URL('../panel/gilda/testi.js', import.meta.url), 'utf8')).split('\n')
  const dentro = (da: number) => righe.slice(da, righe.findIndex((r, i) => i > da && /^    }/.test(r))).join('\n')
  const libri = righe.flatMap((r, i) => /^    libro: \{/.test(r) ? [dentro(i + 1)] : [])
  assert.equal(libri.length, 2)
  for (const l of libri) { const chiavi = [...l.matchAll(/(?:^|, |^ +)([a-zA-Z]+): /gm)].map(m => m[1]); assert.deepEqual(chiavi, [...new Set(chiavi)]) }
})

test('of helpers that are not drawn the paw, the tooltip and the details still give the true number', () => {
  const aiutanti = [...Array.from({ length: 20 }, (_, i) => sotto('s' + i)), ...Array.from({ length: 4 }, (_, i) => compito('c' + i))]
  const r = sala([{ t: 'x', stato: 'al lavoro', aiutanti, altri: { agenti: 0, comandi: 6 } }]), g = vista('en', { attori: new Map([['x', r.di('x')]]), q: r.q })
  const x = g.conPiccoli(r.vista.gruppi.find((q: any) => q.capo?.chiave === 'x')).capo, targa = g.targa(x)
  assert.equal(x.piccoli.length, 24)
  assert.ok(targa.html.includes('<i class="g-zampe">30</i>'))
  assert.ok(targa.dice.includes('20 sub-agents running') && targa.dice.includes('10 background tasks running'), targa.dice)
  assert.deepEqual(g.contorno(x).altri, { agenti: 0, comandi: 6 })
})

test('a background command starts no squad: whoever has only those stays where it was, beside the others', () => {
  const prova = (aiutanti: Campi[]) => sala([{ t: 'a', stato: 'al lavoro' }, { t: 'x', stato: 'al lavoro', aiutanti }, { t: 'z', stato: 'al lavoro' }]).vista.gruppi.map((g: any) => [g.id, g.attori.map((a: any) => a.chiave)])
  assert.deepEqual(prova([compito('c')]), prova([]))
})

/** The order of the seats: the squads as they come, and of everybody who is in front, behind, left or right of whom in the same squad. */
const ordineDi = (p: any) => {
  const grandi = [...p.posti.values()].filter((q: any) => !q.a.piccolo), file = new Map<any, any[]>()
  for (const q of grandi) file.set(q.g.id, [...(file.get(q.g.id) || []), q])
  return [...file].map(([id, v]) => {
    // Desks of one row differ by a few pixels, those of two rows by much more.
    const righe: any[][] = []
    for (const q of v.sort((a, b) => a.terra - b.terra)) (righe.length && q.terra - righe.at(-1)![0].terra < 45 * p.s ? righe.at(-1)! : righe[righe.push([]) - 1]).push(q)
    return [id, righe.map(r => r.sort((a, b) => a.x - b.x).map(q => q.a.chiave + q.tipo))]
  }).sort()
}
/** The same hall with background tasks for some of those at work: how many, `quanti` says. */
const conCompiti = (gruppi: any[], quanti: (n: number) => number, fresco = false) => {
  let n = 0
  const da = (a: any) => { const k = a && a.stato !== 'riposo' ? quanti(n++) : 0; return k ? { ...a, piccoli: [...a.piccoli, ...Array.from({ length: k }, (_, i) => ({ chiave: `sub:${a.chiave}:c${i}`, padre: a.chiave, piccolo: true, comando: true, fresco, stato: 'lavoro', seme: a.seme + i * 31 }))] } : a }
  return gruppi.map(g => ({ ...g, capo: da(g.capo), attori: g.attori.map(da) }))
}

test('background tasks that start or end give nobody another seat, at any width, and their kittens sit apart from each other', () => {
  const sala600 = { ...sale(), bot: [{ id: 'b', nome: 'Bots', capo: null, attori: Array.from({ length: 6 }, (_, i) => persona('bot' + i, i < 3 ? 'lavoro' : 'finito')) }] }
  const modi: Record<string, (n: number) => number> = { uno: n => Number(n === 1), sei: n => n % 5 === 2 ? 6 : 0, tutti: n => 1 + n % 3, folla: n => n === 0 ? 24 : 0 }
  for (const [nome, gruppi] of Object.entries(sala600)) for (const W of [330, 476, 900, 1290, 1920]) {
    const prima = disponi({ gruppi, W, alt: 760 }), era = ordineDi(prima)
    for (const [modo, quanti] of Object.entries(modi)) {
      const con = conCompiti(gruppi, quanti, modo === 'uno'), p = disponi({ gruppi: con, W, alt: 760 }), dove = `${nome} ${W} ${modo}`
      assert.deepEqual(ordineDi(p), era, dove)
      // One that has just started changes nobody's size either.
      if (modo === 'uno') assert.equal(p.s, prima.s, dove)
      const v = [...p.posti.values()] as any[], attesi = con.flatMap(g => [g.capo, ...g.attori]).filter(Boolean).flatMap((a: any) => [a.chiave, ...a.piccoli.map((k: any) => k.chiave)])
      assert.deepEqual([...p.posti.keys()].sort(), attesi.sort(), dove)
      for (const a of v) assert.ok(a.x > 14 && a.x < W - 14 && a.y > 60 && a.y + a.targa < p.H - 14, `${dove} ${a.a.chiave} ${a.x} ${a.y} ${p.H}`)
      for (let i = 0; i < v.length; i++) for (let j = i + 1; j < v.length; j++) assert.ok(Math.abs(v[i].x - v[j].x) > 36 * p.s || Math.abs(v[i].y - v[j].y) > 30 * p.s, `${dove} ${v[i].a.chiave} ${v[j].a.chiave} ${(v[i].x - v[j].x) / p.s} ${(v[i].y - v[j].y) / p.s}`)
      // Each circle holds its own kittens and nobody else's, below the desk of whoever started them.
      for (const c of p.cerchi as any[]) for (const q of v) if (q.a.piccolo) {
        const dentro = Math.abs(q.x - c.x) < c.w / 2 && Math.abs(q.y - c.y) < c.h / 2
        if (q.a.padre === c.di) assert.ok(Math.abs(q.x - c.x) <= c.w / 2 && q.y > p.posti.get(c.di)!.terra && q.y <= c.y + c.h / 2 + 4, `${dove} ${q.a.chiave}`)
        else assert.ok(!dentro, `${dove} ${q.a.chiave} in ${c.di}`)
      }
    }
  }
})

test('a background command changes the size of the hall only once it has run for a minute', t => {
  t.mock.timers.enable({ apis: ['Date'], now: ADESSO })
  const fresco = (da: number | null) => { const r = sala([{ t: 'x', stato: 'al lavoro', capo: 'home0', aiutanti: [compito('c', { da }), sotto('s', { da })] }]); return vista('en').conPiccoli(r.vista.gruppi[0]).attori[0].piccoli.map((k: any) => k.fresco) }
  assert.deepEqual([fresco(ADESSO - MIN + 1), fresco(ADESSO - MIN), fresco(null)], [[true, false], [false, false], [false, false]], 'a start nobody knows is an old one')
})

test('who rests with a background task still running stays at a desk with it, not in an armchair without', () => {
  const capo = persona('b1', 'riposo'), con = conCompiti([{ id: 'b', nome: 'Bots', capo: null, attori: [persona('b0')] }], () => 2)[0].attori[0].piccoli
  const p = disponi({ gruppi: [{ id: 'b', nome: 'Bots', capo: null, attori: [{ ...capo, piccoli: con }, persona('b2', 'riposo')] }] as any, W: 900, alt: 760 })
  assert.deepEqual(['b1', 'b2'].map(k => p.posti.get(k)!.tipo), ['banco', 'sedia'])
  assert.equal([...p.posti.values()].filter((q: any) => q.tipo === 'terra').length, 2)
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

/* The answers as the person sees them: the real views on the smallest page that can hold them. */
class Nodo {
  figli: any[] = []; parentNode: any = null; attributi: Record<string, string> = {}; ascolta: Record<string, (e: any) => void> = {}
  testo = ''; hidden = false; disabled = false; value = ''; type = ''; title = ''; lang = ''; scrollHeight = 0; clientHeight = 0; offsetWidth = 0
  style: any = { setProperty() {} }
  constructor(public tag: string) {}
  get dataset() { return Object.fromEntries(Object.entries(this.attributi).filter(([k]) => k.startsWith('data-')).map(([k, v]) => [k.slice(5), v])) }
  get className() { return this.attributi.class || '' }
  set className(v: string) { this.attributi.class = v }
  get classList() {
    const usa = (f: (s: Set<string>) => void) => { const s = new Set(this.className.split(' ').filter(Boolean)); f(s); this.className = [...s].join(' ') }
    return { add: (k: string) => usa(s => s.add(k)), remove: (k: string) => usa(s => s.delete(k)), toggle: (k: string, si: boolean) => usa(s => { si ? s.add(k) : s.delete(k) }) }
  }
  get textContent(): string { return this.testo + this.figli.map(f => typeof f === 'string' ? f : f.textContent).join('') }
  set textContent(v: string) { this.figli = []; this.testo = v }
  get children() { return this.figli.filter(f => typeof f !== 'string') }
  get firstChild() { return this.figli[0] }
  setAttribute(k: string, v: string) { this.attributi[k] = String(v) }
  getAttribute(k: string) { return this.attributi[k] ?? null }
  addEventListener(k: string, f: (e: any) => void) { this.ascolta[k] = f }
  append(...n: any[]) { for (const x of n) { if (typeof x !== 'string') { x.remove(); x.parentNode = this } this.figli.push(x) } }
  replaceChildren(...n: any[]) { for (const f of this.children) f.parentNode = null; this.figli = []; this.testo = ''; this.append(...n) }
  remove() { if (this.parentNode) this.parentNode.figli = this.parentNode.figli.filter((x: any) => x !== this); this.parentNode = null }
  contains(n: any): boolean { return n === this || this.children.some(f => f.contains(n)) }
  focus() {}
  tutti(): Nodo[] { return this.children.flatMap(f => [f, ...f.tutti()]) }
  querySelectorAll(s: string) {
    const [, classi, k, , v] = /^((?:\.[\w-]+)*)(?:\[([\w-]+)(="(.*)")?\])?$/.exec(s)!
    return this.tutti().filter(n => classi.split('.').filter(Boolean).every(c => n.className.split(' ').includes(c)) && (!k || (v === undefined ? k in n.attributi : n.attributi[k] === v)))
  }
  querySelector(s: string) { return this.querySelectorAll(s)[0] ?? null }
  closest() { return null }
}
const pagina = (t: any) => {
  const g = globalThis as any, prima = Object.fromEntries(['document', 'ResizeObserver'].map(k => [k, Object.getOwnPropertyDescriptor(g, k)]))
  Object.assign(g, { document: { activeElement: null, createElement: (x: string) => new Nodo(x), createElementNS: (_: string, x: string) => new Nodo(x) }, ResizeObserver: class { observe() {} } })
  t.after(() => { for (const [k, d] of Object.entries(prima)) d ? Object.defineProperty(g, k, d as any) : delete g[k] })
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 1e9 })
}
const tasto = (v: any, k: string) => v.el.querySelector(`[data-k="${k}"]`)
const giro = async () => { for (let i = 0; i < 12; i++) await new Promise(si => setImmediate(si)) }
const premi = async (v: any, k: string) => { const b = tasto(v, k); assert.ok(b, 'no button ' + k + ' in: ' + v.el.textContent); b.ascolta.click({}); await giro() }
const scrive = (v: any, testo: string) => { const a = tasto(v, 'testo'); a.value = testo; a.ascolta.input({}) }
/** A Guild without its hall: `cli` answers for Orca, `scelta` for the worker's choices, `colombe` are the doves that left. */
function ufficio(richieste: any[], { invia, scelta }: { invia?: (x: any) => Promise<any>; scelta?: (x: any) => Promise<any> }) {
  const colombe: string[] = []
  const g: any = Object.assign(Object.create(Gilda.prototype), {
    s: { richieste }, T: testo('en'), attori: new Map(richieste.map(r => [r.chiave, { sessione: r.sessione, risponde: true }])), carica: async () => {},
    teatro: { posta: (k: string) => colombe.push(k) }, api: { plugin: { request: (nome: string, x: any) => nome === 'gilda.invia' ? invia!(x) : nome === 'gilda.consegne' ? Promise.resolve([]) : scelta!(x) } }
  })
  const azioni = { rispondi: (x: any) => g.rispondi(x), invia: (x: any) => g.invia(x), apri() {} }
  return { g, colombe, azioni, vista: () => new Risposta(azioni) as any }
}
const messaggio = (nome: string) => ({ id: 'attesa:' + nome, tipo: 'attesa', modo: 'messaggio', chi: 'Vela', chiave: 'Vela', sessione: id, da: 5, quesiti: [], titolo: 'Go on?', apri: { terminale: 't' } })
const quesito = (nome: string, campi: Campi = {}) => ({ id: 'item:' + nome, tipo: 'item', modo: 'scelta', chi: 'Vela', chiave: 'bot', sessione: null, da: 5, titolo: 'Which?', apri: { terminale: 't' },
  item: { uid: 'b1:i', evento: 'e', numero: 5, q: [0] }, quesiti: [{ testo: 'Which?', multi: false, consigliata: null, opzioni: [{ etichetta: 'Wide', dettaglio: '' }, { etichetta: 'Normal', dettaglio: '' }] }], ...campi })
const veroWorker = async (spedisci: (testo: string) => any) => {
  const w = worker(async args => args[1] === 'list' ? { agents: [chat] } : args[1] === 'send' ? spedisci(args[3]) : {})
  await w.extra()
  return w
}

test('the details list the background tasks under their own title with their time, and count those not listed', t => {
  pagina(t)
  const libro: any = new Libro(new Nodo('div') as any, {}), ora = Date.now(), T = testo('en')
  const compiti = Array.from({ length: 8 }, (_, i) => ({ cosa: 'Task ' + i, da: ora - 9 * MIN }))
  libro.elenchi({ sub: 0 }, { sub: [{ cosa: 'Helper', modello: 'claude-opus-5-6', da: ora - 5 * MIN }], compiti, altri: { agenti: 0, comandi: 3 } }, ora, T)
  assert.equal(libro.sub.el.textContent, 'Sub-agentsHelperOpus 5.6 · 5m')
  assert.equal(libro.compiti.el.textContent, 'Background tasks' + [0, 1, 2, 3, 4, 5].map(i => `Task ${i}9m`).join('') + '5 more')
  assert.equal(libro.compiti.el.hidden, false)
  libro.elenchi({ sub: 0 }, { sub: [], compiti: [], altri: { agenti: 0, comandi: 0 } }, ora, T)
  assert.deepEqual([libro.sub.el.hidden, libro.compiti.el.hidden], [true, true])
})

test('Answer again sends the new text, and what the page calls sent was really sent', async t => {
  pagina(t)
  const partiti: string[] = [], w = await veroWorker(x => { partiti.push(x); return {} }), r = messaggio('again'), u = ufficio([r], { invia: w.invia }), v = u.vista()
  v.mostra(r, 'en')
  t.mock.timers.tick(500)
  scrive(v, 'first answer')
  await premi(v, 'manda')
  assert.match(v.el.textContent, /Sent.*first answer/)
  assert.equal(tasto(v, 'rifai'), null)
  t.mock.timers.tick(61000)
  v.mostra(r, 'en')
  await premi(v, 'rifai')
  scrive(v, 'second, corrected answer')
  await premi(v, 'manda')
  assert.deepEqual(partiti, ['first answer', 'second, corrected answer'])
  assert.match(v.el.textContent, /Sent.*second, corrected answer/)
  assert.equal(u.colombe.length, 2)
})

test('a wait answered from another window shows that answer, keeps the text just written and sends it only on Answer again', async t => {
  pagina(t)
  const partiti: string[] = [], w = await veroWorker(x => { partiti.push(x); return {} }), r = messaggio('window'), u = ufficio([r], { invia: w.invia }), v = u.vista()
  await u.g.rispondi({ richiesta: r, testo: 'from the other window' })
  v.mostra(r, 'en')
  t.mock.timers.tick(500)
  scrive(v, 'mine')
  await premi(v, 'manda')
  assert.match(v.el.textContent, /from the other window/)
  assert.match(v.el.textContent, /was not sent/)
  assert.equal(u.colombe.length, 1)
  await premi(v, 'rifai')
  assert.equal(tasto(v, 'testo').value, 'mine')
  await premi(v, 'manda')
  assert.deepEqual(partiti, ['from the other window', 'mine'])
  assert.equal(u.colombe.length, 2)
})

test('an option sent before is the one shown, without a dove, and an item never offers Answer again', async t => {
  pagina(t)
  const r = quesito('before'), u = ufficio([r], { scelta: async () => ({ stato: 'inviata', o: 0, quando: 1e9, gia: true }) }), v = u.vista()
  v.mostra(r, 'en')
  t.mock.timers.tick(500)
  await premi(v, 'o:1')
  assert.match(v.el.textContent, /Wide/)
  assert.doesNotMatch(v.corpo.textContent, /Normal/)
  assert.match(v.el.textContent, /was not sent/)
  assert.deepEqual(u.colombe, [])
  t.mock.timers.tick(61000)
  v.mostra(r, 'en')
  assert.equal(tasto(v, 'rifai'), null)
  assert.ok(tasto(v, 'chat'))
  // The very same option was sent, though not now: it is simply sent.
  const s = quesito('same'), z = ufficio([s], { scelta: async () => ({ stato: 'inviata', o: 0, gia: true }) }), vs = z.vista()
  vs.mostra(s, 'en')
  t.mock.timers.tick(500)
  await premi(vs, 'o:0')
  assert.match(vs.corpo.textContent, /^SentWide/)
  assert.deepEqual(z.colombe, [])
  t.mock.timers.tick(61000)
  vs.mostra(s, 'en')
  assert.equal(tasto(vs, 'rifai'), null)
})

test('a question answered before the panel opened shows the option that was sent, from the worker\'s own memory', t => {
  pagina(t)
  const domanda = { chiede: 'Which?', evento: 'ev', domande: [
    { chiede: 'A', opzioni: [{ etichetta: 'Wide' }, { etichetta: 'Normal' }] },
    { chiede: 'B', multi: true, opzioni: [{ etichetta: 'Map' }, { etichetta: 'Log' }, { etichetta: 'Thumbs' }] },
    { chiede: 'C', opzioni: [{ etichetta: 'Yes' }] }
  ] }
  const b = { ...bot, item: [{ uid: 'i', numero: 5, titolo: 'Pick a lens', domanda, stato: 'needs_you' }] }
  const leggi = (scelte: Campi) => scena(quadro([avatar], { bot: [b], coda: { diTutti: true }, scelte })).richieste[0]
  const r = leggi({ 'b1:i:ev:0': { o: 0, quando: 700 }, 'b1:i:ev:1:2': { o: 2, quando: 800 }, 'b1:i:old:2': { o: 0, quando: 1 }, 'b1:i:ev:2': { o: 7, quando: 1 } })
  assert.deepEqual(r.inviate, { 0: { scelte: [0], quando: 700 }, 1: { scelte: [2], quando: 800 } })
  const v = ufficio([r], {}).vista()
  v.mostra(r, 'en')
  assert.match(v.corpo.textContent, /^SentWide/)
  // Several options can be chosen: the sent one is marked and stays out, the others can still go.
  v.b.passo = 1
  v.disegna()
  assert.equal(tasto(v, 'o:2').getAttribute('aria-checked'), 'true')
  assert.equal(tasto(v, 'o:2').getAttribute('aria-disabled'), 'true')
  t.mock.timers.tick(500)
  tasto(v, 'o:2').ascolta.click({})
  tasto(v, 'o:0').ascolta.click({})
  assert.deepEqual([...v.b.scelte.get(1)], [0])
  v.b.passo = 2
  v.disegna()
  assert.ok(tasto(v, 'o:0') && !v.b.esiti.has(2))
  // Sent from the Queue while this page was open.
  const w = leggi({}), dopo = leggi({ 'b1:i:ev:0': { o: 1, quando: 900 } })
  v.b.passo = 0
  v.b.esiti.clear()
  v.mostra(w, 'en')
  assert.ok(tasto(v, 'o:0'))
  v.mostra(dopo, 'en')
  assert.match(v.corpo.textContent, /^SentNormal/)
})

test('an unknown outcome is not "not sent": the person says whether it arrived, and only then it goes again', async t => {
  pagina(t)
  let muto = true
  const partiti: string[] = [], w = await veroWorker(x => { partiti.push(x); if (muto) throw new Error('timeout'); return {} })
  const r = messaggio('unknown'), u = ufficio([r], { invia: w.invia }), v = u.vista()
  v.mostra(r, 'en')
  t.mock.timers.tick(500)
  scrive(v, 'hello')
  await premi(v, 'manda')
  assert.match(v.el.textContent, /may have arrived/)
  assert.doesNotMatch(v.el.textContent, /Not sent/)
  assert.deepEqual([tasto(v, 'riprova'), tasto(v, 'manda')], [null, null])
  assert.deepEqual(u.colombe, [])
  // Neither the keyboard nor an old button gets past the question.
  tasto(v, 'testo').ascolta.keydown({ key: 'Enter', ctrlKey: true, preventDefault() {} })
  v.spedisciTesto(0)
  await giro()
  assert.deepEqual(partiti, ['hello'])
  muto = false
  await premi(v, 'rimanda')
  assert.deepEqual(partiti, ['hello', 'hello'])
  assert.match(v.corpo.textContent, /^Senthello/)
  assert.equal(u.colombe.length, 1)
})

test('"It arrived" closes an unknown outcome without sending, and the next answer has its own number', async t => {
  pagina(t)
  let muto = true
  const partiti: string[] = [], w = await veroWorker(x => { partiti.push(x); if (muto) throw new Error('timeout'); return {} })
  const r = messaggio('arrived'), u = ufficio([r], { invia: w.invia }), v = u.vista()
  v.mostra(r, 'en')
  t.mock.timers.tick(500)
  scrive(v, 'hello')
  await premi(v, 'manda')
  await premi(v, 'arrivata')
  assert.match(v.corpo.textContent, /^Senthello/)
  assert.deepEqual(partiti, ['hello'])
  muto = false
  t.mock.timers.tick(61000)
  v.mostra(r, 'en')
  await premi(v, 'rifai')
  scrive(v, 'hello')
  await premi(v, 'manda')
  assert.deepEqual(partiti, ['hello', 'hello'])
  assert.match(v.corpo.textContent, /^Senthello/)
  // The same in the free message box: an unknown outcome keeps its number until it is settled.
  muto = true
  const attore = { chiave: 'Vela', sessione: id }, libera: any = new Risposta(u.azioni, { libera: true, manda: (_: any, x: any) => u.g.invia({ attore, ...x }) })
  libera.mostra({ ...messaggio('free'), tipo: 'messaggio' }, 'en')
  t.mock.timers.tick(500)
  scrive(libera, 'note')
  await premi(libera, 'manda')
  await premi(libera, 'rimanda')
  assert.deepEqual(partiti.slice(2), ['note', 'note'])
  muto = false
  await premi(libera, 'arrivata')
  scrive(libera, 'note')
  await premi(libera, 'manda')
  assert.deepEqual(partiti.slice(2), ['note', 'note', 'note'])
  assert.match(libera.corpo.textContent, /Sent/)
})

test('a request that goes away after an unknown outcome does not claim the text was not sent', async t => {
  pagina(t)
  const w = await veroWorker(() => { throw new Error('timeout') }), r = messaggio('gone'), v = ufficio([r], { invia: w.invia }).vista()
  v.mostra(r, 'en')
  t.mock.timers.tick(500)
  scrive(v, 'hello')
  await premi(v, 'manda')
  v.mostra(r, 'en', { sparita: true })
  assert.doesNotMatch(v.el.textContent, /was not sent/)
  assert.match(v.el.textContent, /may have arrived/)
})

test('a choice the worker or the page lost sight of asks before it goes again', async t => {
  pagina(t)
  const fine: Record<string, () => Promise<any>> = {
    worker: async () => ({ stato: 'errore', motivo: 'Orca did not answer in time. ' + FORSE }),
    page: async () => { throw Object.assign(new Error('timeout'), { code: 'timeout' }) }
  }
  for (const [nome, come] of Object.entries(fine)) {
    let chieste = 0
    const r = quesito('lost-' + nome), v = ufficio([r], { scelta: () => { chieste++; return chieste > 1 ? Promise.resolve({ stato: 'inviata', o: 1 }) : come() } }).vista()
    v.mostra(r, 'en')
    t.mock.timers.tick(500)
    await premi(v, 'o:1')
    assert.match(v.el.textContent, /may have arrived/, nome)
    assert.equal(tasto(v, 'riprova'), null)
    await premi(v, 'o:0')
    assert.equal(chieste, 1)
    await premi(v, 'rimanda')
    assert.equal(chieste, 2)
    assert.match(v.corpo.textContent, /^SentNormal/)
  }
  // A plain no keeps its Try again.
  const r = quesito('no'), v = ufficio([r], { scelta: async () => ({ stato: 'errore', motivo: 'Refused. Nothing was sent.' }) }).vista()
  v.mostra(r, 'en')
  t.mock.timers.tick(500)
  await premi(v, 'o:1')
  assert.match(v.el.textContent, /Not sent/)
  assert.ok(tasto(v, 'riprova'))
})

/** Three options to send together. The worker remembers what went out, as the real one does; `come` says how a send of an option ends, once. */
function trePezzi(nome: string, come: Record<number, 'forse' | 'errore'>) {
  const r = quesito(nome, { quesiti: [{ testo: 'Which?', multi: true, consigliata: null, opzioni: ['Aa', 'Bb', 'Cc'].map(etichetta => ({ etichetta, dettaglio: '' })) }] })
  const chieste: number[] = [], partite = new Set<number>()
  const u = ufficio([r], { scelta: async ({ o }) => {
    if (partite.has(o)) return { stato: 'inviata', o, gia: true }
    chieste.push(o)
    const male = come[o]
    delete come[o]
    if (male) return { stato: 'errore', motivo: male === 'forse' ? 'Orca did not answer in time. ' + FORSE : 'Refused. Nothing was sent.' }
    partite.add(o)
    return { stato: 'inviata', o }
  } })
  return { r, chieste, u, v: u.vista() }
}
const spuntate = (v: any) => [0, 1, 2].filter(i => tasto(v, 'o:' + i)?.getAttribute('aria-checked') === 'true' && !tasto(v, 'o:' + i).getAttribute('aria-disabled'))
const spente = (v: any) => [0, 1, 2].filter(i => tasto(v, 'o:' + i)?.getAttribute('aria-disabled') === 'true')

test('several options, one with an unknown outcome: "It arrived" is about that one, and the others wait for another press', async t => {
  pagina(t)
  const nomi = ['Aa', 'Bb', 'Cc']
  for (const k of [0, 1, 2]) {
    const { r, chieste, v } = trePezzi('arrived-' + k, { [k]: 'forse' }), prima = [0, 1, 2].slice(0, k), dopo = [0, 1, 2].slice(k + 1)
    v.mostra(r, 'en')
    t.mock.timers.tick(500)
    for (const i of [0, 1, 2]) await premi(v, 'o:' + i)
    await premi(v, 'manda')
    assert.deepEqual(chieste, [...prima, k])
    // It says which one is in doubt, which went out and which did not leave.
    const nota = v.corpo.querySelector('.gr-nota.errore').textContent
    assert.match(nota, new RegExp('did not confirm it.*' + nomi[k] + '.*may have arrived'))
    assert.equal(/Not sent yet: (.*?)\./.exec(nota)?.[1] ?? '', dopo.map(i => nomi[i]).join(', '))
    assert.equal(v.corpo.querySelector('.gr-nota.bene')?.textContent ?? '', prima.length ? 'Sent: ' + prima.map(i => nomi[i]).join(', ') : '')
    await premi(v, 'arrivata')
    assert.deepEqual(chieste, [...prima, k], 'nothing leaves by itself')
    if (dopo.length) {
      assert.doesNotMatch(v.corpo.textContent, new RegExp('Sent[^.]*' + nomi[dopo[0]] + '.*pick it up'))
      assert.deepEqual([spuntate(v), spente(v)], [dopo, [...prima, k]])
      // The second click of a double click does not send them either.
      await premi(v, 'manda')
      assert.deepEqual(chieste, [...prima, k])
      t.mock.timers.tick(400)
      await premi(v, 'manda')
    }
    assert.deepEqual(chieste, [0, 1, 2])
    assert.match(v.corpo.textContent, /^SentAa, Bb, Cc/)
  }
})

test('several options, one with an unknown outcome: "Not there, send again" sends it and those left, never the ones that went out', async t => {
  pagina(t)
  for (const k of [0, 1, 2]) {
    const { r, chieste, u, v } = trePezzi('again-' + k, { [k]: 'forse' }), dopo = [0, 1, 2].slice(k + 1)
    const passate: number[][] = [], vera = u.g.rispondi
    u.azioni.rispondi = (x: any) => { passate.push(x.scelte); return vera.call(u.g, x) }
    v.mostra(r, 'en')
    t.mock.timers.tick(500)
    for (const i of [0, 1, 2]) await premi(v, 'o:' + i)
    await premi(v, 'manda')
    await premi(v, 'rimanda')
    assert.deepEqual(passate, [[0, 1, 2], [k, ...dopo]])
    assert.deepEqual(chieste, [...[0, 1, 2].slice(0, k), k, k, ...dopo])
    assert.match(v.corpo.textContent, /^SentAa, Bb, Cc/)
  }
})

test('several options, one refused: what went out is marked, and Try again sends only the rest', async t => {
  pagina(t)
  const nomi = ['Aa', 'Bb', 'Cc']
  for (const k of [0, 1, 2]) {
    const { r, chieste, v } = trePezzi('refused-' + k, { [k]: 'errore' }), prima = [0, 1, 2].slice(0, k), dopo = [0, 1, 2].slice(k + 1)
    v.mostra(r, 'en')
    t.mock.timers.tick(500)
    for (const i of [0, 1, 2]) await premi(v, 'o:' + i)
    await premi(v, 'manda')
    assert.match(v.corpo.querySelector('.gr-nota.errore').textContent, new RegExp('Not sent.*' + nomi[k] + '.*Refused'))
    assert.deepEqual([spuntate(v), spente(v)], [[k, ...dopo], prima])
    await premi(v, k === 1 ? 'manda' : 'riprova')
    assert.deepEqual(chieste, [...prima, k, k, ...dopo])
    assert.match(v.corpo.textContent, /^SentAa, Bb, Cc/)
  }
  // A doubt and then a refusal, in the same batch.
  const { r, chieste, v } = trePezzi('both', { 0: 'forse', 1: 'errore' })
  v.mostra(r, 'en')
  t.mock.timers.tick(500)
  for (const i of [0, 1, 2]) await premi(v, 'o:' + i)
  await premi(v, 'manda')
  await premi(v, 'arrivata')
  t.mock.timers.tick(400)
  await premi(v, 'manda')
  assert.deepEqual(chieste, [0, 1])
  assert.deepEqual([spuntate(v), spente(v)], [[1, 2], [0]])
  await premi(v, 'riprova')
  assert.deepEqual(chieste, [0, 1, 1, 2])
  assert.match(v.corpo.textContent, /^SentAa, Bb, Cc/)
})

test('a doubt about one of several options ends by itself when the worker says that it went out', async t => {
  pagina(t)
  const { r, chieste, u, v } = trePezzi('told', { 0: 'forse' })
  v.mostra(r, 'en')
  t.mock.timers.tick(500)
  await premi(v, 'o:0')
  await premi(v, 'o:2')
  await premi(v, 'manda')
  assert.ok(tasto(v, 'arrivata'))
  u.g.s.richieste = [{ ...r, inviate: { 0: { scelte: [0], quando: 1 } } }]
  v.mostra(u.g.s.richieste[0], 'en')
  assert.equal(tasto(v, 'arrivata'), null)
  assert.deepEqual([spuntate(v), spente(v)], [[2], [0]])
  // The click was on its way to "It arrived": it must not send the other one.
  await premi(v, 'manda')
  assert.deepEqual(chieste, [0])
  t.mock.timers.tick(400)
  await premi(v, 'manda')
  assert.deepEqual(chieste, [0, 2])
})

test('a request that goes away for a moment comes back with its doubt, and with what went out', async t => {
  pagina(t)
  const { r, chieste, v } = trePezzi('blink', { 1: 'forse' }), altra = messaggio('other')
  const b = Object.assign(Object.create(Bacheca.prototype), { richieste: [altra], id: altra.id, visti: new Set([altra.id]), disegna() {} })
  const sparisce = () => { v.mostra(altra, 'en'); b.mostra([altra], { ora: Date.now() }); v.mostra(r, 'en'); t.mock.timers.tick(400) }
  v.mostra(r, 'en')
  t.mock.timers.tick(500)
  for (const i of [0, 1, 2]) await premi(v, 'o:' + i)
  await premi(v, 'manda')
  sparisce()
  assert.ok(tasto(v, 'arrivata'))
  await premi(v, 'arrivata')
  sparisce()
  assert.deepEqual([spuntate(v), spente(v)], [[2], [0, 1]])
  assert.deepEqual(chieste, [0, 1])
})

test('a request that has just appeared, or come back, ignores the click meant for what was there before', async t => {
  pagina(t)
  let chieste = 0
  const r = quesito('sudden'), u = ufficio([r], { scelta: async () => { chieste++; return { stato: 'errore', motivo: 'no' } } }), v = u.vista()
  v.mostra(r, 'en')
  await premi(v, 'o:0')
  assert.equal(chieste, 0)
  t.mock.timers.tick(399)
  await premi(v, 'o:0')
  assert.equal(chieste, 0)
  t.mock.timers.tick(1)
  await premi(v, 'o:0')
  assert.equal(chieste, 1)
  // The board goes away and the same request comes back, now with its Try again.
  v.stacca()
  v.mostra(r, 'en')
  await premi(v, 'riprova')
  assert.equal(chieste, 1)
  // A new reading of the same request does not stop anybody.
  t.mock.timers.tick(400)
  v.mostra(r, 'en')
  await premi(v, 'riprova')
  assert.equal(chieste, 2)
  // Turn on and send sends too.
  let accese = 0
  const s = quesito('off'), z = ufficio([s], { scelta: async () => ({ stato: 'spento' }) }), w = z.vista()
  w.azioni.attivaInvio = async () => { accese++; return false }
  w.mostra(s, 'en')
  t.mock.timers.tick(400)
  await premi(w, 'o:0')
  w.stacca()
  w.mostra(s, 'en')
  await premi(w, 'attiva')
  assert.equal(accese, 0)
  t.mock.timers.tick(400)
  await premi(w, 'attiva')
  assert.equal(accese, 1)
})

test('with only the seconds of a wait, what was sent stays sent at the next readings and the same words do not go twice', async t => {
  pagina(t)
  const partiti: string[] = [], w = await veroWorker(x => { partiti.push(x); return {} })
  const memorie: any[] = [], leggi = (finestra: number, quando: number, daSecondi: number) => {
    const q = quadro([{ nome: 'Vela', terminale: 't', stato: 'aspetta te', daSecondi, da: null }], { quando }), extra = { agenti: [{ sessione: id, chiavi: ['t'], risponde: true }] }
    memorie[finestra] = continuita(memorie[finestra], q, extra)
    return scena(q, { extra, memoria: memorie[finestra] }).richieste[0]
  }
  const r = leggi(0, 100000, 10), u = ufficio([r], { invia: w.invia }), v = u.vista()
  v.mostra(r, 'en')
  t.mock.timers.tick(500)
  scrive(v, 'go on')
  await premi(v, 'manda')
  for (const [quando, secondi] of [[105000, 10], [110400, 20]]) {
    const dopo = leggi(0, quando, secondi)
    u.g.s.richieste = [dopo]
    v.mostra(dopo, 'en')
    assert.match(v.corpo.textContent, /^Sentgo on/)
    assert.equal((await u.g.rispondi({ richiesta: dopo, testo: 'go on' })).stato, 'inviata')
  }
  assert.deepEqual(partiti, ['go on'])
  // It waits again: a new wait, an empty box, and the same words can go.
  const nuova = leggi(0, 130000, 2)
  u.g.s.richieste = [nuova]
  v.mostra(nuova, 'en')
  t.mock.timers.tick(500)
  scrive(v, 'go on')
  await premi(v, 'manda')
  assert.deepEqual(partiti, ['go on', 'go on'])
})

/* Who is who, and since when, from one reading to the next. */
test('a wait known only by its seconds keeps its first start, so its number and what was sent stay', () => {
  const q = (quando: number, daSecondi: number, stato = 'aspetta te') => quadro([{ nome: 'Vela', terminale: 't', stato, daSecondi, da: null }], { quando,
    attese: stato === 'aspetta te' ? [{ chiave: 'agente:Porto:t', origine: 'agente', chi: 'Vela', dove: 'Porto', titolo: 'Go?', domanda: null, da: quando + 7 - daSecondi * 1000, apri: { terminale: 't' } }] : [] })
  let memoria: any
  const da = (...x: Parameters<typeof q>) => { const y = q(...x); memoria = continuita(memoria, y); return scena(y, { memoria }).richieste[0]?.da }
  assert.equal(da(100000, 10), 90000)
  // The state file is written less often than the panel reads it, and counts whole seconds.
  assert.equal(da(105000, 10), 90000)
  assert.equal(da(110400, 20), 90000)
  // Fewer seconds than before: another wait. And so after some work.
  assert.equal(da(130000, 2), 128000)
  assert.equal(da(140000, 1, 'al lavoro'), undefined)
  assert.equal(da(150000, 3), 147000)
  // A start that is known is used as it is.
  const noto = quadro([{ nome: 'Vela', terminale: 't', stato: 'aspetta te', da: 42, daSecondi: 3 }], { quando: 9000 })
  assert.equal(scena(noto, { memoria: continuita(memoria, noto) }).richieste[0].da, 42)
})

test('a new title does not make somebody else of who has no terminal, but another agent stays another', () => {
  const g = (nome: string, campi: Campi = {}) => ({ nome, cartella: '~/p', agente: 'Codex', stato: 'fermo', ...campi })
  let memoria: any
  const chi = (agenti: Campi[], sessioni: Record<string, string> = {}) => {
    const q = quadro(agenti), extra = { agenti: Object.entries(sessioni).map(([nome, sessione]) => ({ sessione, chiavi: [nome + '/~/p'] })) }
    memoria = continuita(memoria, q, extra)
    return Object.fromEntries(scena(q, { extra, memoria }).gruppi.flatMap((x: any) => [x.capo, ...x.attori]).filter(Boolean).map((a: any) => [a.nome, a.chiave]))
  }
  const k = chi([g('Old')]).Old
  assert.deepEqual(chi([g('New')]), { New: k })
  assert.deepEqual(chi([g('Newer')]), { Newer: k })
  // Someone new who takes the first title does not take its place too.
  const due = chi([g('Newer'), g('Old')])
  assert.equal(due.Newer, k)
  assert.notEqual(due.Old, k)
  // Two titles at once in one folder: only the session can tell who is who.
  const ora = chi([g('Newer'), g('Old')], { Newer: 's1', Old: 's2' })
  assert.deepEqual(chi([g('X'), g('Y')], { X: 's2', Y: 's1' }), { X: ora.Old, Y: ora.Newer })
  assert.ok(!Object.values(chi([g('V'), g('W')])).some(x => x === ora.Old || x === ora.Newer))
  // Another session, another kind of agent, another folder or no folder: one leaves and another comes in.
  for (const [prima, dopo, s] of [[g('A'), g('B'), { A: 's3', B: 's4' }], [g('A'), g('B', { agente: 'Gemini' }), {}], [g('A'), g('B', { cartella: '~/q' }), {}], [g('A', { cartella: '' }), g('B', { cartella: '' }), {}]] as [Campi, Campi, any][]) {
    memoria = undefined
    const a = chi([prima], s).A
    assert.notEqual(chi([dopo], s).B, a)
  }
  // With a terminal the key is the terminal, as before.
  assert.deepEqual(chi([g('T', { terminale: 't' })]), { T: 't' })
})

/** The page on a fake stage: `mostra(gente, dopo)` draws it `dopo` ms later. */
function palcoFinto(t: any) {
  const era = Object.getOwnPropertyDescriptor(globalThis, 'devicePixelRatio'), vero = Date.now
  let ora = ADESSO
  Object.assign(globalThis, { devicePixelRatio: 1 }); Date.now = () => ora
  t.after(() => { Date.now = vero; era ? Object.defineProperty(globalThis, 'devicePixelRatio', era) : delete (globalThis as any).devicePixelRatio })
  const vuoto = () => {}, vestiti = new Set<string>()
  const teatro: any = Object.assign(Object.create(Teatro.prototype), {
    radice: { clientWidth: 900, style: { setProperty: vuoto } }, m: { misura: vuoto }, vita: new Vita(), attori: new Map(), nodi: new Map(), visibile: () => 760, scenaScelta: 'taverna', pronto: true, fermo: false,
    sopra: { classList: { toggle: vuoto } }, grani: [], trama: vuoto, vestito: (d: any) => vestiti.add(d.chiave), targhette: vuoto, polvere: vuoto, quadro: vuoto, misura: () => 60, misuraCartello: () => 60
  })
  const g: any = Object.assign(Object.create(Gilda.prototype), {
    viva: true, volti: {}, calmo: {}, T: testo('en'), teatro, intesta: vuoto, scrivi: vuoto, recapita: vuoto, caricaFoto: vuoto, salvaVolti: vuoto, fresca: true,
    radice: { classList: { toggle: vuoto } }, bacheca: { mostra: vuoto }, libro: { chiudi: vuoto }
  })
  return { g, teatro, vestiti, mostra: (gente: Finto[], dopo = 0) => { ora = ADESSO + dopo; const { q, extra } = sala(gente, { ora }); Object.assign(g, { q, extra }); g.disegna() } }
}

/**
 * Two readings that do not agree: `quadro` lists who is there (`t`, also with `capo` as the session of who sent it),
 * `extra` says who sent whom. `legge(presenti, noti, secondi, letto)`: at that second the first lists `presenti`, and the
 * last good reading of the second, begun at `letto`, knows `noti`. Two bots, Vela (home0) and Alba (home1).
 */
function dueLetture(t: any) {
  const { g, teatro } = palcoFinto(t), bots = ['Vela', 'Alba']
  type Chi = { t: string; capo?: string | null; stato?: string; domanda?: boolean }
  return { g, teatro, legge: (presenti: Chi[], noti: Chi[], secondi: number, letto = secondi) => {
    const ora = ADESSO + secondi * 1000, vero = Date.now
    Date.now = () => ora
    try {
      g.q = { quando: ora, bot: bots.map((nome, i) => ({ id: 'b' + i, nome, chatHome: { id: 'home' + i }, figli: presenti.filter(x => x.capo === 'home' + i).map(x => ({ chiave: 't:' + x.t })) })),
        attese: presenti.filter(x => x.domanda).map(x => ({ chiave: x.t, origine: 'agente', chi: x.t, dove: 'Porto', titolo: 'May I?', domanda: null, da: ora, apri: { terminale: x.t } })),
        progetti: [progetto('Bots', bots.map(nome => ({ nome, bot: true, stato: 'al lavoro' }))), progetto('Porto', presenti.map(x => ({ nome: x.t, terminale: x.t, stato: x.domanda ? 'aspetta te' : x.stato ?? 'al lavoro' })))] }
      g.extra = { quando: ADESSO + letto * 1000 + 400, letto: ADESSO + letto * 1000, agenti: [{ sessione: 'home0' }, { sessione: 'home1' }, ...noti.map(x => ({ sessione: x.t, capo: x.capo ?? null }))] }
      g.disegna()
    } finally { Date.now = vero }
    // Who sits where: the squads by id, with whoever leads and the members in the order of their seats.
    return Object.fromEntries([...g.file].map(([k, v]: any) => [k, v.join()]))
  } }
}
const VELA = 'capo:bot:Bots/Vela', a0 = { t: 'a', capo: 'home0' }, w0 = { t: 'w', capo: 'home0' }

test('a new worker comes in only when it is known who sent it, straight into the right squad', t => {
  for (const nota of [[], [{ t: 'w', capo: null }]]) {
    const { legge, teatro } = dueLetture(t)
    const prima = legge([a0], [a0], 0)
    assert.deepEqual(prima, { [VELA]: 'a', 'Bots:0': 'bot:Bots/Alba' })
    // The reading of who sent whom began before the worker was listed: it does not know it, or not its parent.
    assert.deepEqual(legge([a0, w0], [a0, ...nota], 4, 3), prima)
    assert.equal(teatro.attori.has('w'), false)
    assert.deepEqual(legge([a0, w0], [a0, w0], 9), { ...prima, [VELA]: 'a,w' })
    assert.ok(teatro.attori.get('w').fila !== undefined && !teatro.attori.get('w').esce)
  }
})

test('the chat that sent it keeps its table meanwhile, also when the only worker it had is gone', t => {
  const { legge, teatro } = dueLetture(t)
  const prima = legge([a0], [a0], 0), capo = teatro.attori.get('bot:Bots/Vela'), posto = [capo.posto.tipo, capo.posto.x]
  assert.deepEqual(legge([w0], [], 4, 3), { ...prima, [VELA]: '' })
  assert.deepEqual([capo.posto.tipo, capo.posto.g.id], ['tavola', VELA])
  assert.deepEqual(legge([w0], [w0], 9), { ...prima, [VELA]: 'w' })
  assert.deepEqual([capo.posto.tipo, capo.posto.x], posto)
  // With nobody waited for, a squad without workers is over at once.
  assert.deepEqual(legge([], [], 14), { 'Bots:0': 'bot:Bots/Alba,bot:Bots/Vela' })
})

test('a bot that sends its first worker moves once, to the head of its squad, and no other bot moves for it', t => {
  const { legge } = dueLetture(t)
  const prima = legge([], [], 0)
  assert.deepEqual(legge([w0], [], 4, 3), prima)
  assert.deepEqual(legge([w0], [w0], 9), { [VELA]: 'w', 'Bots:0': 'bot:Bots/Alba' })
})

test('the other way round, known before it is listed: nothing moves, then it is in the right squad at once', t => {
  const { legge } = dueLetture(t)
  const prima = legge([a0], [a0], 0)
  assert.deepEqual(legge([a0], [a0, w0], 4), prima)
  assert.deepEqual(legge([a0, w0], [a0, w0], 8, 4), { ...prima, [VELA]: 'a,w' })
  // And at the end: the reading that lost it comes first. It stays where it was until it is not listed any more.
  assert.deepEqual(legge([a0, w0], [a0], 12), { ...prima, [VELA]: 'a,w' })
  assert.deepEqual(legge([a0], [a0], 16), prima)
})

test('a worker started by a worker waits with it, and never sits down without it', t => {
  const { legge } = dueLetture(t), figlia = { t: 'y', capo: 'w' }
  const prima = legge([a0], [a0], 0)
  assert.deepEqual(legge([a0, w0, figlia], [a0], 4, 3), prima)
  assert.deepEqual(legge([a0, w0, figlia], [a0, { t: 'w' }, figlia], 5, 3), prima, 'its own parent is known, and is not there yet')
  assert.deepEqual(legge([a0, w0, figlia], [a0, w0, figlia], 9), { ...prima, [VELA]: 'a,w,y' })
})

test('while who sent whom cannot be read the worker is held for half a minute at most, and nobody else moves', t => {
  const { legge } = dueLetture(t)
  const prima = legge([a0], [a0], 0)
  for (const s of [4, 9, 14, 19, 24, 29, 33.9]) assert.deepEqual(legge([a0, w0], [a0], s, 3), prima, String(s))
  // Nothing says which chat of the bot it was: it is shown where it works, under nobody.
  assert.deepEqual(legge([a0, w0], [a0], 34, 3), { ...prima, 'Porto:0': 'w' })
  assert.deepEqual(legge([a0, w0], [a0, w0], 60), { ...prima, [VELA]: 'a,w' })
})

test('whoever has nobody above comes in as soon as that is known, and what waits for the person is on the board at once', t => {
  const { legge, g } = dueLetture(t), solo = { t: 'solo' }, chiede = { ...w0, domanda: true }
  const prima = legge([], [], 0)
  assert.deepEqual(legge([solo], [solo], 4), { ...prima, 'Porto:0': 'solo' }, 'read after it was listed: truly nobody')
  assert.deepEqual(legge([solo, { t: 'fuori' }], [solo], 9), { ...prima, 'Porto:0': 'solo,fuori' }, 'and so who is not in that reading at all')
  assert.deepEqual(legge([solo, { t: 'fuori' }, chiede], [solo], 14, 12), { ...prima, 'Porto:0': 'solo,fuori' })
  assert.deepEqual(g.s.richieste.map((r: any) => [r.chi, r.titolo]), [['w', 'May I?']])
})

test('the question of a worker still held is not given to a namesake that is in the hall', t => {
  const { legge, g } = dueLetture(t), gemelli = (q: any) => { for (const a of q.progetti[1].agenti) a.nome = 'Same title'; for (const x of q.attese) x.chi = 'Same title'; return q }
  legge([a0], [a0], 0)
  legge([a0, { ...w0, domanda: true }], [a0], 4, 3)
  const s: any = scena(gemelli(structuredClone(g.q)), { ora: g.q.quando, extra: g.extra, memoria: g.memoria, file: g.file })
  assert.deepEqual(s.richieste.map((r: any) => [r.titolo, r.chiave, r.apri.terminale]), [['May I?', null, 'w']])
  assert.equal(s.gruppi.find((x: any) => x.id === VELA).attori[0].stato, 'lavoro')
})

test('opening the hall never keeps back those already there, only a worker of a bot that is not known yet', t => {
  const { legge } = dueLetture(t)
  assert.deepEqual(legge([a0, { t: 'solo' }, w0], [a0, { t: 'solo' }], 0, -2), { [VELA]: 'a', 'Bots:0': 'bot:Bots/Alba', 'Porto:0': 'solo' })
})

test('when only the listing of the workspaces fails, everybody keeps the parent and the helpers read before', async () => {
  let ora = ADESSO, guasto = false, figli_: Campi[] = [figlio('command', 'c'), figlio('agent', 'k')]
  const { extra } = worker(async args => {
    if (args[1] === 'list') return { agents: [{ ...chat, paneKey: pannello(id) }, { ...chat, orcaSessionId: altro }] }
    if (args[1] !== 'ps') return {}
    if (guasto) throw new Error('timeout')
    return { worktrees: [{ agents: [{ orcaSessionId: id, paneKey: pannello(id), children: figli_ }, { orcaSessionId: altro, parentPaneKey: pannello(id) }] }] }
  }, { adesso: () => ora })
  const visto = async () => { const x = await extra(); return { letto: x.letto, chi: Object.fromEntries(x.agenti.map((a: any) => [a.sessione, [a.capo, a.aiutanti.map((k: any) => k.id).sort().join()]])) } }
  const prima = await visto()
  assert.deepEqual(prima, { letto: ora, chi: { [id]: [null, 'c,k'], [altro]: [id, ''] } })
  guasto = true
  for (let i = 0; i < 3; i++) { ora += 5000; assert.deepEqual(await visto(), prima, 'and it says that this is as old as the last good one') }
  guasto = false; figli_ = []; ora += 5000
  assert.deepEqual(await visto(), { letto: ora, chi: { [id]: [null, ''], [altro]: [id, ''] } })
})

test('a chat at rest that has no place any more fades at its seat; who is really gone leaves by the door', t => {
  const { teatro, mostra } = palcoFinto(t)
  const gente: Finto[] = [...serie(3, 'r', i => ({ fa: 9.7 - i * 0.1 })), { t: 'letto', fa: 9.9 }, { t: 'chiuso', fa: 9 }]
  mostra(gente)
  const letto = teatro.attori.get('letto'), chiuso = teatro.attori.get('chiuso'), [x, y] = [letto.posto.x, letto.posto.y]
  assert.equal(letto.d.stato, 'finito')
  mostra(gente, 5000)
  assert.ok(!letto.esce)
  mostra(gente.filter(a => a.t !== 'chiuso'), 33000)
  assert.ok(letto.esce && chiuso.esce)
  assert.equal(letto.fila.length, 0)
  assert.ok(chiuso.fila.length > 0)
  letto.passa(0.1, 0)
  assert.deepEqual([letto.x, letto.y], [x, y])
})

test('ten minutes after its end the worker of a bot walks out once, with no news from Orca, and comes back with the same cat', t => {
  const { g, teatro, mostra, vestiti } = palcoFinto(t)
  const lavora = serie(6, 'w', () => ({ stato: 'al lavoro', capo: 'home0' })), vecchi = serie(20, 'v', i => ({ fa: 600 + i, capo: 'home0' }))
  const gente = (x: Partial<Finto>) => [{ t: 'a', capo: 'home0', ...x }, ...lavora, ...vecchi]
  mostra(gente({ fa: 9.8 }))
  const a = teatro.attori.get('a'), gatto = [a.d.personaggio, a.d.variante], posti = () => lavora.map(({ t }) => { const q = teatro.attori.get(t).posto; return [q.x, q.y].join() })
  // The old ones were never there: no cat, no picture asked for, nobody at the door.
  assert.deepEqual([...teatro.attori.keys()].filter((k: any) => k[0] === 'v'), [])
  assert.ok(![...vestiti].some(k => k[0] === 'v'))
  const prima = posti()
  mostra(gente({ fa: 9.8 }), 5000)
  assert.ok(!a.esce); assert.deepEqual(posti(), prima)
  mostra(gente({ fa: 9.8 }), 13000)
  assert.ok(a.esce && a.fila.length > 0, 'on its feet, to the door')
  const dopo = posti(), fila = a.fila.length
  for (const s of [18, 23, 28]) { mostra(gente({ fa: 9.8 }), s * 1000); assert.equal(teatro.attori.get('a'), a); assert.ok(a.esce && a.fila.length && a.fila.length <= fila + 2); assert.deepEqual(posti(), dopo) }
  teatro.togli('a')
  mostra(gente({ fa: 9.8 }), 33000)
  assert.equal(teatro.attori.has('a'), false)
  mostra(gente({ stato: 'al lavoro' }), 38000)
  const b = teatro.attori.get('a')
  assert.deepEqual([b.d.personaggio, b.d.variante, b.esce, b.d.stato], [...gatto, false, 'lavoro'])
  assert.ok(g.partiti.size === 20)
})

test('the kitten of a background command that ended fades at its place like a sub-agent that is gone: no cheer, no result carried', t => {
  const { teatro, mostra } = palcoFinto(t)
  const gente = (...aiutanti: Campi[]): Finto[] => [{ t: 'x', stato: 'al lavoro', capo: 'home0', aiutanti }]
  mostra(gente(compito('a'), compito('b'), sotto('s')))
  const x = teatro.attori.get('x'), a = teatro.attori.get('sub:x:a'), s = teatro.attori.get('sub:x:s')
  assert.ok(a && s && teatro.attori.get('sub:x:b'))
  let feste = 0
  teatro.vita.finito = () => { feste++ }
  mostra(gente(compito('b')), 5000)
  for (const k of [a, s]) assert.deepEqual([k.esce, k.fila.length], [true, 0])
  assert.deepEqual([feste, teatro.vita.posta.length, x.esce], [0, 0, false])
  assert.ok(!teatro.attori.get('sub:x:b').esce)
})

test('at rest at a side table or on its feet, it still leaves by the door', t => {
  const { teatro, mostra } = palcoFinto(t)
  const gente = (lavora: boolean): Finto[] => [{ t: 'x', fa: 90, capo: 'home0', campi: { subAttivi: lavora ? 1 : 0 } }, ...serie(12, 'w', () => ({ stato: 'al lavoro', capo: 'home0' }))]
  mostra(gente(true))
  const x = teatro.attori.get('x')
  assert.deepEqual([x.d.stato, x.posto.tipo], ['riposo', 'sedia'])
  mostra(gente(false), 5000)
  assert.ok(x.esce && x.fila.length > 0)
})

test('opening the hall, or coming back to it after a while, never sends the old ones to the door', t => {
  const { g, teatro, mostra } = palcoFinto(t)
  const gente = serie(8, 'f', i => ({ fa: 9 - i * 0.1, capo: 'home0' }))
  // Opened before the Guild's own reading arrived: nobody knows yet whose workers they are.
  Object.assign(g, { fresca: false })
  mostra(gente)
  assert.equal(teatro.attori.size, 7)
  mostra(gente, 3 * 60000)
  assert.deepEqual([...teatro.attori.keys()].map((k: any) => k.slice(0, 3)), ['bot'], 'gone at once, nobody walks')
  // Out of sight for an hour with everybody at work: they ended meanwhile.
  Object.assign(g, { fresca: true })
  const lavora = serie(8, 'f', () => ({ stato: 'al lavoro', capo: 'home0' }))
  mostra(lavora, 4 * 60000); mostra(lavora, 4 * 60000 + 5000)
  assert.equal(teatro.attori.size, 9)
  mostra(serie(8, 'f', () => ({ fa: -5, capo: 'home0' })), 64 * 60000)
  assert.equal(teatro.attori.size, 1)
})

test('every cat on offer can be worn: the kittens\' one is not in the wardrobe', t => {
  pagina(t)
  const offerti: number[] = []
  const libro: any = Object.assign(Object.create(Libro.prototype), {
    gatto: { open: true }, a: { personaggio: 0, variante: 0, stato: 'riposo' }, t: testo('en'), chiave: 'x', gatti: new Nodo('div'), colori: new Nodo('div'), vesti() {},
    azioni: { ritratto: async () => {}, cambiaGatto: (_: string, p: number) => offerti.push(p) }
  })
  libro.armadio()
  for (const b of libro.gatti.children) b.ascolta.click({})
  assert.deepEqual(offerti, SCEGLIBILI)
  assert.equal(offerti.length, PERSONAGGI - 1)
  assert.deepEqual(libro.gatti.children.map((b: any) => b.title), offerti.map((_, i) => 'Cat ' + (i + 1)))
  for (const p of offerti) assert.equal(assegna({ x: { p, v: 1, mio: true, visto: 1 } }, ['x'], { ora: 2 }).x.p, p)
})

const tinto = (rgb: number[], v: number, p?: number) => { const d = new Uint8ClampedArray([...rgb, 255]); tingi(d, v, p); return [...d.slice(0, 3)] }

test('the other cats keep their six colours: the hue of the clothes turns by sixty degrees, leather and fur stay', () => {
  // A navy coat, a crimson cape, a green cloak; then leather, gold, orange fur, grey fur.
  const attesi = [[[40, 60, 120], [100, 40, 120], [120, 40, 60], [120, 100, 40], [60, 120, 40], [40, 120, 100]],
    [[150, 30, 50], [150, 130, 30], [50, 150, 30], [30, 150, 130], [30, 50, 150], [130, 30, 150]],
    [[40, 110, 60], [40, 90, 110], [60, 40, 110], [110, 40, 90], [110, 60, 40], [90, 110, 40]]]
  for (const sei of attesi) for (const p of [0, 1, 17, undefined]) assert.deepEqual(sei.map((_, v) => tinto(sei[0], v, p)), sei)
  for (const fermo of [[120, 72, 40], [220, 170, 60], [230, 130, 40], [150, 150, 158]]) for (let v = 0; v < 6; v++) assert.deepEqual(tinto(fermo, v, 1), fermo)
})

test('the hand-picked cat changes its cloth only: blue comes first, the other five are far from it and from each other', () => {
  const blu = [0x2e, 0x5c, 0xff], sei = Array.from({ length: 6 }, (_, v) => tinto(blu, v, 18))
  assert.deepEqual(sei[0], blu)
  for (let i = 0; i < 6; i++) for (let j = 0; j < i; j++) assert.ok(Math.hypot(...sei[i].map((x, n) => x - sei[j][n])) > 90, `${i} ${sei[i]} / ${j} ${sei[j]}`)
  // Silver fur, black stripes, leather, steel, wraps, amber eyes, the pink of nose and scar: the same in all six.
  for (const fermo of [[160, 160, 164], [34, 34, 38], [120, 72, 40], [140, 142, 148], [236, 222, 196], [250, 200, 20], [214, 150, 134]]) {
    for (let v = 0; v < 6; v++) assert.deepEqual(tinto(fermo, v, 18), fermo, `${fermo} ${v}`)
  }
  // A shade stays darker than the light it belongs to, whatever the colour.
  const luce = (c: number[]) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11
  for (let v = 0; v < 6; v++) assert.ok(luce(tinto([18, 36, 100], v, 18)) < luce(tinto(blu, v, 18)))
  const d = new Uint8ClampedArray([...blu, 0]); tingi(d, 3, 18); assert.deepEqual([...d], [...blu, 0])
})

test('the hand-picked cat starts from its first colours; the others keep the colours in use', () => {
  const scelte: number[][] = []
  const libro: any = Object.assign(Object.create(Libro.prototype), {
    a: { personaggio: 3, variante: 4 }, t: testo('en'), chiave: 'x', vesti() {}, azioni: { cambiaGatto: (_: string, p: number, v: number) => scelte.push([p, v]) }
  })
  libro.cambia(7, null); libro.cambia(18, null); libro.cambia(null, 5); libro.cambia(18, null); libro.cambia(2, null)
  assert.deepEqual(scelte, [[7, 4], [18, 0], [18, 5], [18, 5], [2, 5]])
})

test('every word of the Guild is there in both languages', () => {
  const chiavi = (x: any, via = ''): string[] => Object.entries(x).flatMap(([k, v]) => v && typeof v === 'object' ? chiavi(v, via + k + '.') : [via + k])
  assert.deepEqual(chiavi(TESTI['zh-CN']).sort(), chiavi(TESTI.en).sort())
})

/* The Guild on the pictures the worker really composes (norma.ts), not on hand-written ones: what the Queue does, it does too. */
const ORA = Date.UTC(2026, 5, 10, 12, 0, 0), MINUTI = 60000
type Vero = { cli?: (c: Record<string, any>) => void; codaBot?: string; inviate?: Record<string, { o: number; quando: number }>; adesso?: number; altro?: Record<string, unknown> }
function quadroVero({ cli = () => {}, codaBot = '', inviate = {}, adesso = ORA, altro = {} }: Vero = {}): Quadro {
  const c = demoCli(ORA) as Record<string, any>, perBot: Record<string, any> = {}
  cli(c)
  for (const b of c['bot list'].bots) perBot[b.id] = { item: c['bot item list --bot ' + b.id], lavori: c['bot work list --bot ' + b.id], chat: c['bot chats --bot ' + b.id] }
  const parte = normaCli({ bots: c['bot list'].bots, perBot, schede: c['worktree ps --limit 300'].worktrees, automazioni: [], posta: [], operai: c.operai } as any, HOME)
  const q = componi({ adesso, cli: { parte, quando: adesso, errore: null }, motore: { parte: null, errore: null }, motoreSpento: true, api: { workspaces: null }, botInArrivo: [], casa: HOME, opzioni: { ...NEUTRE, codaBot }, inviate, ...altro } as any)
  return Object.assign(q, { scelte: inviate, invioScelte: { suo: true } }) as Quadro
}
const itemDi = (c: Record<string, any>, b: { id: string }, n: number) => c['bot item list --bot ' + b.id].items.find((i: any) => i.number === n)
const ATLANTE = BOTS.atlas.id, SAGGIO = BOTS.sage.id
/** The keys the Queue has waiting on the person, sent ones apart: what `daDecidereFila` in viste.js counts. */
const inCoda = (q: Quadro) => {
  const voci = new Map([...q.coda.voci, ...q.coda.altre].map(v => [v.uid, v]))
  const v = q.coda.fila.filter(f => f.tipo === 'item' && voci.get(f.uid)?.stato === 'needs_you').map(f => voci.get(f.uid)!)
  return { aspettano: v.filter(x => !x.inviata || x.inviata.fermo).map(x => x.uid).sort(), mandate: v.filter(x => x.inviata && !x.inviata.fermo).map(x => x.uid).sort() }
}
const uidDi = (v: any[]) => v.filter(r => r.tipo === 'item').map(r => r.item.uid).sort()
const gattoDi = (s: any, botId: string) => s.gruppi.flatMap((g: any) => [g.capo, ...g.attori]).find((a: any) => a?.botId === botId)

test('the Guild asks for the same items as the one queue, with the same keys, whoever holds the queue', () => {
  for (const codaBot of ['', 'Atlas', 'Sage', 'Nobody here']) {
    const q = quadroVero({ codaBot }), r = scena(q).richieste
    assert.deepEqual(uidDi(r), inCoda(q).aspettano, codaBot)
    assert.equal(r.filter((x: any) => x.tipo === 'item').length, 4)
  }
  // Two bots with one name on this computer, and the same item number: each request keeps the key of its own bot.
  const q = quadroVero({ codaBot: ATLANTE, cli: c => {
    c['bot list'].bots.find((b: any) => b.id === SAGGIO).name = 'Atlas'
    Object.assign(itemDi(c, BOTS.sage, 6), { uid: 'demo-12' })
  } })
  assert.deepEqual(uidDi(scena(q).richieste), ['demo-12', 'demo-14', 'demo-15', SAGGIO + ':demo-12'].sort())
})

test('an item snoozed in Orca waits in the Guild only once its snooze is over, and its cat rests meanwhile', () => {
  const fino = ORA + 5 * MINUTI, rinvia = (c: Record<string, any>) => { itemDi(c, BOTS.sage, 6).snoozedUntil = fino }
  const prima = scena(quadroVero({ cli: rinvia }))
  assert.ok(!uidDi(prima.richieste).includes(SAGGIO + ':demo-6'))
  assert.deepEqual([prima.mandate, gattoDi(prima, SAGGIO).stato], [[], 'riposo'])
  const dopo = scena(quadroVero({ cli: rinvia, adesso: fino + 1 }))
  assert.ok(uidDi(dopo.richieste).includes(SAGGIO + ':demo-6'))
  assert.equal(gattoDi(dopo, SAGGIO).stato, 'aspetta')
})

test('a choice that was sent leaves the requests of the Guild as it leaves the Queue, and after ten minutes it comes back', () => {
  const chiave = SAGGIO + ':demo-6:ev-s6:0', inviate = { [chiave]: { o: 0, quando: ORA } }
  const q = quadroVero({ inviate, adesso: ORA + MINUTI }), s = scena(q)
  assert.deepEqual([uidDi(s.richieste), uidDi(s.mandate)], [inCoda(q).aspettano, inCoda(q).mandate])
  assert.deepEqual(uidDi(s.mandate), [SAGGIO + ':demo-6'])
  assert.deepEqual([s.mandate[0].mandata, s.mandate[0].ferma, s.mandate[0].inviate], [ORA, null, { 0: { scelte: [0], quando: ORA } }])
  assert.equal(gattoDi(s, SAGGIO).stato, 'riposo')
  assert.equal(s.conti.aspetta, scena(quadroVero()).conti.aspetta - 1)
  const tardi = quadroVero({ inviate, adesso: ORA + 10 * MINUTI }), t = scena(tardi)
  assert.deepEqual([uidDi(t.richieste), t.mandate], [inCoda(tardi).aspettano, []])
  const r = t.richieste.find((x: any) => x.item?.uid === SAGGIO + ':demo-6')
  assert.deepEqual([r.mandata, r.ferma, gattoDi(t, SAGGIO).stato], [null, ORA, 'aspetta'])
})

test('a bot whose only question was answered does not ask again as a stopped session, but a permission of it still does', () => {
  const ferma = (c: Record<string, any>) => { for (const w of c['worktree ps --limit 300'].worktrees) if (w.bot === BOTS.sage.name) for (const a of w.agents) a.state = 'waiting' }
  const inviate = { [SAGGIO + ':demo-6:ev-s6:0']: { o: 0, quando: ORA } }
  const q = quadroVero({ cli: ferma, inviate }), s = scena(q), gatto = gattoDi(s, SAGGIO)
  assert.equal(q.progetti.flatMap(p => p.agenti).find(a => a.bot && a.nome === 'Sage')?.stato, 'aspetta te')
  assert.deepEqual([s.richieste.filter((r: any) => r.chiave === gatto.chiave), gatto.stato, gatto.anche], [[], 'riposo', false])
  const extra = { agenti: [{ sessione: 'chat-sage', chiavi: ['orca_session_id:chat-sage'], domande: [{ tipo: 'permesso', id: 'p', titolo: 'Read?' }] }] }
  const con = scena(q, { extra })
  assert.deepEqual(con.richieste.filter((r: any) => r.chiave === gatto.chiave).map((r: any) => r.tipo), ['permesso'])
  assert.equal(gattoDi(con, SAGGIO).stato, 'aspetta')
  // Failing meanwhile: the answer that went out does not hide the error.
  const rotto = structuredClone(q)
  for (const p of rotto.progetti) for (const a of p.agenti) if (a.bot && a.nome === 'Sage') a.stato = 'errore'
  assert.deepEqual(scena(rotto).richieste.filter((r: any) => r.chiave === gatto.chiave).map((r: any) => r.tipo), ['errore'])
  // Snoozed instead of answered: the stopped session is a wait of its own, as in the Queue.
  const rinviato = quadroVero({ cli: c => { ferma(c); itemDi(c, BOTS.sage, 6).snoozedUntil = ORA + MINUTI } })
  assert.ok(rinviato.coda.fila.some(f => f.tipo === 'agente' && f.botId === SAGGIO))
  assert.deepEqual(scena(rinviato).richieste.filter((r: any) => r.chiave === gatto.chiave).map((r: any) => r.tipo), ['attesa'])
})

test('a request says who gets the choice: the bot that asked, the one picked in Send choices to, or nobody', () => {
  const q = quadroVero(), verso = (invioScelte: unknown) => scena({ ...q, invioScelte }).richieste.find((r: any) => r.item?.uid === SAGGIO + ':demo-6').verso
  assert.equal(verso({ suo: true }), 'Sage')
  assert.equal(verso({ bot: 'Atlas', id: ATLANTE }), 'Atlas')
  assert.equal(verso(null), '')
  assert.equal(verso(undefined), '')
  // A picked bot that is gone: the worker says why when it refuses. Nothing is promised here.
  assert.equal(verso({ manca: 'Quill' }), null)
})

test('Orca groups change the rooms and their order, never who is who, who sent whom or the cat somebody has', () => {
  const senza = quadroVero(), chi = (s: any) => new Map<string, any>(s.gruppi.flatMap((g: any) => [g.capo, ...g.attori]).filter(Boolean).map((a: any) => [a.chiave, a]))
  const gruppi = [{ id: 'z', nome: 'Zeta', bot: [SAGGIO, BOTS.bolt.id], colore: '#336699', icona: { emoji: '🎯' } }, { id: 'a', nome: 'Alpha', bot: [BOTS.echo.id] }]
  const barra = { gruppi, righe: [{ gruppo: 'z' }, { gruppo: 'a' }], iniziali: 2, fissati: [] }
  const con = quadroVero({ altro: { squadre: { barra: { barra }, lead: {}, gerarchia: null } } })
  assert.deepEqual(con.team!.map(t => [t.nome, t.origine, t.lead]), [['Zeta', 'orca', SAGGIO], ['Alpha', 'orca', BOTS.echo.id]])
  assert.notDeepEqual(con.bot.map(b => b.id), senza.bot.map(b => b.id))
  const volti = assegna({}, [...chi(scena(senza)).keys()], { ora: ORA, q: senza })
  const mio = { ...volti, 'bot:Bots/Sage': { p: 18, v: 3, visto: ORA, mio: true } }
  assert.deepEqual(assegna(mio, [...chi(scena(con)).keys()], { ora: ORA, q: con }), assegna(mio, [...chi(scena(senza)).keys()], { ora: ORA, q: senza }))
  const extra = { agenti: [...chi(scena(senza)).keys()].map((k, i) => ({ sessione: 's' + i, chiavi: [k], capo: null })) }
  const a = chi(scena(senza, { volti: mio, extra })), b = chi(scena(con, { volti: mio, extra }))
  assert.deepEqual([...b.keys()].sort(), [...a.keys()].sort())
  for (const [k, x] of a) assert.deepEqual([b.get(k).personaggio, b.get(k).variante, b.get(k).capo, b.get(k).stato], [x.personaggio, x.variante, x.capo, x.stato], k)
  // The rooms made out of one follow the sidebar, as in the classic Office; bots in no group stay in the room they had.
  const stanze = (s: any) => s.gruppi.map((g: any) => g.nome).filter((n: string) => n.startsWith('Bots'))
  const calmo = (q: Quadro) => ({ ...q, attese: [], bot: q.bot.map(x => ({ ...x, item: [], figli: [] })), progetti: q.progetti.map(p => ({ ...p, agenti: p.agenti.map(x => ({ ...x, stato: 'fermo' })) })) })
  assert.deepEqual(stanze(scena(calmo(con))), ['Bots · Zeta', 'Bots · Alpha', 'Bots'])
  assert.deepEqual(stanze(scena(calmo({ ...con, barra: undefined } as Quadro))), ['Bots', 'Bots · Alpha', 'Bots · Zeta'])
  // A group renamed in Orca is another sign on the wall, not another cat.
  gruppi[0].nome = 'Omega'
  assert.deepEqual([...chi(scena(quadroVero({ altro: { squadre: { barra: { barra }, lead: {} } } }))).keys()].sort(), [...a.keys()].sort())
})

test('the details list the items Orca still counts as open, and say which are snoozed or already sent', () => {
  const q = quadroVero({ inviate: { [ATLANTE + ':demo-12:ev-12:0']: { o: 0, quando: ORA } }, cli: c => {
    itemDi(c, BOTS.atlas, 14).snoozedUntil = ORA + MINUTI
    itemDi(c, BOTS.atlas, 16).status = 'waiting'
    itemDi(c, BOTS.atlas, 5).status = 'canceled'
    itemDi(c, BOTS.atlas, 4).status = 'done'
  } })
  const stati = Object.fromEntries(aperti(q, q.bot.find((b: Bot) => b.id === ATLANTE)).map((i: any) => [i.numero, i.stato]))
  assert.deepEqual(stati, { 12: 'sent', 14: 'snoozed', 9: 'in_progress', 11: 'in_progress', 15: 'needs_you', 7: 'in_progress', 16: 'waiting', 18: 'waiting', 19: 'snoozed' })
  for (const l of ['en', 'zh-CN'] as const) for (const s of Object.values(stati)) assert.ok((TESTI[l].itemStati as any)[s as string], l + ' ' + s)
})

test('the Guild waits two minutes for the picture: the limit goes in the options of the request, not in its data', async t => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 1000 })
  const chieste: any[] = []
  const g = Object.assign(Object.create(Gilda.prototype), { disegna() {}, api: { plugin: { request: async (...x: any[]) => { chieste.push(x); return null } } } })
  await g.carica()
  assert.deepEqual(chieste.sort((a, b) => a[0] < b[0] ? -1 : 1), [['gilda.consegne', {}, { timeoutMs: 20000 }], ['gilda.extra', {}, { timeoutMs: 20000 }], ['regia.quadro', {}, { timeoutMs: 120000 }]])
})

test('several options: the first one sent moves the request among the sent ones, and the others still go', async t => {
  pagina(t)
  const { r, chieste, u, v } = trePezzi('moved', {}), vera = u.g.api.plugin.request
  u.g.api.plugin.request = async (nome: string, x: any) => {
    const esito = await vera(nome, x)
    u.g.s = { richieste: [], mandate: [{ ...r, mandata: 1e9, inviate: { 0: { scelte: chieste.slice(), quando: 1e9 } } }] }
    return esito
  }
  v.mostra(r, 'en')
  t.mock.timers.tick(500)
  for (const i of [0, 1, 2]) await premi(v, 'o:' + i)
  await premi(v, 'manda')
  assert.deepEqual(chieste, [0, 1, 2])
  assert.match(v.corpo.textContent, /^SentAa, Bb, Cc/)
})

test('before the click the Guild names who gets the choice, and says so when sending is off', t => {
  pagina(t)
  const aiuto = (verso: unknown, multi = false, lingua = 'en') => {
    const r = quesito('to-' + verso + multi + lingua, { verso }), v = ufficio([r], {}).vista()
    if (multi) r.quesiti[0].multi = true
    v.mostra(r, lingua)
    return v.corpo.querySelector('.gr-aiuto').textContent
  }
  assert.equal(aiuto('Atlas'), 'Clicking an option sends it to Atlas.')
  assert.equal(aiuto('Atlas', true), 'Choose one or more. They go to Atlas.')
  assert.equal(aiuto(''), 'Sending to bots is off: a click asks you first.')
  assert.equal(aiuto(null), 'Clicking an option sends it.')
  assert.match(aiuto('Atlas', false, 'zh-CN'), /发送给 Atlas/)
})

test('what was sent names the bot it went to, and one not picked up after ten minutes says so with nothing left to press but the chat', async t => {
  pagina(t)
  const r = quesito('to-other', { verso: 'Atlas' }), u = ufficio([r], { scelta: async () => ({ stato: 'inviata', o: 0 }) }), v = u.vista()
  v.mostra(r, 'en')
  t.mock.timers.tick(500)
  await premi(v, 'o:0')
  // Nobody has said yet who got it: the menu may have changed, so no name is given.
  assert.match(v.corpo.textContent, /The bot will pick it up shortly/)
  const quando = Date.now(), verso = { nome: 'Atlas', altrove: false, apri: null }, inviate = { 0: { scelte: [0], quando, verso } }
  t.mock.timers.tick(5 * MINUTI)
  v.mostra({ ...r, inviate, mandata: quando }, 'en')
  assert.match(v.corpo.textContent, /Atlas will pick it up shortly/)
  t.mock.timers.tick(7 * MINUTI)
  v.mostra({ ...r, inviate, ferma: quando }, 'en')
  assert.match(v.corpo.textContent, /Sent 12m ago, Atlas has not picked it up/)
  assert.deepEqual([tasto(v, 'o:0'), tasto(v, 'o:1'), tasto(v, 'rifai')], [null, null, null])
  assert.ok(tasto(v, 'chat'))
  // Several options: what went out stays off, and the note is there too.
  const m = trePezzi('stale', {}).r, w = ufficio([m], {}).vista()
  w.mostra({ ...m, verso: 'Echo', inviate: { 0: { scelte: [1], quando, verso } }, ferma: quando }, 'en')
  assert.match(w.corpo.textContent, /Sent 12m ago, Atlas has not picked it up/)
  assert.deepEqual(spente(w), [1])
})

test('the board counts only what still waits: the one just sent stays in view, apart, until the next is asked for or the bot is done', t => {
  pagina(t)
  const a = quesito('board-a'), c = quesito('board-b'), radice = new Nodo('div')
  const b = new Bacheca(radice as any, { rispondi() {}, apri() {}, scegli() {}, ritratto: async () => {} } as any) as any
  const mandata = { ...a, mandata: Date.now(), inviate: { 0: { scelte: [0], quando: Date.now() } } }
  const mostra = (richieste: any[], mandate: any[] = []) => b.mostra(richieste, { lingua: 'en', ora: Date.now(), mandate })
  mostra([a, c])
  assert.equal(b.titolo.textContent, '2 requests need you')
  mostra([c], [mandata])
  assert.equal(b.titolo.textContent, '1 agent needs you')
  assert.equal(b.adesso(), mandata)
  assert.match(b.risposta.corpo.textContent, /^SentWide/)
  tasto(b, 'prossima').ascolta.click({})
  assert.equal(b.adesso(), c)
  // Moved on: the sent one does not come back by itself, and it is not among the pages.
  mostra([c], [mandata])
  assert.equal(b.adesso(), c)
  mostra([], [mandata, { ...c, mandata: Date.now(), inviate: { 0: { scelte: [1], quando: Date.now() } } }])
  assert.equal(b.titolo.textContent, 'Sent, waiting for the bot')
  assert.ok(radice.contains(b.el))
  mostra([], [mandata])
  assert.equal(b.adesso(), null)
  assert.ok(!radice.contains(b.el))
  // Opened when everything was sent already: nothing waits, so there is no board.
  mostra([], [mandata])
  assert.ok(!radice.contains(b.el))
  // Not picked up: it counts again.
  mostra([{ ...a, ferma: 5, inviate: mandata.inviate }])
  assert.equal(b.titolo.textContent, '1 agent needs you')
})

test('the CLI of the Guild never follows a variable that points Orca at a server, and asks for this computer', { skip: process.platform === 'win32' }, async t => {
  const casa = await mkdtemp(join(tmpdir(), 'gilda-env-')), prima = { ...process.env }
  t.after(async () => { for (const k of ['ORCA_ENVIRONMENT', 'ORCA_PAIRING_CODE', 'ORCA_REMOTE_PAIRING']) prima[k] === undefined ? delete process.env[k] : process.env[k] = prima[k]; await rm(casa, { recursive: true, force: true }) })
  Object.assign(process.env, { ORCA_ENVIRONMENT: 'studio', ORCA_PAIRING_CODE: 'x', ORCA_REMOTE_PAIRING: 'y' })
  const cli = join(casa, 'orca'), registro = join(casa, 'log')
  await writeFile(cli, `#!/bin/sh
echo "[$ORCA_ENVIRONMENT$ORCA_PAIRING_CODE$ORCA_REMOTE_PAIRING] $*" >> '${registro}'
[ "$1 $2" = "agent list" ] && echo '${JSON.stringify({ ok: true, result: { agents: [chat] } })}' || echo '{"ok":true,"result":{}}'
`, { mode: 0o755 })
  const metodi: Record<string, (d?: Campi) => Promise<any>> = {}
  avviaGilda({ panels: { handle: (k: string, f: any) => { metodi[k] = f } } } as any, { database: false, casa, eseguibile: async () => cli })
  await metodi['gilda.extra']()
  await metodi['gilda.invia']({ sessione: id, richiesta: 'env', testo: 'hello' })
  const righe = (await readFile(registro, 'utf8')).trim().split('\n')
  assert.ok(righe.some(r => r.includes('agent send')))
  for (const r of righe) assert.match(r, /^\[\] .*--environment local --json$/)
})

/*
 * Where a choice really lands, end to end: the real worker on demo data and a stand-in CLI, the real buttons of the Guild.
 * `aperte`: the chats Orca was asked to open; `spedite`: the messages it was given. `esito`: how the next sends end.
 */
const casaDi = (b: { home: string }) => 'chat-' + b.home
let pagine = 0
async function posta(t: any, { menu, gruppo = false, lingua = 'en', memoria = {} }: { menu: { id: string; nome: string }; gruppo?: boolean; lingua?: string; memoria?: Record<string, any> }) {
  const c = demoCli(Date.now()) as Record<string, any>
  for (const b of Object.values(BOTS) as any[]) Object.assign(c['bot chats --bot ' + b.id].chats[0], { id: casaDi(b), home: true })
  const item = itemDi(c, BOTS.sage, 6)
  item.chat = { id: gruppo ? 'bot-group-member-demo' : 'chat-of-item-6', title: 'Rate limits' }
  const aperte: string[] = [], spedite: string[] = [], stato = { esito: 'ok' as 'ok' | 'muta' | 'no' }
  const niente = async (): Promise<any> => { throw new Error('ENOENT') }
  const dip = {
    casa: HOME, vivo: () => true, adesso: () => Date.now(), leggiFile: niente, elenca: niente, stato: niente, leggiByte: niente, vero: async (x: string) => x,
    dopo: () => ({ annulla() {} }), osserva: () => ({ chiudi() {} }),
    lancia: async (_: string, args: string[]) => {
      const k = args.filter(a => a !== '--json').join(' ')
      if (k.startsWith('bot chats open ')) { aperte.push(k.slice(15)); return JSON.stringify({ ok: true, result: { chatId: args[3], focused: true } }) }
      const n = /^bot item show (\d+)$/.exec(k)?.[1]
      for (const b of Object.values(BOTS) as any[]) for (const i of c['bot item list --bot ' + b.id].items) if (String(i.number) === n) return JSON.stringify({ ok: true, result: { item: { ...i, owner: { botId: b.id, name: b.name } } } })
      if (!(k in c)) throw new Error('no such command: ' + k)
      return JSON.stringify({ ok: true, result: c[k] })
    },
    lanciaCon: async (_: string, args: string[], corpo: string) => {
      if (stato.esito === 'no') throw new Error('refused')
      spedite.push(args[args.indexOf('--to') + 1].slice(4) + (args.includes('--item') ? ' item' : ' home') + ' ' + /Choice: (\w)/.exec(corpo)![1])
      if (stato.esito === 'muta') throw Object.assign(new Error('stopped'), { killed: true })
      return '{"ok":true,"result":{}}'
    }
  } as unknown as Dipendenze
  const host = mockHost({ results: { 'workspace.list': { workspaces: [], truncated: false }, 'workspace.open': { opened: true }, 'notifications.show': { delivered: true }, 'statusBar.update': { ok: true } }, settings: {}, storage: { 'scelte.bot': menu, ...memoria } } as any)
  const w: any = await mountWorker({ default: (orca: any) => avvia(orca, dip), deactivate } as any, { host, events: ['agent.status.changed', 'workspace.changed', 'workspace.created', 'workspace.removed'], commands: ['show'] } as any)
  t.after(() => w.deactivate())
  await w.request('regia.aggiorna', {})
  /** A page of the Guild. Its own reading would ask the real CLI: here it finds nobody. */
  const apriPagina = async () => {
    const g: any = Object.assign(Object.create(Gilda.prototype), {
      T: testo(lingua), lingua, attori: new Map(), avviso() {}, teatro: { posta() {} },
      api: { plugin: { request: (nome: string, x: any) => nome === 'gilda.extra' ? Promise.resolve({ quando: Date.now(), agenti: [], posta: [] }) : w.request(nome, x) } },
      disegna() { this.s = scena(this.q, { ora: Date.now(), consegne: this.consegne }) }
    })
    await g.carica()
    // A page opened again has no drafts of the one before: they live in the module.
    const fresca = await import('../panel/gilda/bacheca.js?pagina=' + pagine++) as any
    const v = new fresca.Risposta({ rispondi: (x: any) => g.rispondi(x), apri: (b: any) => g.apri(b), attivaInvio: () => g.attivaInvio() } as any) as any
    const mostra = async () => { await g.carica(); v.mostra(g.richieste().find((r: any) => r.item?.numero === 6), lingua, { ora: Date.now() }); t.mock.timers.tick(500) }
    await mostra()
    /** The words on the chat button, and the chat it really opens. */
    const chat = async () => { aperte.length = 0; const nome = tasto(v, 'chat')?.textContent; await premi(v, 'chat'); return [nome, aperte.join()] }
    return { g, v, mostra, chat, testo: () => v.corpo.textContent as string }
  }
  const scegli = (b: { id: string; name: string } | null) => w.request('regia.botScelte', { bot: b ? b.id : '' })
  /** A choice as the Queue sends it: with the fingerprint of the question it has drawn. */
  const scelta = async (o: number) => {
    const q = await w.request('regia.quadro', {}), i = q.bot.find((b: Bot) => b.id === SAGGIO).item.find((x: any) => x.numero === 6)
    return w.request('regia.scelta', { item: SAGGIO + ':demo-6', evento: 'ev-s6', q: 0, o, impronta: i.domanda.impronta, titolo: true })
  }
  return { apriPagina, spedite, stato, scegli, w, host, item, scelta }
}
const CHIEDE = { id: 'owner', nome: '' }, AD_ATLANTE = { id: ATLANTE, nome: 'Atlas' }
const apre = (b: { id: string }, chat: string) => `${chat} --bot ${b.id} --focus`

test('a choice carries what the page shows: the whole title of the item and the question as drawn, or nothing leaves', async t => {
  pagina(t)
  const u = await posta(t, { menu: CHIEDE }), p = await u.apriPagina(), voce = () => p.v.el.querySelector('.gr-voce')
  const r = p.g.richieste().find((x: any) => x.item?.numero === 6)
  assert.match(r.item.impronta, /^[0-9a-f]{32}$/)
  assert.equal(r.item.titolo, u.item.title)
  assert.deepEqual([voce().hidden, voce().textContent], [false, '6 · ' + u.item.title])
  // The bot rewrites the title between the drawing and the click: the worker reads it again and sends nothing.
  const prima = u.item.title
  u.item.title = 'Something else entirely'
  await premi(p.v, 'o:0')
  assert.deepEqual(u.spedite, [])
  assert.match(p.testo(), /has changed/)
  u.item.title = prima
  await u.w.request('regia.aggiorna', {})
  await p.mostra()
  await premi(p.v, 'riprova')
  assert.deepEqual(u.spedite, [SAGGIO + ' item A'])
})

test('a title that changes on the page takes no click meant for the one before', async t => {
  pagina(t)
  const mandate: any[] = [], u = ufficio([], { scelta: async x => { mandate.push(x); return { stato: 'inviata', quando: 1e9 } } })
  const r = (titolo: string, impronta: string) => quesito('moved-title', { item: { uid: 'b1:i', evento: 'e', numero: 5, titolo, impronta, q: [0] } })
  const v = u.vista(), a = r('Lens for the harbor', 'a'), b = r('Lens for the lighthouse', 'b')
  u.g.s = { richieste: [a] }; v.mostra(a, 'en'); t.mock.timers.tick(500)
  const vecchio = tasto(v, 'o:0')
  u.g.s = { richieste: [b] }; v.mostra(b, 'en')
  assert.equal(v.el.querySelector('.gr-voce').textContent, '5 · Lens for the lighthouse')
  vecchio.ascolta.click({}); await giro()
  await premi(v, 'o:0')
  assert.deepEqual(mandate, [])
  t.mock.timers.tick(500)
  await premi(v, 'o:0')
  assert.deepEqual(mandate, [{ item: 'b1:i', evento: 'e', q: 0, o: 0, impronta: 'b', titolo: true }])
})

test('an item with no title, or a question Orca has more of, is answered in its chat: its options are read, not pressed', async t => {
  pagina(t)
  const casi: [string, (i: any) => void][] = [
    ['no title', i => { i.title = '' }],
    ['a title over the limit', i => { i.title = 'Harbor '.repeat(60) }]
  ]
  for (const [nome, cambia] of casi) {
    const q = quadroVero({ cli: c => cambia(itemDi(c, BOTS.sage, 6)) }), r = scena(q).richieste.find((x: any) => x.item?.numero === 6)
    assert.equal(r.modo, 'apri', nome)
    const v = ufficio([r], {}).vista()
    v.mostra(r, 'en')
    assert.equal(tasto(v, 'o:0'), null, nome)
    assert.ok(tasto(v, 'chat'), nome)
    assert.ok(v.corpo.textContent.includes(r.quesiti[0].opzioni[0].etichetta), nome)
  }
  assert.equal(scena(quadroVero({})).richieste.find((x: any) => x.item?.numero === 6).modo, 'scelta')
})

/** The page of the panel, as far as `avvio.js` looks at it: the ids are those index.html really has. */
async function barra(t: any, memoria: Record<string, any>) {
  const html = await readFile(new URL('../panel/index.html', import.meta.url), 'utf8')
  const g = globalThis as any, chiavi = ['document', 'MutationObserver', 'orca']
  const prima = Object.fromEntries(chiavi.map(k => [k, Object.getOwnPropertyDescriptor(g, k)]))
  t.after(() => { for (const [k, d] of Object.entries(prima)) d ? Object.defineProperty(g, k, d as any) : delete g[k] })
  const perId: Record<string, any> = {}, accanto: Record<string, any> = {}, clic: string[] = []
  for (const [, id] of html.matchAll(/ id="([\w-]+)"/g)) {
    const n: any = perId[id] = new Nodo('div')
    n.before = (x: any) => { accanto[id] = x }; n.after = () => {}
  }
  let scelta = memoria.vista ?? 'panoramica'
  perId.schede.querySelector = (s: string) => {
    const v = /data-vista="(\w+)"/.exec(s)![1]
    return { getAttribute: () => String(v === scelta), click: () => { clic.push(v); scelta = v } }
  }
  const radice: any = new Nodo('html'); radice.lang = 'en'
  Object.assign(g, {
    document: { documentElement: radice, hidden: true, getElementById: (id: string) => perId[id] ?? null, createElement: (x: string) => { const n: any = new Nodo(x); n.style = { setProperty() {} }; return n }, querySelector: () => null },
    MutationObserver: class { observe() {} disconnect() {} },
    orca: { plugin: {}, storage: { get: async (k: string) => k === 'gilda.vista' ? memoria[k] ?? false : memoria[k] ?? null, set: async (k: string, v: any) => { memoria[k] = v } } }
  })
  return { accanto, clic }
}
let avvii = 0

test('the Classic / Guild switch hangs on something the page of the panel has, and the last view is the one the panel keeps', async t => {
  const errori: any[] = []
  t.mock.method(console, 'error', (...x: any[]) => { errori.push(x) })
  // `gilda.vista` is on in all but the first: the Guild itself is not drawn here, only who opens the Office is looked at.
  const casi: [Record<string, any>, string[]][] = [
    [{ 'gilda.vista': false }, []],
    [{ 'gilda.vista': true }, ['ufficio']],
    [{ 'gilda.vista': true, 'gilda.dentro': false }, []],
    [{ 'gilda.vista': true, 'gilda.dentro': true }, ['ufficio']],
    [{ 'gilda.vista': true, 'gilda.dentro': true, vista: 'panoramica' }, []],
    [{ 'gilda.vista': true, 'gilda.dentro': true, vista: 'coda' }, []]
  ]
  for (const [memoria, atteso] of casi) {
    const p = await barra(t, { ...memoria })
    await import('../panel/gilda/avvio.js?avvio=' + avvii++ as any)
    await giro()
    const scambio = p.accanto.prefs
    assert.ok(scambio, 'no switch in the top bar')
    assert.match(scambio.innerHTML, /data-gilda="classica".*Classic.*data-gilda="gilda".*Guild/)
    assert.deepEqual(p.clic, atteso, JSON.stringify(memoria))
  }
  assert.deepEqual(errori, [])
})

test('the chat button opens the chat where the choice lands, before the click, once sent, in doubt and not picked up, in both languages', async t => {
  pagina(t)
  const casi = [
    { nome: 'another bot is picked', menu: AD_ATLANTE, gruppo: false, dove: apre(BOTS.atlas, casaDi(BOTS.atlas)), chi: 'Atlas', a: ATLANTE + ' home' },
    { nome: 'the item lives in a chat of a group', menu: CHIEDE, gruppo: true, dove: apre(BOTS.sage, casaDi(BOTS.sage)), chi: 'Sage', a: SAGGIO + ' home' },
    { nome: 'both', menu: AD_ATLANTE, gruppo: true, dove: apre(BOTS.atlas, casaDi(BOTS.atlas)), chi: 'Atlas', a: ATLANTE + ' home' },
    { nome: 'the chat of the item', menu: CHIEDE, gruppo: false, dove: apre(BOTS.sage, 'chat-of-item-6'), chi: '', a: SAGGIO + ' item' }
  ]
  for (const lingua of ['en', 'zh-CN']) for (const x of casi) {
    const T = testo(lingua).risposta, dice = x.nome + ' ' + lingua, tastoAtteso = [x.chi ? lingua === 'en' ? `Open ${x.chi}’s chat` : `打开 ${x.chi} 的聊天` : T.apri, x.dove]
    const u = await posta(t, { ...x, lingua }), p = await u.apriPagina()
    assert.deepEqual(await p.chat(), tastoAtteso, dice + ': before')
    // Orca never says how it ended: the button next to «send again» is the one that matters.
    u.stato.esito = 'muta'
    await premi(p.v, 'o:0')
    assert.ok(tasto(p.v, 'rimanda'), dice)
    if (x.chi) assert.ok(p.testo().includes(lingua === 'en' ? `Check ${x.chi}’s chat` : `查看 ${x.chi} 的聊天`), p.testo())
    assert.deepEqual(await p.chat(), tastoAtteso, dice + ': in doubt')
    await p.mostra()
    assert.deepEqual(await p.chat(), tastoAtteso, dice + ': in doubt, read again')
    u.stato.esito = 'ok'
    await premi(p.v, 'rimanda')
    assert.deepEqual(u.spedite, [x.a + ' A', x.a + ' A'])
    await p.mostra()
    assert.ok(p.testo().includes(T.inviataDice(x.chi || 'Sage')), p.testo())
    if (x.chi) assert.deepEqual(await p.chat(), tastoAtteso, dice + ': sent')
    t.mock.timers.tick(11 * MINUTI)
    await u.w.request('regia.aggiorna', {})
    for (const q of [p, await u.apriPagina()]) {
      await q.mostra()
      assert.ok(q.testo().includes(x.chi || 'Sage') && q.testo().includes(lingua === 'en' ? 'has not picked it up' : '还没有处理'), q.testo())
      assert.deepEqual(await q.chat(), tastoAtteso, dice + ': not picked up')
    }
    assert.equal(u.spedite.length, 2)
  }
})

test('who got the choice stays who got it when Send choices to is changed afterwards, wherever it was sent from', async t => {
  pagina(t)
  const atlante = ['Open Atlas’s chat', apre(BOTS.atlas, casaDi(BOTS.atlas))]
  for (const da of ['Guild', 'Queue']) {
    const u = await posta(t, { menu: AD_ATLANTE }), p = await u.apriPagina()
    if (da === 'Guild') await premi(p.v, 'o:1')
    else assert.equal((await u.scelta(1)).stato, 'inviata')
    for (const dopo of [BOTS.echo, null]) {
      await u.scegli(dopo)
      for (const q of [p, await u.apriPagina()]) {
        await q.mostra()
        assert.match(q.testo(), /Ask for per-IP too.*Atlas will pick it up/, da)
        assert.doesNotMatch(q.testo(), /Echo|Sage/)
        assert.deepEqual(await q.chat(), atlante, da)
      }
    }
    t.mock.timers.tick(11 * MINUTI)
    // Orca restarted meanwhile: the plugin remembers.
    await u.w.deactivate()
    const dopo = await posta(t, { menu: { id: BOTS.echo.id, nome: 'Echo' }, memoria: Object.fromEntries(Object.entries(u.host.data().storage).filter(([k]) => k !== 'scelte.bot')) as any }), n = await dopo.apriPagina()
    assert.match(n.testo(), /Atlas has not picked it up/, da)
    assert.deepEqual(await n.chat(), atlante, da)
    assert.deepEqual(u.spedite, [ATLANTE + ' home B'])
    await dopo.w.deactivate()
  }
})

test('in doubt the name stays too, and sending again says when it would go to somebody else', async t => {
  pagina(t)
  const u = await posta(t, { menu: AD_ATLANTE }), p = await u.apriPagina()
  u.stato.esito = 'muta'
  await premi(p.v, 'o:0')
  assert.doesNotMatch(p.testo(), /goes to/)
  await u.scegli(BOTS.echo)
  await p.mostra()
  assert.match(p.testo(), /Check Atlas’s chat/)
  assert.match(p.testo(), /Sending it again goes to Echo\./)
  assert.deepEqual(await p.chat(), ['Open Atlas’s chat', apre(BOTS.atlas, casaDi(BOTS.atlas))])
  await premi(p.v, 'arrivata')
  assert.match(p.testo(), /Atlas will pick it up/)
  assert.deepEqual(u.spedite, [ATLANTE + ' home A'])
})

test('the menu changed a moment before the click: the page names who really got it, not who it had promised', async t => {
  pagina(t)
  const u = await posta(t, { menu: AD_ATLANTE }), p = await u.apriPagina()
  await u.scegli(BOTS.echo)
  await premi(p.v, 'o:0')
  assert.deepEqual(u.spedite, [BOTS.echo.id + ' home A'])
  assert.match(p.testo(), /Echo will pick it up/)
  assert.deepEqual(await p.chat(), ['Open Echo’s chat', apre(BOTS.echo, casaDi(BOTS.echo))])
})

test('a choice sent before the plugin kept who got it names nobody, and one Orca refused is not taken for the one that left', async t => {
  pagina(t)
  const vecchia = { 'scelte.inviate': { [SAGGIO + ':demo-6:ev-s6:0']: { o: 0, quando: Date.now() - 11 * MINUTI } } }
  for (const lingua of ['en', 'zh-CN']) {
    const u = await posta(t, { menu: AD_ATLANTE, memoria: vecchia, lingua }), p = await u.apriPagina()
    assert.match(p.testo(), lingua === 'en' ? /the bot has not picked it up/ : /Bot 还没有处理/)
    assert.doesNotMatch(p.testo(), /Atlas has|Sage has|(Atlas|Sage) 还没有/)
    await u.w.deactivate()
  }
  const u = await posta(t, { menu: AD_ATLANTE }), p = await u.apriPagina()
  u.stato.esito = 'no'
  await premi(p.v, 'o:0')
  assert.match(p.testo(), /Not sent/)
  u.stato.esito = 'ok'
  await u.scegli(BOTS.echo)
  t.mock.timers.tick(1000)
  await p.mostra()
  await premi(p.v, 'riprova')
  await p.mostra()
  assert.deepEqual(u.spedite, [BOTS.echo.id + ' home A'])
  assert.match(p.testo(), /Echo will pick it up/)
})

test('what the worker notes of a send is who and where, never the text, and a note that fails never stops the send', async () => {
  const spedite: string[][] = [], invii = { adesso: () => 5, lanciaCon: async (_: string, args: string[], _corpo: string) => { spedite.push(args); return 'ok' } }
  const metodi: Record<string, (d?: Campi) => Promise<any>> = {}, storia: any[] = []
  const orca = { panels: { handle: (k: string, f: any) => { metodi[k] = f } }, storage: { get: async () => { throw new Error('locked') }, set: async (_: string, v: any) => { storia.push(v) } } }
  avviaGilda(orca as any, { database: false, invii } as any)
  const manda = (n: number, ...piu: string[]) => invii.lanciaCon('orca', ['orchestration', 'send', '--from', 'regia', '--to', 'bot:' + ATLANTE, '--type', 'status', '--subject', 'Regia · choice · item ' + n, '--body-file', '-', ...piu, '--json'], 'SECRET')
  assert.equal(await manda(6), 'ok')
  await manda(7, '--item', '7', '--environment', 'studio')
  await invii.lanciaCon('orca', ['orchestration', 'send', '--to', 'bot:' + ATLANTE, '--subject', 'Regia · hierarchy rules', '--json'], 'SECRET')
  assert.equal(spedite.length, 3)
  const note = await metodi['gilda.consegne']()
  assert.deepEqual(note, [{ numero: 6, bot: ATLANTE, nellItem: false, server: '', quando: 5 }, { numero: 7, bot: ATLANTE, nellItem: true, server: 'studio', quando: 5 }])
  assert.doesNotMatch(JSON.stringify([note, storia]), /SECRET/)
  // What could not be read is never written over.
  assert.deepEqual(storia, [])
})
