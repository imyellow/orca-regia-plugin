// Dal Quadro alla scena. Nessun riferimento al DOM, all'orologio o alle altre viste.
export const MESTIERI = Object.freeze([
  'codice', 'ricerca', 'server', 'dati', 'revisione', 'prova', 'rilascio',
  'disegno', 'testi', 'soldi', 'piano', 'posta', 'riparo', 'generico'
])

const MINUTO = 60000
/**
 * How long who has ended stays in the hall, counted from its end, and how many at most. With hundreds of agents a day
 * nobody opens every chat: nothing here waits for a chat to be opened. `errore`: a worker of a bot that failed (the bot
 * gets its report); `erroreSolo`: a failed chat with no bot above it, so one of the night is still there in the morning.
 * `folla`: of those done, the latest of each squad; `riposo`: of those at rest, the latest of all.
 */
export const RESTA = Object.freeze({ finito: 10 * MINUTO, errore: 60 * MINUTO, erroreSolo: 24 * 60 * MINUTO, folla: 6, riposo: 3 })
/** How long somebody new waits at most, out of the hall, for a reading that says who sent it (`sospesi`). */
export const ATTESA_CAPO = 30000

const stringa = (s) => typeof s === 'string' ? s : ''
const lista = (v) => Array.isArray(v) ? v : []
const record = (v) => v && typeof v === 'object' && !Array.isArray(v)
const confronta = (a, b) => a < b ? -1 : a > b ? 1 : 0

// Un voto per campo, anche se una parola si ripete. In caso di parità vince
// il primo mestiere in MESTIERI. I termini latini richiedono parole intere.
const parole = {
  codice: /\b(?:code(?![ -]review)|coding|programming|implement(?:ing|ation)?|refactor(?:ing)?|develop(?:ment|ing)?|javascript|typescript|python|frontend|backend|api)\b|编程|編程|写代码|寫程式|撰寫程式|编码|編碼|开发|開發|实现|實作|實現|重构|重構|実装|開発|プログラミング|コーディング|リファクタ/i,
  ricerca: /\b(?:research|investigat(?:e|ion|ing)|explore|survey|lookup|search|compare)\b|研究|调研|調研|调查|調查|查找|搜索|搜尋|检索|檢索|探索|調査|検索|リサーチ/i,
  server: /\b(?:servers?|monitor(?:ing)?|uptime|infrastructure|infra|devops|nginx|kubernetes|vps|alerts?)\b|服务器|伺服器|监控|監控|运维|維運|サーバ|監視|インフラ/i,
  dati: /\b(?:data|datasets?|analytics|analy[sz](?:e|ing)|analysis|statistics|sql|database|csv|metrics)\b|数据|數據|資料|分析|统计|統計|报表|報表|データ|集計/i,
  revisione: /\b(?:reviews?|reviewing|audit(?:ing)?|inspect(?:ion)?|pull request|pr)\b|审查|審查|审核|審核|審閱|审计|審計|评审|評審|复核|複核|レビュー|審査/i,
  prova: /\b(?:tests?|testing|pytest|jest|playwright|qa|e2e|regression|verify|validation)\b|测试|測試|单测|單測|驗證|验证|回归|回歸|テスト|試験|検証/i,
  rilascio: /\b(?:deploy(?:ing|ment)?|releases?|publishing|publish|package|packaging|build|rollout|ci\/cd|ship)\b|部署|发布|發佈|發布|打包|上线|上線|發版|发版|デプロイ|リリース|公開|ビルド/i,
  disegno: /\b(?:ui|ux|design(?:ing)?|images?|icons?|figma|graphics?|illustration|layout|css|logo|draw)\b|设计|設計|图片|圖片|图标|圖示|绘图|繪圖|界面|介面|美術|画像|デザイン|イラスト/i,
  testi: /\b(?:docs?|documentation|readme|translat(?:e|ing|ion)|writing|copywriting|guides?|manuals?|articles?)\b|文档|文件撰寫|寫文件|寫作|写作|文案|翻译|翻譯|说明书|說明書|翻訳|文書|ドキュメント|執筆/i,
  soldi: /\b(?:trad(?:e|es|ing)|payments?|transactions?|finance|financial|billing|invoices?|orders?|wallet|stocks?|market|crypto|money)\b|交易|金流|支付|付款|收款|金融|钱包|錢包|股票|取引|決済|支払/i,
  piano: /\b(?:plans?|planning|roadmap|breakdown|break down|milestones?|strategy|schedule)\b|规划|規劃|计划|計劃|拆解|分解|排程|路线图|路線圖|計画|企画|タスク分割/i,
  posta: /\b(?:e-?mails?|mail|messag(?:e|es|ing)|chat|support|reply|customer service|communication|slack)\b|邮件|郵件|訊息|消息|沟通|溝通|客服|回复|回覆|通知|メール|連絡|返信|メッセージ|サポート/i,
  riparo: /\b(?:fix(?:es|ing)?|bugs?|bugfix(?:es)?|debug(?:ging)?|hotfix|repair|troubleshoot(?:ing)?|crash)\b|修复|修復|修补|修補|修正|排错|除錯|调试|故障|バグ|不具合|デバッグ/i
}

export function mestiereDi(a) {
  const titolo = stringa(a?.nome) || stringa(a?.titolo)
  let migliore = 'generico', massimo = 0
  for (const nome of MESTIERI) {
    const re = parole[nome]
    if (!re) continue
    const punti = (re.test(titolo) ? 4 : 0) + (re.test(stringa(a?.scheda)) ? 2 : 0) + (re.test(stringa(a?.dettaglio)) ? 1 : 0)
    if (punti > massimo) {
      massimo = punti
      migliore = nome
    }
  }
  return migliore
}

const segmenti = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null
function tronca(s, max) {
  if (!Number.isFinite(max) || s.length <= max) return s
  const limite = Math.floor(max)
  if (limite < 1) return ''
  // Si legge solo fino al primo grafema in più. Anche i puntini occupano un posto.
  let n = 0, fine = 0
  for (const parte of segmenti ? segmenti.segment(s) : s) {
    if (++n > limite) return s.slice(0, fine).trimEnd() + '…'
    if (n < limite) fine += segmenti ? parte.segment.length : parte.length
  }
  return s
}

export function pulito(testo, max) {
  const s = stringa(testo)
    .replace(/^[ \t]*(?:#{1,6}|[-*+•]|\d+[.)]|>)[ \t]+(?:\[[ xX]\][ \t]+)?/gm, '')
    .replace(/!?\[([^\[\]\n]*)\]\((?:[^()\n]|\([^()\n]*\))*\)/g, '$1')
    .replace(/\*\*|__|`+|~~/g, '')
    .replace(/\s+/g, ' ').trim()
  return tronca(s, max)
}

function breveDi(nome, server, max = 32) {
  const coda = server && ' (' + server + ')'
  const base = (coda && nome.endsWith(coda) && nome.length > coda.length ? nome.slice(0, -coda.length) : nome).trim()
  const s = base.replace(/^(?:\s|\p{Extended_Pictographic}|\p{Regional_Indicator}|\p{Emoji_Modifier}|[\u200d\ufe0f]|[0-9#*]\ufe0f?\u20e3)+/u, '') || base
  if (/^https?:\/\/\S+$/i.test(s)) {
    try {
      const url = new URL(s)
      const fine = url.pathname.split('/').filter(Boolean).pop()
      // Orca accorcia i titoli lunghi: qui i puntini finirebbero attaccati a un nome che è già intero.
      return tronca((fine ? decodeURIComponent(fine) : url.hostname).replace(/(.)(?:…|\.{3})$/, '$1'), max)
    } catch { /* Un URL incompleto rimane un titolo. */ }
  }
  return tronca(s, max)
}

export function chiaveAttore(a, stanza) {
  const nome = stringa(a?.nome)
  return a?.bot ? `bot:${stringa(stanza)}/${nome}` : stringa(a?.terminale) || `${stringa(stanza)}/${nome}/${stringa(a?.cartella)}`
}

function bersaglio(a, b) {
  const terminale = stringa(a.terminale) || null
  if (b && (b.sessione || !terminale)) {
    const percorso = stringa(b.sessione?.percorso) || stringa(b.casaPercorso) || null
    const server = stringa(b.server?.via), bot = stringa(b.id), chat = stringa(b.chatHome?.id)
    if (percorso || (bot && (server || chat))) {
      return { percorso, terminale: null, ...(server && { server }), ...(bot && (server || chat) && { bot }), ...(bot && chat && { chat }) }
    }
  }
  const percorso = stringa(a.cartella) || null, server = stringa(a.server)
  return percorso || terminale ? { percorso, terminale, ...(server && { server }) } : null
}

function insieme(a, b, sub, coda) {
  if (a.statoVecchio || a.esce || a.stato === 'errore') return false
  const lavora = b && !b.inPausa && (
    b.sessione?.stato === 'al lavoro' ||
    lista(b.worker).some((w) => lista(w?.agenti).some((g) => g?.stato === 'al lavoro')) ||
    lista(b.item).some((i) => lista(i?.consegne).some((c) => c?.stato === 'working'))
  )
  return Boolean((lavora && lista(b.item).some(coda.aspetta)) ||
    (a.stato === 'aspetta te' && (lavora || sub)))
}

/**
 * The items of the bots as the Queue has them (`coda`, src/norma.ts): the key a choice needs, the item's row, whether Orca
 * snoozed it, and when every choice on it went out. The queue row says whose item it is by the bot's id: two bots can
 * have one name. `aspetta`: it still waits on the person, neither snoozed nor sent; sent, and not picked up in ten minutes,
 * it waits again.
 */
function leggiCoda(q) {
  const c = q?.coda, ora = numero(q?.quando), noti = new Map(), file = new Map(), voci = new Map()
  for (const f of lista(c?.fila)) if (f?.tipo === 'item') file.set(stringa(f.botId) + '\n' + stringa(f.uid), f.uid)
  for (const v of [...lista(c?.voci), ...lista(c?.altre)]) if (record(v)) voci.set(v.uid, v)
  for (const b of lista(q?.bot).filter(record)) for (const i of lista(b.item).filter(record)) {
    const suo = stringa(b.id), breve = stringa(i.uid), intero = suo + ':' + breve
    const riga = file.get(suo + '\n' + intero) ?? file.get(suo + '\n' + breve)
    const voce = voci.get(riga) ?? (riga === undefined && [intero, breve].map(k => voci.get(k)).find(v => v?.bot === b.nome)) ?? null
    const inviata = numero(voce?.inviata?.quando)
    noti.set(i, {
      uid: riga ?? (voce?.uid || (c?.diTutti ? intero : breve)), voce: voce || null,
      rinviato: ora !== null && numero(i.rinviataA) !== null && i.rinviataA > ora,
      mandata: inviata !== null && !voce.inviata.fermo ? inviata : null, ferma: inviata !== null && voce.inviata.fermo ? inviata : null
    })
  }
  const di = i => noti.get(i) || { uid: stringa(i?.uid), voce: null, rinviato: false, mandata: null, ferma: null }
  return { di, aspetta: i => { const n = di(i); return i?.stato === 'needs_you' && !n.rinviato && n.mandata === null } }
}

/** The items of a bot Orca still counts as open (it writes `canceled`; the other spellings as in src/norma.ts), as the details list them. */
export function aperti(q, b) {
  const coda = leggiCoda(q)
  return lista(b?.item).filter(i => record(i) && !['done', 'closed', 'canceled', 'cancelled'].includes(i.stato)).map(i => {
    const n = coda.di(i)
    return { numero: numero(i.numero), titolo: pulito(i.titolo, 120), stato: n.rinviato ? 'snoozed' : n.mandata !== null && i.stato === 'needs_you' ? 'sent' : i.stato }
  })
}

function hash(s) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}

const stati = new Map([['al lavoro', 'lavoro'], ['aspetta te', 'aspetta'], ['errore', 'errore'], ['finito', 'finito']])
const ordine = ['aspetta', 'errore', 'lavoro', 'finito', 'riposo']
const sveglio = (a) => ordine.indexOf(a.stato) < 3

const numero = (v) => Number.isFinite(v) ? v : null
const valido = (x, n) => Number.isInteger(x) && x >= 0 && x < n
export const PERSONAGGI = 19
const PICCOLO = 15, ASSISTENTE = 16
/** The cats a person can pick: all but the kittens' own, which `assegna` would take back. */
export const SCEGLIBILI = Array.from({ length: PERSONAGGI }, (_, i) => i).filter(p => p !== PICCOLO)
/** Picked by hand only: nobody gets one of these by itself, so the faces already given out stay as they are. */
export const A_MANO = [18]
const comuni = SCEGLIBILI.filter(p => p !== ASSISTENTE && !A_MANO.includes(p))
/** A face its owner can keep: a common one, or a special one picked by hand. */
const tenibile = (f) => comuni.includes(f.p) || (f.mio === true && SCEGLIBILI.includes(f.p))
const voltoValido = (f) => record(f) && valido(f.p, PERSONAGGI) && valido(f.v, 6) && numero(f.visto) !== null && f.visto >= 0

function preferito(chiavi, volti, q) {
  const manuale = chiavi.find(k => voltoValido(volti?.[k]) && volti[k].mio === true && volti[k].p === ASSISTENTE)
  if (manuale) return manuale
  const bot = chiavi.filter(k => k.startsWith('bot:') && !(voltoValido(volti?.[k]) && volti[k].mio === true))
  const nome = stringa(q?.coda?.bot).toLowerCase()
  return (nome && bot.find(k => k.toLowerCase().endsWith('/' + nome))) ||
    bot.find(k => k.slice(k.indexOf('/') + 1).includes('助理')) ||
    bot.find(k => voltoValido(volti?.[k]) && volti[k].p === ASSISTENTE)
}

// Only the people present compete for colours. Absent people keep their
// assignments for a week, or for as long as Orca lists them (`noti`), without
// influencing the next allocation. At most 400 are kept, the latest seen; those
// picked by hand, the bots and whoever is present are never dropped.
export function assegna(volti, chiavi, opzioni = {}) {
  const ora = numero(opzioni?.ora) ?? 0
  const presenti = new Set(lista(chiavi).filter(stringa).sort()), noti = new Set(opzioni?.noti)
  const fisso = (k, f) => f.mio === true || k.startsWith('bot:')
  const tutti = new Map(Object.entries(record(volti) ? volti : {}).filter(([k, f]) =>
    k && voltoValido(f) && (fisso(k, f) || noti.has(k) || ora - f.visto < 7 * 86400000)))
  const speciale = preferito([...presenti], Object.fromEntries(tutti), opzioni?.q ?? opzioni)
  const usi = comuni.map(() => 0), colori = usi.map(() => Array(6).fill(0))
  const meno = (v, seme) => {
    const min = Math.min(...v)
    let i = seme % v.length
    while (v[i] !== min) i = (i + 1) % v.length
    return i
  }
  for (const k of presenti) {
    const f = tutti.get(k)
    if (k === speciale && f?.mio !== true) {
      tutti.set(k, { p: ASSISTENTE, v: f?.p === ASSISTENTE ? f.v : 0, visto: ora })
      continue
    }
    if (!f) continue
    const i = comuni.indexOf(f.p)
    if (!tenibile(f)) {
      tutti.delete(k)
      continue
    }
    tutti.set(k, { ...f, visto: ora })
    if (i >= 0) {
      usi[i]++
      colori[i][f.v]++
    }
  }
  for (const k of presenti) {
    if (tutti.has(k)) continue
    const i = meno(usi, hash(k)), v = meno(colori[i], 0)
    tutti.set(k, { p: comuni[i], v, visto: ora, ...(volti?.[k]?.mio === true && { mio: true }) })
    usi[i]++
    colori[i][v]++
  }
  // Migrate old cached entries too, without consuming a present actor's colour.
  for (const [k, f] of tutti) if (f.p === PICCOLO) tutti.set(k, { ...f, p: comuni[hash(k) % comuni.length] })
  let n = 0
  return Object.fromEntries([...tutti].sort(([a, x], [b, y]) =>
    Number(presenti.has(b)) - Number(presenti.has(a)) || y.visto - x.visto || confronta(a, b))
    .filter(([k, f]) => fisso(k, f) || n++ < 400 || presenti.has(k)))
}

function indiceExtra(extra) {
  const m = new Map()
  for (const e of lista(extra?.agenti).filter(record)) {
    for (const k of new Set([e.sessione, ...lista(e.chiavi)].filter(stringa))) {
      // Never route a reply by an ambiguous name/folder.
      m.set(k, m.has(k) && m.get(k) !== e ? null : e)
    }
  }
  return (a, b) => {
    if (a.server || b?.server) return null
    const chiavi = [a.sessione, a.terminale, a.chat, b?.chatHome?.id, b?.sessione?.terminale].filter(stringa)
    if (!chiavi.length && stringa(a.nome) && stringa(a.cartella)) return m.get(a.nome + '/' + a.cartella) || null
    for (const k of chiavi) {
      if (m.has(k)) return m.get(k)
      const id = k.replace(/^orca_session_id:/, '')
      if (m.has(id)) return m.get(id)
    }
    return null
  }
}

/** Only the seconds are known, not the start: worked out at every reading, it would move a little each time. */
const stimato = (a) => numero(a.da) === null && numero(a.daSecondi) !== null

/**
 * What one snapshot does not say about the one before: who is who, and when a wait began. `prima` is what this returned
 * last time. Without a terminal an agent is known by its title: when the title changes, it keeps the key it had. A wait
 * known only by its seconds keeps the start worked out first, until the seconds go back: then it is another wait. So does
 * the end of who has stopped, or the time left in the hall would waver. `nato`: when somebody was listed for the first
 * time, null for who was there when the hall opened. `capo`: the session that sent it, as it was last known.
 */
export function continuita(passata, q, extra) {
  const prima = passata ?? new Map(), trova = indiceExtra(extra), ora = new Map()
  const deiBot = new Set(lista(q?.bot).flatMap(b => lista(b?.figli)).map(f => stringa(f?.chiave)).filter(k => k.startsWith('t:')).map(k => k.slice(2)))
  for (const p of lista(q?.progetti).filter(record)) for (const a of lista(p.agenti).filter(record)) {
    const k = chiaveAttore(a, p.nome), senza = !a.bot && !stringa(a.terminale), e = a.bot ? null : trova(a)
    if (!ora.has(k)) ora.set(k, {
      chiave: k, noto: Boolean(e), capo: stringa(e?.capo), nato: passata || (!e && deiBot.has(a.terminale)) ? numero(q.quando) : null,
      sessione: senza ? stringa(e?.sessione) : '', da: null, stato: a.stato, secondi: a.stato !== 'al lavoro' && stimato(a) ? a.daSecondi : null,
      posto: senza && stringa(a.cartella) ? JSON.stringify([p.nome, a.cartella, a.agente, a.server]) : ''
    })
  }
  const spariti = [...prima].filter(([k, v]) => v.posto && !ora.has(k)).map(([, v]) => v)
  const era = new Map([...ora].filter(([k]) => prima.has(k)).map(([k, x]) => [x, prima.get(k)]))
  const lega = (x, v) => { era.set(x, v); spariti.splice(spariti.indexOf(v), 1) }
  let nuovi = [...ora.values()].filter(x => x.posto && !era.has(x))
  for (const x of nuovi) { const v = spariti.find(v => x.sessione && v.sessione === x.sessione); if (v) lega(x, v) }
  // Where a session is missing: one title gone and one come, in the same folder and with the same kind of agent.
  nuovi = nuovi.filter(x => !era.has(x))
  for (const x of nuovi) {
    const v = spariti.filter(v => v.posto === x.posto)
    if (v.length === 1 && !(x.sessione && v[0].sessione) && nuovi.filter(y => y.posto === x.posto).length === 1) lega(x, v[0])
  }
  const prese = new Set()
  for (const [x, v] of era) {
    x.chiave = v.chiave; x.sessione ||= v.sessione; x.nato = v.nato
    // A reading that has already lost somebody still listed says nothing new of who sent it.
    if (!x.noto) x.capo = v.capo
    if (x.stato === v.stato && x.secondi !== null && v.secondi !== null && x.secondi >= v.secondi) x.da = v.da
    prese.add(x.chiave)
  }
  for (const x of ora.values()) {
    // Somebody new may come with the title another one had at first: that key is still taken.
    if (!era.has(x)) { while (prese.has(x.chiave)) x.chiave += '+'; prese.add(x.chiave) }
    if (x.secondi !== null && numero(q.quando) !== null) x.da ??= q.quando - x.secondi * 1000
  }
  return ora
}

/**
 * Who stays out of the hall for now: the list of who is there and the reading of who sent whom (`extra`) are taken at
 * different moments, so somebody new can be listed before it is known who sent it. Shown at once it would sit under nobody, and then
 * move. It comes in with the first reading begun after it was listed, whatever that says, or after `ATTESA_CAPO`; and so
 * does whoever it has sent. Nobody's parent is ever guessed. `incerto`: that reading knows it, but its task is not in its chat yet.
 */
function sospesi(q, { extra, memoria, ora }) {
  const via = new Set(), letto = numero(extra?.letto) ?? numero(extra?.quando) ?? Infinity, sessioni = new Set(), nuovi = []
  if (!memoria || !lista(extra?.agenti).length) return via
  const trova = indiceExtra(extra)
  for (const p of lista(q?.progetti).filter(record)) for (const a of lista(p.agenti).filter(record)) {
    const x = memoria.get(chiaveAttore(a, p.nome))
    // Of the agents on a server this reading never says anything.
    if (a.bot || a.server || numero(x?.nato) === null || (letto >= x.nato && !trova(a)?.incerto) || (numero(ora) ?? x.nato) - x.nato >= ATTESA_CAPO) continue
    const sessione = stringa(trova(a)?.sessione)
    if (x.capo) nuovi.push({ a, sessione, capo: x.capo })
    else { via.add(a); if (sessione) sessioni.add(sessione) }
  }
  for (let n = -1; n !== via.size;) {
    n = via.size
    for (const { a, sessione, capo } of nuovi) if (sessioni.has(capo)) { via.add(a); if (sessione) sessioni.add(sessione) }
  }
  return via
}

function attore(a, b, chiave, ora, e, volto, quando, noto, coda) {
  const attesaDa = noto?.da
  const botId = stringa(b?.id) || null, impronta = stringa(b?.fotoSua?.impronta), emoji = stringa(b?.emoji)
  const nome = stringa(a.nome), server = stringa(a.server) || stringa(b?.server?.nome)
  const sub = a.vecchio == null && !a.statoVecchio && Number.isInteger(a.subAttivi) && a.subAttivi > 0 ? a.subAttivi : 0
  const turno = record(e?.turno) ? e.turno : null
  const fine = numero(turno?.fine), inizio = numero(turno?.da)
  const termine = turno?.esito === 'corso' ? numero(ora) : fine
  const durata = termine !== null && inizio !== null && termine >= inizio ? termine - inizio : null
  const seme = hash(chiave), voltoOk = voltoValido(volto)
  const anche = insieme(a, b, sub, coda)
  let stato = anche ? 'aspetta' : stati.get(a.stato) || 'riposo'
  // Done, opened or not: for how long, `congeda` says.
  if (turno?.esito === 'riuscito' && stato === 'riposo') stato = 'finito'
  if (e?.nonLetto && turno?.esito === 'fallito') stato = 'errore'
  if (lista(e?.domande).some(d => ['domanda', 'permesso', 'piano'].includes(d?.tipo)) ||
    lista(b?.item).some(coda.aspetta)) stato = 'aspetta'
  const domanda = pulito(a.domanda, 600), testo = pulito(a.dettaglio, 600)
  // L'inizio dell'attesa deve essere lo stesso anche se le due viste disegnano il quadro in momenti diversi.
  const riferimento = stato === 'aspetta' ? numero(quando) ?? ora : ora
  const da = turno?.esito === 'corso' && inizio !== null ? inizio : Number.isFinite(a.da) ? a.da : attesaDa ?? (Number.isFinite(riferimento) && Number.isFinite(a.daSecondi) ? riferimento - a.daSecondi * 1000 : null)
  return {
    chiave, nome, breve: breveDi(nome, server), titolo: breveDi(nome, server, 96), bot: Boolean(a.bot), botId, stato, anche,
    capo: stringa(e ? e.capo : noto?.capo) || null,
    // Of a bot, the chat its cat stands for: its Home (`casa`), or one with a title.
    casa: Boolean(a.bot && stringa(e?.sessione) && stringa(b?.chatHome?.id).replace(/^(?:chat|orca_session_id):/, '') === e.sessione), chat: a.bot ? stringa(e?.chat) : '',
    aiutanti: lista(e?.aiutanti).filter(record).slice(0, 24), altri: { agenti: numero(e?.altri?.agenti) ?? 0, comandi: numero(e?.altri?.comandi) ?? 0 },
    sotto: 0, partito: false, ...(e?.bada === true && { bada: true }),
    // When it stopped: the end of its turn, or else the start of the state it is in. Seconds count from the reading they came with.
    cessato: fine ?? numero(a.da) ?? attesaDa ?? (numero(a.daSecondi) === null || numero(quando ?? ora) === null ? null : (quando ?? ora) - a.daSecondi * 1000),
    attivita: 'lavora', domandaBreve: tronca(domanda, 60),
    mestiere: mestiereDi(a), fa: tronca((stato === 'aspetta' && domanda) || testo, 90), testo, domanda, da,
    agente: stringa(a.agente), modello: stringa(a.modello) || stringa(e?.modello), sforzo: stringa(a.sforzo) || stringa(e?.sforzo),
    contesto: numero(a.contesto) ?? numero(e?.contesto), richiesta: stringa(e?.richiesta),
    strumento: e?.strumento ?? null, turno, fine, durata, todo: e?.todo ?? null, pr: e?.pr ?? null,
    sessione: stringa(e?.sessione) || null, risponde: Boolean(e?.sessione && e.risponde === true),
    contestoPct: Number.isFinite(a.contestoPct) ? a.contestoPct : null, sub, ruolo: stringa(a.ruolo),
    scheda: stringa(a.scheda), inSfondo: Boolean(a.inSfondo), server, apri: bersaglio(a, b),
    foto: botId && impronta ? { tipo: 'sua', bot: botId, impronta } : emoji ? { tipo: 'emoji', testo: emoji } : null,
    personaggio: voltoOk && (volto.p === ASSISTENTE || tenibile(volto)) ? volto.p : comuni[seme % comuni.length], variante: voltoOk ? volto.v : (seme >>> 8) % 6, seme
  }
}

// Un team da solo non cambia la stanza. La chiave dell'attore è già quella
// della stanza originale e non cambia nemmeno quando si rinomina il team.
function perTeam(p, team) {
  if (team.length < 2) return [p]
  const gruppi = new Map(), altri = [], assegnati = new Set()
  for (const a of p.attori) {
    const t = a.botId && team.find((t) => lista(t.bot).includes(a.botId))
    if (!t) altri.push(a)
    else {
      if (!gruppi.has(t)) gruppi.set(t, [])
      gruppi.get(t).push(a)
      assegnati.add(a.nome.toLowerCase())
    }
  }
  if (gruppi.size < 2) return [p]
  const stanze = Array.from(gruppi, ([t, attori]) => ({ nome: p.nome + ' · ' + stringa(t.nome), da: p.nome, posto: team.indexOf(t), attori }))
  const schede = p.schede.filter((s) => !assegnati.has(stringa(s).toLowerCase()))
  if (altri.length || schede.length) stanze.push({ nome: p.nome, schede, attori: altri })
  return stanze
}

export function scena(q, opzioni = {}) {
  const ora = opzioni?.ora ?? q?.quando ?? opzioni?.extra?.quando
  const trova = indiceExtra(opzioni?.extra), coda = leggiCoda(q)
  const bot = new Map(lista(q?.bot).filter((b) => stringa(b?.nome)).map((b) => [b.nome.toLowerCase(), b]))
  const team = lista(q?.team).filter(record), fuori = sospesi(q, { ...opzioni, ora })
  const scelti = new Map(), vuote = [], stanze = [], stimati = new Set()
  const conti = { tutti: 0, lavoro: 0, aspetta: 0, errore: 0, finito: 0, riposo: 0 }
  const progetti = lista(q?.progetti).filter(record).map((p) => {
    const nome = stringa(p.nome)
    const attori = lista(p.agenti).filter((a) => record(a) && !fuori.has(a)).map((a) => {
      const noto = opzioni?.memoria?.get(chiaveAttore(a, nome)), chiave = noto?.chiave ?? chiaveAttore(a, nome)
      const b = a.bot && bot.get(stringa(a.nome).toLowerCase())
      const nuovo = attore(a, b, chiave, ora, trova(a, b), opzioni?.volti?.[chiave], q.quando, noto, coda)
      if (stimato(a)) stimati.add(nuovo)
      const prima = scelti.get(chiave)
      if (!prima || ordine.indexOf(nuovo.stato) < ordine.indexOf(prima.stato)) scelti.set(chiave, nuovo)
      return nuovo
    })
    return { nome, schede: lista(p.schede), attori }
  })
  for (const p of progetti) {
    p.attori = p.attori.filter((a) => scelti.get(a.chiave) === a)
    for (const stanza of perTeam(p, team)) {
      if (stanza.attori.length) stanze.push(stanza)
      else vuote.push({ nome: stanza.nome, schede: stanza.schede.length })
    }
  }
  const copie = new Map()
  const progettiVisibili = stanze.map(({ nome, attori, da, posto }) => {
    const n = copie.get(nome) || 0
    copie.set(nome, n + 1)
    attori.sort((a, b) => confronta(a.chiave, b.chiave))
    return { id: nome + ':' + n, nome, capo: null, attori, botte: attori.some(a => a.bot), ...(da !== undefined && { da, posto }) }
  })
  const tutte = daFare(q, progettiVisibili, opzioni?.extra, stimati, coda, opzioni?.consegne, fuori)
  // While somebody is waited for, whoever led a squad the time before (`file`) may be the one that sent it: it keeps its place.
  const gruppi = squadre(progettiVisibili, scelti, bot, !lista(opzioni?.extra?.agenti).length, fuori.size ? opzioni?.file : null)
  congeda(scelti, gruppi, ora, opzioni?.partiti)
  // The card of an error goes with it.
  const vale = r => { const a = r.tipo === 'errore' && scelti.get(r.chiave); return !a || (a.stato === 'errore' && !a.partito) }
  const richieste = tutte.filter(r => r.mandata === null && vale(r)), mandate = tutte.filter(r => r.mandata !== null)
  for (const r of richieste.slice().reverse()) {
    const a = scelti.get(r.chiave)
    if (a) a.domandaBreve = r.breve
  }
  const speciale = preferito([...scelti.keys()].sort(), opzioni?.volti, q)
  for (const a of scelti.values()) {
    if (a.chiave === speciale) a.personaggio = ASSISTENTE
    else if (a.personaggio === ASSISTENTE && opzioni?.volti?.[a.chiave]?.mio !== true) a.personaggio = comuni[a.seme % comuni.length]
  }
  conti.tutti = scelti.size
  for (const a of scelti.values()) conti[a.stato]++
  const attivo = a => !a.partito && (sveglio(a) || a.attivita === 'veglia' || a.aiutanti.some(x => x.stato === 'lavoro'))
  const posto = g => g.tiene || (g.capo && attivo(g.capo)) || g.attori.some(attivo) ? (g.capo ? 0 : 1) : 2
  // With Orca's groups the rooms made out of one («Bots · <group>») follow the sidebar, as in the classic Office.
  const barra = record(q?.barra) ? (a, b) => confronta(a.da ?? a.nome, b.da ?? b.nome) || confronta(a.posto ?? Infinity, b.posto ?? Infinity) : () => 0
  gruppi.sort((a, b) => posto(a) - posto(b) || barra(a, b) || confronta(a.nome, b.nome) || confronta(a.id, b.id))
  return { gruppi, vuote, conti, richieste, mandate }
}

/**
 * Lets go of those who ended long enough ago (`RESTA`): `partito` is who is not in the hall any more. A worker of a bot,
 * at any depth, or a chat that failed leaves for good; any other chat that ended is at rest from then on. Whoever has
 * something going on, itself or further down, stays, and so do the bots. `partiti`: who had already left, and when
 * (`partenze`): only something that ended after that brings it back.
 */
function congeda(scelti, gruppi, ora, partiti) {
  const sopra = a => scelti.get(a.capo), occupati = new Set()
  for (const a of scelti.values()) {
    if (!['lavoro', 'aspetta'].includes(a.stato) && a.attivita !== 'veglia' && !a.sub && !a.aiutanti.length && !(a.stato === 'finito' && a.turno?.esito === 'corso')) continue
    for (let x = a; x && !occupati.has(x); x = sopra(x)) occupati.add(x)
  }
  for (const a of scelti.values()) {
    if (a.stato === 'lavoro' || a.stato === 'aspetta') continue
    let delBot = sopra(a)
    while (delBot && !delBot.bot) delBot = sopra(delBot)
    const suo = Boolean(delBot && !a.bot), male = a.stato === 'errore' || a.turno?.esito === 'fallito'
    // The error of a bot's worker whose chat was opened is no error any more: it leaves like one that is done.
    const resta = !male || (suo && a.stato !== 'errore') ? RESTA.finito : suo ? RESTA.errore : RESTA.erroreSolo
    // An end nobody knows is an old one. Without a clock no time goes by.
    const vecchio = numero(ora) !== null && (a.cessato === null || ora - a.cessato >= resta)
    if (!a.bot && !occupati.has(a)) {
      const via = partiti?.get(a.chiave)
      a.partito = (vecchio && (suo || male)) || (via !== undefined && !(a.cessato > via))
    }
    // Who has left keeps its last word for the details; who is still here has no more to celebrate or to complain about.
    if (vecchio && (!a.partito || a.sotto)) a.stato = 'riposo'
  }
  for (const g of gruppi) {
    const finiti = [g.capo, ...g.attori].filter(a => a?.stato === 'finito' && !a.bot && !a.partito && !occupati.has(a))
    const posti = RESTA.folla - (finiti[0] && finiti[0] === g.capo ? 1 : 0)
    finiti.filter(a => a !== g.capo).sort((a, b) => b.cessato - a.cessato || confronta(a.chiave, b.chiave)).slice(posti).forEach(a => { a.partito = true })
  }
}

/** Who is out of the hall, and since when, for the next `scena`: only of those Orca still lists. */
export function partenze(prima, s, ora) {
  const via = new Map()
  for (const g of lista(s?.gruppi)) for (const a of [g.capo, ...g.attori]) if (a?.partito) via.set(a.chiave, prima?.get(a.chiave) ?? ora)
  return via
}

/**
 * The same seats as the time before (`prima`: the keys of each squad, in order): whoever comes in, or else the last of the
 * squad, takes the seat of who left. In the order of the keys everybody after it would move by one.
 */
export function stessiPosti(prima, gruppi) {
  return gruppi.map(g => {
    const era = prima?.get(g.id)
    if (!era) return g
    const qui = new Map(g.attori.map(a => [a.chiave, a])), nuovi = g.attori.filter(a => !era.includes(a.chiave))
    const fila = era.map(k => qui.get(k) ?? nuovi.shift() ?? null)
    fila.push(...nuovi)
    for (let i = 0; i < fila.length; i++) while (!fila[i] && fila.length > i) { const x = fila.pop(); if (x) fila[i] = x }
    return { ...g, attori: fila }
  })
}

/**
 * Chi si vede in scena: chi lavora, aspetta, ha un errore o ha appena finito, finché non se ne va (`congeda`); i bot,
 * sempre; di chi riposa solo i `max` più recenti. Un capo resta finché ha qualcuno intorno. `nascosti`: quanti non
 * compaiono, di ogni stato.
 */
export function recenti(s, max = RESTA.riposo) {
  const tutti = lista(s?.gruppi).flatMap(g => [g.capo, ...lista(g.attori)]).filter(Boolean)
  const fermo = a => !a.partito && a.stato === 'riposo' && !a.bot && a.attivita !== 'veglia' && !lista(a.aiutanti).some(x => x?.stato === 'lavoro')
  const quando = a => numero(a.fine) ?? numero(a.da) ?? 0
  const via = new Set([...tutti.filter(a => a.partito), ...tutti.filter(fermo).sort((a, b) => quando(b) - quando(a) || confronta(a.chiave, b.chiave)).slice(max)])
  const gruppi = [], conti = { ...s?.conti }
  for (const g of lista(s?.gruppi)) {
    const attori = g.attori.filter(a => !via.has(a))
    const capo = g.capo && via.has(g.capo) && !attori.length && !g.tiene ? null : g.capo
    if (capo) via.delete(capo)
    if (capo || attori.length) gruppi.push({ ...g, capo, attori })
  }
  for (const a of via) conti[a.stato] = Math.max(0, (conti[a.stato] || 0) - 1)
  return { ...s, gruppi, nascosti: via.size, conti }
}

function indice(scena) {
  const attori = new Map()
  for (const stanza of lista(scena?.gruppi)) {
    if (stringa(stanza?.capo?.chiave)) attori.set(stanza.capo.chiave, stanza.capo)
    for (const a of lista(stanza?.attori)) if (stringa(a?.chiave)) attori.set(a.chiave, a)
  }
  return attori
}

export function differenze(prima, dopo) {
  const da = indice(prima), a = indice(dopo)
  const entrati = [], usciti = [], cambiati = []
  for (const [chiave, nuovo] of a) {
    const precedente = da.get(chiave)
    if (!precedente) entrati.push(chiave)
    else if (precedente.stato !== nuovo.stato) cambiati.push({ chiave, da: precedente.stato, a: nuovo.stato })
  }
  for (const [chiave, vecchio] of da) if (!a.has(chiave)) usciti.push(vecchio)
  return { entrati, usciti, cambiati }
}

function quesiti(domande) {
  return lista(domande).map(q => {
    const opzioni = lista(q?.opzioni).map(o => ({ etichetta: stringa(o?.etichetta), dettaglio: stringa(o?.dettaglio) }))
    return { testo: stringa(q?.testo || q?.chiede), multi: Boolean(q?.multi),
      consigliata: valido(q?.consigliata, opzioni.length) ? q.consigliata : null, opzioni }
  })
}

export function chiaveBozza(r) {
  return r.tipo === 'attesa' || r.tipo === 'messaggio' ? JSON.stringify([r.id, r.sessione]) : r.id
}

export function testoRisposta(r, qi, oi) {
  const domande = lista(r?.quesiti)
  const q = domande[qi], scelta = stringa(q?.opzioni?.[oi]?.etichetta)
  if (!scelta) return null
  const prefisso = numero(r?.item?.numero) === null ? '' : 'Item ' + r.item.numero + ': '
  return (prefisso + (domande.length > 1 ? stringa(q.testo) + ' → ' : '') + scelta).replace(/\s+/g, ' ').trim()
}

/**
 * Where a choice on a request lands, as in `invia` (src/worker.ts): in the chat of the item when the item is of the bot
 * that gets it and that chat is not of a group of bots, otherwise in the Home chat of that bot. `altrove`: it is not the
 * chat of the item, so the button that opens it says whose it is.
 */
const arrivo = (b, nellItem, apri) => ({ nome: stringa(b.nome), altrove: !nellItem, apri: nellItem ? apri : bersaglio({}, b) })
const botCon = (q, id) => stringa(id) && lista(q?.bot).find(b => record(b) && stringa(b.id).toLowerCase() === stringa(id).toLowerCase())

/**
 * Who really got a choice, from what the worker noted when it left (`gilda.consegne`): `quando` is when the worker says it
 * was sent, a moment before the note; with `dal` it is the last one from then on, for a send Orca never confirmed.
 * Null: nobody knows, and nobody is named.
 */
export function ricevente(q, consegne, r, { quando = null, dal = null }) {
  const sue = lista(consegne).filter(c => c?.numero === r?.numero && stringa(c.server) === stringa(r?.server) && c.quando >= (quando ?? dal) && (quando === null || c.quando - quando < 10000))
  const c = quando === null ? sue.at(-1) : sue.sort((x, y) => x.quando - y.quando)[0], b = c && botCon(q, c.bot)
  return b ? arrivo(b, c.nellItem, r.apri) : null
}

/**
 * The options the worker remembers as sent, by question: `{ scelte, quando, verso }`. Its keys are those of `chiaveScelta`
 * in norma.ts. `verso`, who got them, only when it is known of every one; if they are several, the chat is of the last.
 */
function inviate(q, uid, evento, qs, chi) {
  const fuori = {}
  qs.forEach((d, n) => {
    const chiavi = d.multi ? d.opzioni.map((_, o) => `${uid}:${evento}:${n}:${o}`) : [`${uid}:${evento}:${n}`]
    const mandate = chiavi.map(k => q?.scelte?.[k]).filter(s => valido(s?.o, d.opzioni.length))
    if (!mandate.length) return
    const versi = mandate.slice().sort((x, y) => (numero(x.quando) ?? 0) - (numero(y.quando) ?? 0)).map(chi)
    fuori[n] = { scelte: mandate.map(s => s.o), quando: Math.max(...mandate.map(s => numero(s.quando) ?? 0)),
      ...(versi.every(Boolean) && { verso: { ...versi.at(-1), nome: [...new Set(versi.map(v => v.nome))].join(', ') } }) }
  })
  return fuori
}

// Specific requests take precedence over the matching summary or plain
// waiting state. Two different questions for one person remain distinct.
// An item with all its choices sent is in the list too, with `mandata`: it does not wait on the person, but it can be shown.
function daFare(q, gruppi, extra, stimati, coda, consegne, fuori) {
  const assenti = new Set([...fuori].map(a => stringa(a.terminale)).filter(Boolean))
  const attori = gruppi.flatMap(g => g.attori)
  const dove = new Map(gruppi.flatMap(g => g.attori.map(a => [a, g.nome])))
  const viste = new Map(), coperti = new Set(), chiedono = new Set(), eventi = new Set(), sessioni = new Set()
  const versoBot = b => q?.invioScelte?.suo ? b.nome : q?.invioScelte?.manca ? null : stringa(q?.invioScelte?.bot)
  const riceve = b => q?.invioScelte?.suo ? b : botCon(q, q?.invioScelte?.id)
  const aggiungi = (a, x) => {
    if (viste.has(x.id)) return
    const sessione = x.sessione || a?.sessione || null
    const modo = x.soloLi ? 'apri' : x.item?.uid && x.item.evento && x.quesiti.some(d => d.opzioni.length) ? 'scelta'
      : x.tipo === 'attesa' && a?.risponde ? 'messaggio' : 'apri'
    const titolo = stringa(x.titolo) || a?.domanda || a?.fa || a?.nome || ''
    const breve = pulito(x.quesiti?.[0]?.testo, 60) || pulito(titolo, 60)
    viste.set(x.id, {
      id: x.id, tipo: x.tipo, chiave: a?.chiave ?? null, chi: x.chi || a?.nome || '', dove: x.dove || dove.get(a) || '',
      titolo, breve, contesto: stringa(x.contesto),
      quesiti: x.quesiti || [], da: numero(x.da) ?? a?.da ?? null, modo, apri: x.apri || a?.apri || null,
      item: x.item || null, inviate: x.inviate || {}, sessione,
      mandata: x.mandata ?? null, ferma: x.ferma ?? null, verso: x.verso ?? null, destino: x.destino ?? null, server: x.server ?? ''
    })
    if (a) {
      coperti.add(a)
      if (viste.get(x.id).mandata === null) {
        chiedono.add(a)
        if (x.tipo !== 'errore') a.stato = 'aspetta'
      }
    }
  }
  for (const b of lista(q?.bot).filter(record)) {
    const a = attori.find(a => a.bot && (b.id ? a.botId === b.id : a.nome === b.nome))
    for (const i of lista(b.item)) {
      const { uid, voce, rinviato, mandata, ferma } = coda.di(i)
      if (i?.stato !== 'needs_you' || rinviato) continue
      const d = i.domanda, evento = stringa(d?.evento)
      const intero = stringa(b.id) + ':' + stringa(i.uid)
      const qs = quesiti(d?.domande)
      const apri = bersaglio({}, i.chat ? { ...b, chatHome: { id: i.chat } } : b)
      // `destino`: where a choice would go now. One that already left keeps the bot it went to.
      const chi = riceve(b), server = stringa(b.server?.via)
      const destino = chi ? arrivo(chi, stringa(chi.id) === stringa(b.id) && !/^bot-group-member-/.test(stringa(i.chat)), apri) : null
      const versoChi = s => ricevente(q, consegne, { numero: numero(i.numero), server, apri }, { quando: numero(s.quando) ?? 0 })
      eventi.add(JSON.stringify([b.nome, evento, evento ? '' : i.titolo]))
      // What is read next to the buttons is what leaves: the whole title of the item, and the fingerprint of the question as it
      // is drawn, which the worker compares with Orca before it sends. With no title, or when Orca has more than gets here, a
      // choice would be refused: that one is answered in its chat, as in the Queue.
      aggiungi(a, { id: 'item:' + intero + ':' + evento, tipo: 'item', chi: b.nome, dove: voce?.progetto, soloLi: Boolean(d && (d.mancano || !stringa(i.titolo))),
        titolo: qs[0]?.testo || d?.chiede || voce?.testo || i.titolo, contesto: d?.contesto, quesiti: qs, da: i.ultimaAttivita, apri,
        item: { uid, evento, numero: numero(i.numero), titolo: stringa(i.titolo), impronta: stringa(d?.impronta), q: qs.map((_, n) => n) }, inviate: inviate(q, uid, evento, qs, versoChi), mandata, ferma, verso: versoBot(b), destino, server })
    }
  }
  for (const e of lista(extra?.agenti).filter(record)) {
    const a = attori.find(a => a.sessione && a.sessione === e.sessione)
    for (const d of lista(e.domande).filter(record)) {
      if (!['domanda', 'permesso', 'piano'].includes(d.tipo)) continue
      const sessione = stringa(e.sessione) || null
      if (sessione) sessioni.add(sessione)
      aggiungi(a, { id: d.tipo + ':' + sessione + ':' + (stringa(d.id) || hash(stringa(d.testo))),
        tipo: d.tipo, titolo: d.titolo || d.testo, contesto: d.testo, quesiti: quesiti(d.quesiti), da: d.da, sessione,
        apri: a?.apri || (sessione ? { percorso: null, terminale: 'orca_session_id:' + sessione } : null) })
    }
  }
  for (const x of lista(q?.attese).filter(record)) {
    const item = x.origine === 'item'
    const evento = stringa(x.domanda?.evento)
    if (item && (viste.has(stringa(x.chiave).replace(/^"[^"]*"/, '')) ||
      eventi.has(JSON.stringify([x.chi, evento, evento ? '' : x.titolo])))) continue
    if (!item && sessioni.has(stringa(x.apri?.terminale).replace(/^orca_session_id:/, ''))) continue
    // Of one that is not in the hall yet (`sospesi`) a namesake must not get the question.
    const a = attori.find(a => a.chiave === x.apri?.terminale || a.chiave === x.chiave) || !assenti.has(x.apri?.terminale) &&
      attori.find(a => a.nome === x.chi && (a.bot || dove.get(a) === x.dove))
    if (!item && coperti.has(a)) continue
    aggiungi(a, { id: stringa(x.chiave) || 'attesa:' + (a?.chiave || stringa(x.chi) + '/' + stringa(x.dove)),
      tipo: item ? 'item' : 'attesa', chi: x.chi, dove: x.dove, titolo: x.titolo, contesto: x.domanda?.contesto,
      quesiti: quesiti(x.domanda?.domande), da: stimati.has(a) ? a.da : x.da, apri: x.apri })
  }
  for (const a of attori) {
    if (chiedono.has(a) || (coperti.has(a) && a.stato !== 'errore') || !['aspetta', 'errore'].includes(a.stato)) continue
    const tipo = a.stato === 'errore' ? 'errore' : 'attesa'
    const da = tipo === 'attesa' && a.da !== null && a.fine !== null ? Math.max(a.da, a.fine) : a.fine ?? a.da
    aggiungi(a, { id: tipo + ':' + a.chiave, tipo, titolo: a.domanda || a.fa, contesto: a.testo, da })
  }
  // The session of a bot that stopped on a question already answered is that item, as in the Queue: it does not ask again.
  for (const a of coperti) if (!chiedono.has(a) && a.stato === 'aspetta') { a.stato = a.anche ? 'lavoro' : 'riposo'; a.anche = false }
  const priorita = ['permesso', 'piano', 'domanda', 'item', 'attesa', 'errore']
  return [...viste.values()].sort((a, b) => priorita.indexOf(a.tipo) - priorita.indexOf(b.tipo) ||
    (a.da ?? Infinity) - (b.da ?? Infinity) || confronta(a.id, b.id))
}

// Resolve relationships on the deduplicated snapshot. The original projects
// are still needed for votes and for actors outside the dispatch tree.
function squadre(progetti, scelti, bot, ripiego, prima) {
  const sessioni = new Map(), padri = new Map(), origine = new Map()
  for (const p of progetti) for (const a of p.attori) {
    origine.set(a, p.nome)
    a.dove = p.nome
    if (a.sessione) sessioni.set(a.sessione, sessioni.has(a.sessione) ? null : a)
    if (!ripiego || !a.bot) continue
    for (const f of lista(bot.get(a.nome.toLowerCase())?.figli)) {
      const k = stringa(f?.chiave)
      if (k.startsWith('t:')) padri.set(k.slice(2), a)
    }
  }
  for (const a of scelti.values()) {
    const padre = ripiego ? padri.get(a.chiave) : sessioni.get(a.capo)
    a.capo = padre?.chiave ?? null
  }

  // Each actor has at most one parent. Break every edge inside a cycle,
  // preserving any legitimate branches that point into it. No recursion.
  const radici = new Map()
  for (const a of scelti.values()) {
    if (radici.has(a)) continue
    const percorso = [], visitati = new Map()
    let x = a
    while (x && !radici.has(x) && !visitati.has(x)) {
      visitati.set(x, percorso.length)
      percorso.push(x)
      x = scelti.get(x.capo)
    }
    if (visitati.has(x)) for (const nodo of percorso.slice(visitati.get(x))) nodo.capo = null
    for (const nodo of percorso.reverse()) {
      const padre = scelti.get(nodo.capo)
      radici.set(nodo, padre ? radici.get(padre) : nodo)
      if (padre) padre.sotto++
    }
  }

  const membri = new Map(), attivi = new Set()
  for (const [a, radice] of radici) {
    if (a === radice) continue
    if (!membri.has(radice)) membri.set(radice, [])
    membri.get(radice).push(a)
    if (a.stato === 'lavoro' || a.anche) attivi.add(a.capo)
  }
  const gruppi = []
  for (const p of progetti) {
    const altri = []
    for (const a of p.attori) {
      const inCorso = a.sub || a.bada || attivi.has(a.chiave) || a.aiutanti.some(x => x.stato === 'lavoro')
      if (inCorso && (a.fine !== null || ['riuscito', 'fallito', 'interrotto'].includes(a.turno?.esito))) a.attivita = 'veglia'
      if (a.capo) continue
      // A sub-agent makes its chat the head of a squad of its own. A background command does not: commands come and go all
      // the time, some in seconds, and at each one the chat would leave its desk and the squad it sits in.
      const tiene = !a.sotto && Boolean(prima?.has('capo:' + a.chiave))
      if (!a.sotto && !tiene && !a.aiutanti.some(x => x.tipo === 'agente')) {
        altri.push(a)
        continue
      }
      const attori = membri.get(a) || []
      attori.sort((x, y) => confronta(x.chiave, y.chiave))
      const voti = new Map()
      for (const x of attori) {
        const nome = origine.get(x)
        voti.set(nome, (voti.get(nome) || 0) + 1)
      }
      const nome = [...voti].sort(([x, n], [y, m]) => m - n || confronta(x, y))[0]?.[0] ?? p.nome
      gruppi.push({ id: 'capo:' + a.chiave, nome, capo: a, attori, botte: a.bot || attori.some(x => x.bot), ...(tiene && { tiene }) })
    }
    if (altri.length) gruppi.push({ ...p, attori: altri, botte: altri.some(x => x.bot) })
  }
  return gruppi
}
