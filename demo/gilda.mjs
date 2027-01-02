// node demo/gilda.mjs [port] — http://127.0.0.1:8787/?s=mixed
import { readFile, realpath } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, join, sep } from 'node:path'
import { BOTS } from './demo.mjs'

const scenari = ['normal', 'busy', 'mixed', 'empty', 'one', 'longnames', 'live', 'many', 'user', 'readme', 'titles', 'titlescrowd', 'squad', 'signs', 'side', 'finished', 'hundreds', 'tasks']
const pannello = await realpath(new URL('../panel/', import.meta.url))
const foto = 'data:image/png;base64,' + (await readFile(new URL('../assets/icon.png', import.meta.url))).toString('base64')

// Tutto ciò che serve alla pagina è qui dentro. Ogni scheda ha il proprio
// orologio, archivio e registro di clic, senza coinvolgere il worker di Orca.
function simula(scenario, caseBot, immagine) {
  const inizio = Date.now()
  const lavori = [
    'Implement keyboard shortcuts', '调查固定星的距离', 'Monitor staging servers', '分析每日流量',
    'Review pull request', 'テストを実行', '部署预览环境', 'Design map icons',
    '翻译操作手册', '核对付款记录', '拆解下周任务', '返信メール', 'Fix scrolling bug', '北斗七星'
  ]
  // `titles`, `titlescrowd`: invented titles of every length that people really write, 18 to 70 columns (a Chinese character counts two).
  const titoli = [
    'Redraw the tide chart legend icons', '整理潮汐观测站记录', 'Fix the harbor map zoom on small touch screens', '为潮汐图表增加深色模式配色',
    'Move the lighthouse archives to a new storage layout', '修复灯塔地图缩放问题', 'Compare three star catalogues and list the mismatches',
    '核对北极星目录里的重复项', '给 Lighthouse Maps 加上离线缓存与自动同步检查', 'Check each coastal station report for missing depth readings by May',
    'https://example.org/harbor/tide-atlas-charts-2', '翻译海岸观测手册第三章节', 'Icon audit',
    'https://example.org/atlas/tide-chart-legend-redesign-for-small-screens'
  ]
  // How many minutes ago somebody ended, where a scene is about that; everywhere else, just now.
  const finiti = [1925, 1931, 1940, 540, 410, 300, 215, 160, 95, 48, 25, 9.6, 4]
  const minutiFa = i => scenario === 'finished' && i >= 8 ? finiti[i - 8] : scenario === 'hundreds' && i >= 1030 ? 11 + (i - 1030) * 7 : 0
  const stati = ['al lavoro', 'aspetta te', 'errore', 'finito', 'fermo']
  // `tasks`: background commands, by agent (100 and 101 are the first two bots, 1 a worker). The first bot is only waiting for its six.
  const compiti = scenario !== 'tasks' ? {} : {
    100: ['Draw the harbor pictures', 'Record the lighthouse voices', 'Render part 1', 'Render part 2', '翻译潮汐手册', 'Mix the opening song'],
    101: ['Build the chart tiles', 'Check every link', '导出星表'], 1: ['Run the long tests']
  }
  const avviati = {}
  const ricco = ['mixed', 'busy'].includes(scenario)
  // `readme`: the English cast of the pictures in README.md. No message is sent until `__post(from, to)` says so.
  const leggimi = scenario === 'readme'
  const posta = []
  const richieste = { Atlas: 'Split the release work and keep the queue moving', Sage: 'Review pull request 214' }
  const modelli = [['Codex', 'gpt-6.3-astra'], ['Claude Code', 'claude-sonnet-5-6'], ['Gemini', 'gemini-flash'], ['Claude Code', 'claude-opus-5-6']]
  const sessione = i => 'd0000000-0000-4000-8000-' + String(i).padStart(12, '0')
  function agente(i, stato, nome = lavori[i % lavori.length]) {
    const [tipo, modello] = modelli[i % modelli.length]
    const subAttivi = leggimi ? (i === 100 ? 3 : 0) : scenario === 'user' ? (i === 7 ? 3 : 0) : scenario === 'live' ? (i === 0 ? giro % 3 : 0) : scenario === 'tasks' ? (i === 101 ? 2 : 0) : i % 3 === 0 && stati.indexOf(stato) < 2 ? 2 : 0
    const contestoPct = (i * 13 + 17) % 100
    return {
      nome, stato, bot: false, scheda: nome, agente: tipo, modello, sforzo: i % 2 ? 'high' : 'medium',
      dettaglio: '**' + nome + '** · ' + (leggimi ? ['Reading the spec', 'Writing the change', 'Running the tests'] : ['第一阶段', '第二阶段', '第三阶段'])[i % 3],
      domanda: stato === 'aspetta te' ? '是否继续下一步？' : '',
      da: inizio - (scenario === 'hundreds' ? i % 90 + 1 : i + 1) * 37000 - minutiFa(i) * 60000, daSecondi: null, inSfondo: i % 4 === 1,
      contesto: contestoPct * 2000, finestra: 200000, contestoPct, cacheScade: null,
      ruolo: 'worker', inOrca: true, terminale: 'term_gilda_' + i, cartella: '~/demo/sede-' + i,
      tocca: [], subAttivi, subConclusi: 0,
      sub: Array.from({ length: subAttivi }, (_, j) => ({ cosa: leggimi ? ['Explore', 'Tests', 'Limits'][j] : nome + ' #' + (j + 1), modello }))
    }
  }
  const progetto = (nome, agenti) => ({ nome, agenti, schede: agenti.length ? agenti.map((a) => a.scheda) : ['main'] })
  const serie = (n, da = 0, stato) => Array.from({ length: n }, (_, i) => agente(da + i, stato || stati[i % stati.length]))
  const bot = (ricco ? caseBot.slice(0, 1) : ['normal', 'user', 'readme', 'titles', 'squad', 'signs', 'side', 'finished', 'hundreds', 'tasks'].includes(scenario) ? caseBot : []).map(({ name, home, id, specialty }, i) => ({
    id, nome: scenario === 'user' && !i ? '助理 ' + name : name, casa: home, casaPercorso: '~/.orca/bots/' + home, agente: 'Codex', specialita: specialty,
    inPausa: false, sessione: null, chatHome: { id: sessione(100 + i), vuota: false, ultima: inizio - 600000 },
    chat: [], item: [], worker: [], figli: [], automazioni: [], foto: null,
    fotoSua: i === 0 ? { impronta: 'demo-icon', intera: true } : null,
    emoji: [null, '🎵', '🎨', '🌟', '🌱', null][i]
  }))
  const squadra = scenario === 'user' ? ['Corallo', 'Loto'].map((nome, i) => ({
    nome, id: 'demo-' + i, bot: bot.slice(i * 3, i * 3 + 3).map(b => b.id), origine: 'manuale'
  })) : bot.length ? [{ id: 'demo', nome: 'Meridiana', bot: bot.map((b) => b.id), origine: 'auto' }] : []
  // `signs`, `side`: the second bot is not in its Home chat but in one with a title.
  const chatDi = i => i !== 1 ? '' : scenario === 'signs' ? 'Redraw every tide chart for small touch screens before the autumn release' : scenario === 'side' ? 'tide-charts-panel' : ''
  const casa = () => progetto('Bots', bot.map((b, i) => ({
    ...agente(100 + i, (scenario === 'user' && !i) || (leggimi && [0, 3, 4].includes(i)) || (['side', 'tasks'].includes(scenario) && i < 2) ? 'al lavoro' : 'fermo', b.nome), bot: true, ruolo: 'bot', terminale: chatDi(i) ? 'orca_session_id:' + sessione(200 + i) : null,
    cartella: b.casaPercorso, agente: b.agente, modello: 'gpt-6.3-astra', inSfondo: false
  })))
  const voci = [], scelte = {}
  // As src/norma.ts gives it: with the fingerprint a choice has to carry, and nothing left out.
  const intera = (domanda) => ({ ...domanda, impronta: String(domanda.evento.length).padStart(32, '0'), intera: true, mancano: false })
  if (ricco) {
    const chiede = '选择哪一种观测模式？'
    const opzioni = (...nomi) => nomi.map(etichetta => ({ etichetta, dettaglio: etichetta + ' · Aurora' }))
    const item = {
      uid: 'demo-7', numero: 7, titolo: '配置北极光观测台', stato: 'needs_you', consegne: [],
      ultimaAttivita: inizio - 200000, chat: bot[0].chatHome.id,
      domanda: intera({ evento: 'event-7', chiede, contesto: '下一轮观测即将开始。', domande: [
        { chiede, multi: false, consigliata: 1, opzioni: opzioni('广角', '标准', '微距') },
        { chiede: '需要哪些输出？', multi: true, consigliata: null, opzioni: opzioni('星图', '日志', '缩略图') }
      ] })
    }
    bot[0].item.push(item)
    voci.push({ ...item, uid: bot[0].id + ':' + item.uid, bot: bot[0].nome, da: item.ultimaAttivita, chi: '',
      priorita: 1, conPallino: true, progetto: 'Aurora', testo: item.titolo, scadenza: null, conOra: false, nato: inizio, oggi: false })
  }
  if (leggimi) {
    // Atlas leads the team in the middle of the hall, and it is the one that asks.
    const chiede = 'The limit is per key, not per IP. Accept it?'
    const item = {
      uid: 'demo-6', numero: 6, titolo: 'Agree on the rate limit', stato: 'needs_you', consegne: [],
      ultimaAttivita: inizio - 180000, chat: bot[0].chatHome.id,
      domanda: intera({ evento: 'event-6', chiede, contesto: 'One question on the rate limit design before the team goes on.', domande: [
        { chiede, multi: false, consigliata: 0, opzioni: ['Accept', 'Ask for per-IP too'].map(etichetta => ({ etichetta, dettaglio: '' })) }
      ] })
    }
    bot[0].item.push(item)
    voci.push({ ...item, uid: bot[0].id + ':' + item.uid, bot: bot[0].nome, da: item.ultimaAttivita, chi: '',
      priorita: 1, conPallino: false, progetto: 'Orbit API', testo: item.titolo, scadenza: null, conOra: false, nato: inizio, oggi: false })
  }
  let giro = 0
  function progetti() {
    switch (scenario) {
      case 'readme': {
        const a = (i, stato, nome) => agente(i, stato, nome)
        return [casa(),
          progetto('orbit-api', [a(1, 'al lavoro', 'Rate limits'), a(2, 'al lavoro', 'Load test the upload queue'), a(5, 'finito', 'Changelog')]),
          progetto('field-notes', [a(3, 'al lavoro', 'Sync notes taken offline'), a(4, 'al lavoro', 'Release notes')]),
          progetto('lumen-web', [a(6, 'fermo', 'Pricing page copy'), a(7, 'fermo', 'Icon audit')])]
      }
      case 'titles': {
        const s = ['al lavoro', 'al lavoro', 'al lavoro', 'aspetta te', 'al lavoro', 'al lavoro', 'errore', 'al lavoro', 'al lavoro', 'al lavoro', 'aspetta te', 'finito', 'al lavoro', 'al lavoro']
        const tra = (da, a) => titoli.slice(da, a).map((t, j) => agente(da + j, s[da + j], t))
        return [casa(), progetto('tide-atlas', tra(0, 6)), progetto('观星手册', tra(6, 11)), progetto('harbor-web', tra(11, 14))]
      }
      case 'titlescrowd': return Array.from({ length: 9 }, (_, g) => progetto('Porto ' + (g + 1), Array.from({ length: g < 6 ? 7 : 6 }, (_, j) => {
        const i = (g < 6 ? g * 7 : 42 + (g - 6) * 6) + j
        return agente(i, i % 5 === 4 ? 'al lavoro' : stati[i % 5], titoli[(i * 5) % titoli.length])
      })))
      // One bot with everyone it ever sent out: five at work, six just done, five at rest. And one agent of nobody.
      case 'squad': return [casa(), progetto('tide-atlas', [...serie(5, 0, 'al lavoro'), ...serie(6, 5, 'finito'), ...serie(5, 11, 'fermo')]), progetto('观星手册', [agente(16, 'al lavoro', '校对星表')])]
      // One bot with eight at work and thirteen done, three of them for more than 32 hours: only those done in the last ten minutes are there, and one of them leaves half a minute after the page opens.
      case 'finished': return [casa(), progetto('tide-atlas', Array.from({ length: 21 }, (_, i) => agente(i, i < 8 ? 'al lavoro' : 'finito', [...lavori, ...titoli][i])))]
      // Background commands: a bot with six and nobody else, a bot with three, two sub-agents and four workers, and a worker with one.
      case 'tasks': return [casa(), progetto('tide-atlas', serie(4, 0, 'al lavoro'))]
      // A long day: 600 agents, thirty of them at work.
      case 'hundreds': return [casa(), ...['tide-atlas', 'harbor-web', '观星手册'].map((nome, g) => progetto(nome, Array.from({ length: 198 }, (_, j) => agente(1000 + j * 3 + g, j < 10 ? 'al lavoro' : 'finito'))))]
      // Every kind of sign: a bot in its Home chat, one in a chat with a long title, a leader that is not a bot, nobody leading.
      case 'signs': return [casa(), progetto('tide-atlas', serie(3, 0, 'al lavoro')), progetto('harbor-web', serie(2, 3, 'al lavoro')),
        progetto('观星手册', serie(3, 5, 'al lavoro')), progetto('lantern-docs', serie(2, 8, 'finito'))]
      // Two bots at work side by side, their agents resting out of sight: a short sign, and a title of 17 letters with its count.
      case 'side': return [casa(), progetto('lantern_notes', serie(1, 20, 'fermo')), progetto('tide-charts-panel', serie(1, 21, 'fermo')), progetto('观星手册', serie(3, 1, 'fermo'))]
      case 'empty': return [progetto('Archivio', [])]
      case 'one': return [progetto('Faro', [agente(0, 'al lavoro')])]
      case 'many': {
        let da = 0
        return Array.from({ length: 9 }, (_, i) => {
          const gruppo = serie(i < 6 ? 7 : 6, da)
          da += gruppo.length
          return progetto('Porto ' + (i + 1), gruppo)
        })
      }
      case 'user': {
        const nomi = ['极光导航系统 Aurora · 北境观测台与跨海航线联合调度', '潮汐研究 Tidepool · 海岸观测档案迁移计划', '星云图册 Nebula · 夜空标注与双语出版']
        const team = (i, da, n, attivi) => progetto('ABC'[i] + ' · ' + nomi[i], Array.from({ length: n }, (_, j) =>
          agente(da + j, j < attivi ? 'al lavoro' : da + j === 6 ? 'finito' : 'fermo', lavori[da + j] + ' · ' + nomi[i])))
        return [casa(), team(0, 0, 7, 6), team(1, 7, 1, 1), team(2, 8, 2, 0)]
      }
      case 'busy': {
        let da = 0
        return [casa(), ...['Porto', 'Luna', 'Riva', 'Marea', 'Tramonto', 'Bosco'].map((nome, i) => {
          const gruppo = serie([18, 10, 8, 6, 5, 4][i], da)
          da += gruppo.length
          return progetto(nome, gruppo)
        })]
      }
      case 'mixed': return [casa(), progetto('Aurora', serie(7)), progetto('Tramontana', serie(7, 7))]
      case 'longnames': {
        const lungo = '极地观测站跨区域协作与星图校准计划 '.repeat(6)
        const long = 'Northern Observatory International Reference Catalogue '.repeat(4)
        return [progetto(lungo, [lungo, long, 'https://example.org/maps/constellations/天鹅座?zoom=3'].map((nome, i) => ({
          ...agente(i, stati[i], nome), dettaglio: (long + lungo).repeat(6), domanda: i === 1 ? lungo.repeat(8) + '？' : ''
        }))), progetto(long, [agente(3, 'finito', long + lungo)])]
      }
      case 'live': {
        const turno = giro % 3
        const mobili = [agente(0, stati[turno]), agente(1, 'al lavoro'), agente(2, 'al lavoro')]
        const uscita = agente(3 + turno, 'al lavoro')
        if (giro) mobili[0].da = uscita.da = inizio + giro * 6000
        return [progetto('Marea', mobili), progetto('Faro', [uscita, agente(8, 'fermo'), agente(9, 'fermo')])]
      }
      default: return [
        casa(),
        progetto('Meridiano', serie(6, 0, 'al lavoro')),
        progetto('星图', serie(2, 6, 'fermo')), progetto('Bussola', [agente(8, 'finito')])
      ]
    }
  }

  const preferenze = { invioScelte: ricco || leggimi ? { suo: true } : null, seguiOrca: false }
  // Orca's sidebar groups, once «Follow Orca's groups» is on: two invented ones, and the last bots in no group.
  const lead = {}
  const gruppi = [['g-lantern', 'Lantern', '#d9822b', { emoji: '🏮' }, 2, 4], ['g-compass', 'Compass', '#3b82c4', { lettere: 'CO' }, 0, 2]]
    .map(([id, nome, colore, icona, da, a]) => ({ id, nome, colore, icona, origine: 'orca', bot: bot.slice(da, a).map(b => b.id) })).filter(t => t.bot.length)
  let teamScelti = squadra
  function squadre() {
    if (!preferenze.seguiOrca || !gruppi.length) return { team: teamScelti }
    const team = gruppi.map(t => ({ ...t, lead: lead[t.id] ?? t.bot[0], ...(lead[t.id] && { leadScelto: true }) }))
    const dentro = new Set(team.flatMap(t => t.bot)), sciolti = bot.filter(b => !dentro.has(b.id))
    const ordine = [...team.flatMap(t => t.bot), ...sciolti.map(b => b.id)]
    return { team, barra: { righe: [...team.map(t => ({ team: t.id })), ...sciolti.map(b => ({ bot: b.id }))], fissati: 0 }, bot: ordine.map(id => bot.find(b => b.id === id)) }
  }
  // The one queue, as src/norma.ts composes it: a question whose choices all went out waits for the bot, ten minutes at most.
  const priorita = {}, consegne = []
  let passati = 0
  function coda(attese) {
    const adesso = Date.now() + passati
    const pronte = voci.map(v => {
      const sue = v.domanda.domande.map((d, q) => Object.entries(scelte).filter(([k]) => (k + ':').startsWith([v.uid, v.domanda.evento, q, ''].join(':'))).map(([, s]) => s.quando))
      const quando = sue.every(s => s.length) ? Math.max(...sue.flat()) : 0
      return quando ? { ...v, inviata: { quando, ...(adesso - quando >= 600000 && { fermo: true }) } } : v
    })
    const daDecidere = pronte.filter(v => !v.inviata || v.inviata.fermo)
    const aspetta = new Set(daDecidere.map(v => v.uid))
    const riga = (uid, tipo, nome, botId, p) => ({ uid, tipo, bot: nome, botId, doppioni: [], ...((tipo === 'agente' || aspetta.has(uid)) && { aspetta: true }), precedenza: { p: priorita[uid] ?? p, fascia: priorita[uid] ?? p ?? 2, motivi: uid in priorita ? [{ chiave: 'tua', n: priorita[uid] }] : [] } })
    const fila = [
      ...pronte.map(v => riga(v.uid, 'item', v.bot, bot.find(b => b.nome === v.bot).id, v.conPallino ? v.priorita : null)),
      ...attese.filter(a => a.origine === 'agente').map(a => riga(a.chiave, 'agente', a.chi, null, null))
    ].sort((a, b) => a.precedenza.fascia - b.precedenza.fascia)
    return { bot: '', diTutti: true, presente: true, voci: pronte, altre: [], fila, rinviate: 0, rinviateVoci: [], chiuse: [], titoli: true, aspettano: daDecidere.length,
      conti: { fila: { aspettano: fila.filter(f => f.aspetta).length, oggi: 0 }, corsie: { aspettano: daDecidere.length, oggi: 0 } }, decidi: daDecidere.map(v => v.uid),
      oggi: 0, inCorso: 0, progetti: [...new Set(voci.map(v => v.bot))] }
  }
  function capoDi(i) {
    // Atlas sent five agents out.
    if (leggimi) return i > 0 && i < 6 ? sessione(100) : null
    if (scenario === 'user') return i < 7 ? sessione(100) : null
    if (scenario === 'squad') return i < 16 ? sessione(100) : null
    if (scenario === 'tasks') return i < 4 ? sessione(101) : null
    if (scenario === 'finished') return i < 21 ? sessione(100) : null
    if (scenario === 'hundreds') return i >= 1000 && i < 1530 ? sessione(100 + i % 6) : null
    if (scenario === 'signs') return i < 3 ? sessione(100) : i < 5 ? sessione(201) : i === 6 || i === 7 ? sessione(5) : null
    if (scenario === 'side') return i === 20 ? sessione(100) : i === 21 ? sessione(201) : null
    if (scenario === 'titles') return i < 5 ? sessione(100) : i > 6 && i < 11 ? sessione(6) : null
    if (!ricco && !['many', 'live', 'titlescrowd'].includes(scenario)) return null
    // Include a malformed cycle alongside a real two-level dispatch.
    if (i === 8 || i === 9) return sessione(17 - i)
    if (ricco && i === 0) return sessione(100)
    if (i === 1 || (i >= 3 && i <= 5)) return sessione(0)
    if (i === 2) return sessione(1)
    if (i >= 10 && i < 100 && i % 10 > 0 && i % 10 < 6) return sessione(i - i % 10)
    return null
  }
  function extra() {
    const agenti = progetti().flatMap(p => p.agenti).map(a => {
      const n = bot.findIndex(b => b.nome === a.nome), i = a.bot ? (chatDi(n) ? 200 : 100) + n : Number(a.terminale.slice(11))
      const id = sessione(i)
      const aiutanti = a.sub.map((sub, j) => ({
        id: id + '-helper-' + j, tipo: 'agente', nome: sub.cosa, modello: sub.modello,
        stato: 'lavoro', da: scenario === 'live' ? inizio + giro * 6000 : a.da
      }))
      for (const nome of compiti[i] ?? []) aiutanti.push({ id: id + '-task-' + nome, tipo: 'comando', nome, modello: '', stato: 'lavoro', da: avviati[nome] ?? inizio - (3 + nome.length % 14) * 60000 })
      const veglia = (scenario === 'user' && i === 7) || (scenario === 'tasks' && i === 100)
      if (veglia && scenario === 'user') aiutanti.push({ id: 'sync', tipo: 'comando', nome: 'Sync tide records', modello: '', stato: 'lavoro', da: a.da })
      const domande = []
      if (ricco && a.terminale === 'term_gilda_1') domande.push({
        tipo: 'domanda', id: 'ask-1', titolo: 'AskUserQuestion', testo: '选择观测站', da: a.da,
        quesiti: [{ testo: '首选观测站？', multi: false, opzioni: ['North', 'East'].map(etichetta => ({ etichetta, dettaglio: '' })) }]
      })
      if (ricco && a.terminale === 'term_gilda_5') domande.push({
        tipo: 'permesso', id: 'perm-5', titolo: '读取权限', testo: '允许读取观测档案？', da: a.da, quesiti: []
      })
      if (ricco && a.terminale === 'term_gilda_6') domande.push({
        tipo: 'piano', id: 'plan-6', titolo: '核准迁移计划', testo: '先验证目录，再迁移索引。', da: a.da, quesiti: []
      })
      const attivo = a.stato === 'al lavoro', finito = a.stato === 'finito', errore = a.stato === 'errore'
      const fine = finito || errore || veglia ? inizio - 5000 - minutiFa(i) * 60000 : null
      return {
        sessione: id, chat: a.bot ? chatDi(n) || a.nome : a.nome, capo: capoDi(i), aiutanti, chiavi: [a.terminale || id, 'orca_session_id:' + id], modello: a.modello, sforzo: a.sforzo,
        contesto: a.contesto, richiesta: leggimi ? richieste[a.nome] || 'Carry on with ' + a.nome.toLowerCase() : a.nome, strumento: attivo && !veglia ? { nome: 'Read', cosa: 'catalogue.csv' } : null,
        turno: a.stato === 'fermo' ? null : { da: a.da, fine, esito: finito || veglia ? 'riuscito' : errore ? 'fallito' : 'corso' },
        nonLetto: finito || errore, domande, risponde: true,
        todo: attivo && !veglia ? { fatti: 2, totale: 5, ora: leggimi ? 'Checking the results' : '校验观测数据' } : null,
        pr: ricco && a.terminale === 'term_gilda_0' ? { numero: 42, titolo: 'Aurora', stato: 'open', controlli: 'passing', url: 'https://example.org/pull/42' } : null
      }
    })
    // Ogni sei secondi qualcuno scrive davvero a qualcuno: chi lavora al suo capo, o il capo a lui, o un sub-agente a chi l'ha chiamato.
    if (leggimi) return { quando: Date.now(), agenti, posta: posta.slice() }
    const giri = Math.floor((Date.now() - inizio) / 6000), coppie = agenti.filter(a => a.capo).map(a => [a.sessione, a.capo])
    for (const a of agenti) for (const x of a.aiutanti) if (x.tipo === 'agente') coppie.push([a.sessione + '/' + x.id, a.sessione])
    const scambi = coppie.length && !location.search.includes('muti') ? Array.from({ length: Math.min(giri, 10) }, (_, k) => {
      const n = giri - k, [da, a] = coppie[(n * 5) % coppie.length]
      return { id: 'm' + n, da: n % 3 ? da : a, a: n % 3 ? a : da, quando: inizio + n * 6000 }
    }) : []
    return { quando: Date.now(), agenti, posta: scambi }
  }
  function quadro() {
    const quando = Date.now(), stanze = progetti()
    const tutti = stanze.flatMap((p) => p.agenti)
    const conta = (s) => tutti.filter((a) => a.stato === s).length
    const attese = stanze.flatMap((p) => p.agenti.filter((a) => a.stato === 'aspetta te').map((a) => ({
      chiave: a.terminale, origine: 'agente', chi: a.nome, dove: p.nome, titolo: a.domanda,
      domanda: null, da: a.da, apri: { percorso: a.cartella, terminale: a.terminale }
    })))
    for (const v of voci) attese.push({ chiave: 'item:' + v.uid + ':' + v.domanda.evento, origine: 'item', chi: v.bot,
      dove: v.progetto, titolo: v.titolo, domanda: v.domanda, da: v.da, apri: null })
    return {
      quando, fermo: false, bot, progetti: stanze, attese, ...preferenze, ...squadre(),
      fonti: {
        cli: { ok: true, quando, errore: null }, motore: { ok: true, aggiornato: quando, errore: null, spento: false },
        ufficioDa: 'motore', incrociDisponibili: true
      },
      conteggi: { agenti: tutti.length, lavoro: conta('al lavoro'), aspettano: attese.length, errori: conta('errore'), incroci: 0 },
      coda: coda(attese),
      botInArrivo: [], automazioni: [], messaggi: [], schede: [], incroci: [], zone: [], scelte, violazioni: []
    }
  }

  function eventi() {
    const ascoltatori = new Set()
    return {
      on(fn) {
        ascoltatori.add(fn)
        const dispose = () => ascoltatori.delete(fn)
        return Object.assign(dispose, { dispose })
      },
      invia(dati) { for (const fn of ascoltatori) fn(dati) }
    }
  }
  function archivio() {
    const valori = new Map(), cambi = eventi()
    return {
      async get(key) { return structuredClone(valori.get(key)) },
      async set(key, value) {
        valori.set(key, structuredClone(value))
        cambi.invia({ key })
      },
      onDidChange: cambi.on
    }
  }
  const aggiornamenti = eventi(), memoria = archivio()
  // The cast of the pictures, in its own colours: Atlas, who leads, is the only black and white cat, and no two are alike.
  if (leggimi) {
    const cast = { 'bot:Bots/Atlas': 16, 'bot:Bots/Bolt': 12, 'bot:Bots/Echo': 2, 'bot:Bots/Nova': 9, 'bot:Bots/Pixel': 10, 'bot:Bots/Sage': 3 }
    ;[11, 8, 1, 4, 7, 13, 17].forEach((p, i) => { cast['term_gilda_' + (i + 1)] = p })
    memoria.set('gilda.volti', Object.fromEntries(Object.entries(cast).map(([k, p]) => [k, { p, v: 0, visto: inizio, mio: true }])))
  }
  globalThis.__apri = []
  // One real-looking message between two of the `readme` agents (100+ are the bots), and the panel is told to read again.
  globalThis.__post = (da, a) => {
    posta.push({ id: 'r' + (posta.length + 1), da: sessione(da), a: sessione(a), quando: Date.now() })
    aggiornamenti.invia({ quando: Date.now() })
  }
  // `__compito(100, 'Render part 3')` starts a background command of the `tasks` agent; without a name its oldest one ends.
  globalThis.__compito = (i, nome) => { if (nome) avviati[nome] = Date.now(); compiti[i] = nome ? [...compiti[i] ?? [], nome] : (compiti[i] ?? []).slice(1); aggiornamenti.invia({ quando: Date.now() }) }
  // `__passano(11)`: the queue is read as if eleven more minutes had gone by, and no bot had picked anything up.
  globalThis.__passano = (minuti) => { passati += minuti * 60000; aggiornamenti.invia({ quando: Date.now() }) }
  // The item of the first bot moves to a chat of a group of bots, which takes no mail from Regia.
  globalThis.__gruppo = () => { for (const i of [bot[0].item[0], voci[0]]) i.chat = 'bot-group-member-demo'; aggiornamenti.invia({ quando: Date.now() }) }
  globalThis.__inviati = []
  const ricevute = new Map()
  function risposta(nome, dati) {
    switch (nome) {
      case 'regia.quadro':
      case 'regia.aggiorna': return quadro()
      case 'regia.apri':
        globalThis.__apri.push(structuredClone(dati))
        return { aperto: true, come: dati.chat ? 'chat' : dati.terminale ? 'terminale' : 'scheda' }
      case 'regia.foto': {
        const sua = bot.find((b) => b.id === dati.bot)?.fotoSua
        return sua ? { impronta: sua.impronta, url: immagine } : null
      }
      case 'regia.lingua':
        if (dati.lingua) preferenze.linguaScelta = { lingua: dati.lingua, quando: Date.now() }
        return { linguaScelta: preferenze.linguaScelta ?? null }
      case 'regia.registro': return { stato: 'sconosciuta', nome: '', testo: '' }
      case 'gilda.extra': return extra()
      case 'gilda.consegne': return consegne
      case 'gilda.invia': {
        const testo = typeof dati.testo === 'string' ? dati.testo.trim() : ''
        if (!extra().agenti.some(a => a.sessione === dati.sessione && a.risponde) || !testo || Array.from(testo).length > 4000 || !dati.richiesta) return { stato: 'errore', motivo: 'input' }
        // As in src/gilda.ts. `__esito = 'forse'` or 'errore' decides how the next sends end.
        const prima = ricevute.get(dati.richiesta)
        if (prima && !prima.forse) return prima.testo === testo ? { stato: 'inviata' } : { stato: 'gia', testo: prima.testo }
        if (prima && !dati.conferma) return { stato: 'forse', testo: prima.testo }
        if (globalThis.__esito === 'errore') return { stato: 'errore', motivo: 'CLI' }
        const forse = globalThis.__esito === 'forse'
        globalThis.__inviati.push({ ...dati, testo })
        ricevute.set(dati.richiesta, { testo, forse })
        return forse ? { stato: 'forse', testo } : { stato: 'inviata' }
      }
      case 'regia.scelta': {
        if (!preferenze.invioScelte) return { stato: 'spento' }
        const v = voci.find(v => v.uid === dati.item && v.domanda.evento === dati.evento)
        const domanda = v?.domanda.domande[dati.q]
        if (!domanda?.opzioni[dati.o]) return { stato: 'cambiata', motivo: 'opzione' }
        if (dati.titolo !== true || dati.impronta !== v.domanda.impronta) return { stato: 'errore', motivo: 'impronta' }
        const k = [dati.item, dati.evento, dati.q, ...(domanda.multi ? [dati.o] : [])].join(':')
        if (scelte[k]) return { stato: 'inviata', ...scelte[k], gia: true }
        // As in src/worker.ts: in the chat of the item if the bot that gets it owns it, and that chat is not of a group.
        // `__esito = 'forse'`: the message leaves, and Orca never says so.
        const suo = bot.find(b => b.nome === v.bot), chi = preferenze.invioScelte.id ?? suo.id
        consegne.push({ numero: v.numero, bot: chi, nellItem: chi === suo.id && !/^bot-group-member-/.test(v.chat), server: '', quando: Date.now() })
        globalThis.__inviati.push({ ...dati, a: chi })
        if (globalThis.__esito === 'forse') return { stato: 'errore', motivo: 'Orca did not answer in time. Check the chat before trying again: the choice may have reached it.' }
        scelte[k] = { o: dati.o, quando: Date.now() }
        aggiornamenti.invia({ quando: Date.now() })
        return { stato: 'inviata', ...scelte[k] }
      }
      case 'regia.botScelte': {
        const b = bot.find((b) => b.id === dati.bot)
        preferenze.invioScelte = b ? { id: b.id, bot: b.nome } : dati.bot === 'owner' ? { suo: true } : null
        return { invioScelte: preferenze.invioScelte }
      }
      case 'regia.server':
        if (dati.server) preferenze.serverScelto = { nome: dati.server, via: dati.server }
        else delete preferenze.serverScelto
        return { serverScelto: preferenze.serverScelto ?? null }
      case 'regia.team.salva':
        teamScelti = dati.team.length ? dati.team.map((t) => ({ ...t, origine: 'manuale' })) : squadra
        return { team: squadre().team, violazioni: [] }
      case 'regia.gruppi':
        if (typeof dati.segui === 'boolean') { preferenze.seguiOrca = dati.segui; aggiornamenti.invia({ quando: Date.now() }) }
        return { seguiOrca: preferenze.seguiOrca }
      case 'regia.gruppo.lead':
        if (dati.bot) lead[dati.team] = dati.bot
        else delete lead[dati.team]
        return risposta('regia.gerarchia.leggi')
      case 'regia.priorita':
        for (const uid of [dati.uid, ...(dati.anche ?? [])]) if (dati.p === null) delete priorita[uid]; else priorita[uid] = dati.p
        return { p: dati.p }
      case 'regia.priorita.chiedi': return dati.conferma ? { esiti: [] } : { impronta: 'demo', regole: [] }
      case 'regia.gerarchia.salva':
        if (dati.gerarchia) preferenze.gerarchia = { ...dati.gerarchia, salvata: Date.now() }
        else delete preferenze.gerarchia
        return risposta('regia.gerarchia.leggi')
      case 'regia.gerarchia.leggi':
        return { team: squadre().team, gerarchia: preferenze.gerarchia ?? null, violazioni: [] }
      case 'regia.gerarchia.applica': return dati.conferma ? { esiti: [] } : { impronta: 'demo', regole: [] }
      default: throw new Error('Richiesta sconosciuta: ' + nome)
    }
  }
  globalThis.orca = {
    plugin: {
      async request(nome, dati = {}) { return structuredClone(risposta(nome, structuredClone(dati))) },
      on(nome, fn) { return aggiornamenti.on((dati) => { if (nome === 'regia.cambiato') fn(dati) }) }
    },
    storage: memoria, settings: archivio()
  }
  if (scenario === 'live') setInterval(() => {
    giro++
    aggiornamenti.invia({ quando: Date.now() })
  }, 6000)
}

const tipi = {
  '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp',
  '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.wasm': 'application/wasm'
}
const server = createServer(async (req, res) => {
  const errore = (codice) => res.writeHead(codice).end()
  if (!['GET', 'HEAD'].includes(req.method)) return errore(405)
  try {
    const [percorso, query] = req.url.split('?', 2)
    const via = decodeURIComponent(percorso)
    if (!via.startsWith('/') || via.includes('\\') || via.includes('\0') || via.split('/').includes('..')) return errore(400)
    const file = await realpath(join(pannello, via === '/' ? 'index.html' : via))
    if (!file.startsWith(pannello + sep)) return errore(403)
    let dati = await readFile(file)
    if (file === join(pannello, 'index.html') || file === join(pannello, 'gilda', 'scheda.html')) {
      const s = new URLSearchParams(query).get('s')
      const args = JSON.stringify([scenari.includes(s) ? s : 'normal', Object.values(BOTS), foto]).replaceAll('<', '\\u003c')
      const script = `<script>(${simula})(...${args})</script>\n    `
      dati = dati.toString().replace(/<script type="module" src="\.\/(?:regia|scheda)\.js">/, (tag) => script + tag)
    }
    res.writeHead(200, { 'Content-Type': tipi[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' })
    res.end(dati)
  } catch (e) {
    errore(e instanceof URIError ? 400 : 404)
  }
})
server.listen(Number(process.argv[2] ?? 8787), '127.0.0.1', () => {
  console.log(`http://127.0.0.1:${server.address().port}/?s=normal  (${scenari.join(', ')})`)
})
