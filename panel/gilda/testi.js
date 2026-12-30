// Le parole della Gilda: inglese e cinese semplificato, chiave per chiave. Il glossario è quello di testi.zh.js.
// Quello che scrivono agenti e bot (nomi, titoli, domande) non si traduce mai.

const MIN = 60000, ORA = 60 * MIN, GIORNO = 24 * ORA
/** Una durata con una sola unità: la più grande che ci sta. Senza un numero buono, niente. */
const breve = (s, min, h, g) => (ms) => {
  if (typeof ms !== 'number' || !Number.isFinite(ms)) return ''
  const v = Math.max(0, ms)
  return v < MIN ? Math.floor(v / 1000) + s : v < ORA ? Math.floor(v / MIN) + min : v < GIORNO ? Math.floor(v / ORA) + h : Math.floor(v / GIORNO) + g
}
const molti = (n, uno, piu) => `${n} ${n === 1 ? uno : piu}`
const durataEn = breve('s', 'm', 'h', 'd'), durataZh = breve('秒', '分', '小时', '天')
/** Every shape a duration takes, with two digits: the hall keeps room for the widest, so that time going by moves nothing. */
const forme = (...unita) => unita.map((u) => '00' + u)

export const TESTI = {
  en: {
    durata: durataEn, durate: forme('s', 'm', 'h', 'd'),
    fa: (ms) => (ms < MIN ? 'just now' : durataEn(ms) + ' ago'),
    motivi: { CLI: 'Orca did not take it. Nothing was sent.', sessione: 'This chat cannot take messages right now.', input: 'This text cannot be sent: it is empty, too long, or starts with “--”.' },
    nascosti: (n) => `${molti(n, 'other is', 'others are')} not shown: done, failed or at rest`,
    // What Orca itself calls it, in both languages.
    chatCasa: 'Home Chat',
    parola: 'Question', alLavoro: (n) => `${n} working`, nonApre: 'Orca could not open this chat.', nonCopia: 'It could not be copied.',
    vista: { nome: 'Office view', classica: 'Classic', gilda: 'Guild' },
    scene: { nome: 'Scene', taverna: 'Tavern', piazza: 'Square', biblio: 'Library' },
    stati: { lavoro: 'Working', aspetta: 'Needs you', errore: 'Error', finito: 'Done', riposo: 'Resting' },
    filtri: { nome: 'Show', tutti: 'All', lavoro: 'Working', aspetta: 'Needs you', errore: 'Error', finito: 'Done', riposo: 'Resting' },
    tipi: { item: 'Item', domanda: 'Question', permesso: 'Permission request', piano: 'Plan to approve', attesa: 'Waiting for your reply', errore: 'Stopped with an error' },
    mestieri: { codice: 'Coding', ricerca: 'Research', server: 'Servers', dati: 'Data', revisione: 'Review', prova: 'Testing', rilascio: 'Release', disegno: 'Design', testi: 'Writing', soldi: 'Finance', piano: 'Planning', posta: 'Messages', riparo: 'Fixing', generico: 'General' },
    vuoto: {
      nessuno: 'No agents yet', nessunoDice: 'Start an agent in Orca and it will walk in here.',
      filtro: 'No agents in this state', mostraTutti: 'Show all',
      carica: 'Opening the guild…', errore: 'The scene could not be drawn', vistaClassica: 'Use the classic view',
      stanze: (n) => molti(n, 'project without agents', 'projects without agents')
    },
    gatti: (n) => molti(n, 'agent', 'agents'),
    bacheca: {
      nome: 'Requests waiting for you',
      titolo: (n) => (n === 1 ? '1 agent needs you' : `${n} requests need you`),
      nuova: (chi) => `${chi} needs you`,
      prima: 'Previous request', dopo: 'Next request', posto: (i, n) => `${i} / ${n}`,
      riduci: 'Collapse', apri: 'Expand', dettagli: 'Show details',
      attende: (d) => `waiting ${d}`, mandata: 'Sent, waiting for the bot'
    },
    risposta: {
      passo: (i, n) => `Question ${i} of ${n}`, passoPrima: 'Previous question', passoDopo: 'Next question', risposto: 'answered',
      tutto: 'Show all', meno: 'Show less',
      consigliata: 'Recommended', opzioni: 'Options',
      unClic: (a) => (a ? `Clicking an option sends it to ${a}.` : a === '' ? 'Sending to bots is off: a click asks you first.' : 'Clicking an option sends it.'),
      piu: 'Choose one or more.', piuVerso: (a) => (a ? `Choose one or more. They go to ${a}.` : 'Choose one or more.'),
      manda: 'Send reply', mandaN: (n) => (n ? `Send ${molti(n, 'choice', 'choices')}` : 'Choose an option'),
      scrivi: 'Your reply', segnaposto: (chi) => `Reply to ${chi}`, tasti: 'or press ⌘ Enter', tastiCtrl: 'or press Ctrl Enter',
      soloLi: 'Orca only takes this answer in the original chat.', soloLiTesto: 'This one can only be answered in its chat.', soloLiErrore: 'Open the chat to see what went wrong.',
      senzaChat: 'Its chat cannot be opened from here. Look for it in Orca.',
      apriRispondi: 'Open chat to answer', apri: 'Open chat', apriDi: (chi) => `Open ${chi}’s chat`,
      invio: 'Sending…', inviata: 'Sent', inviataDice: (chi) => `${chi || 'The bot'} will pick it up shortly.`,
      nonPresa: (d, chi) => `Sent ${d} ago, ${chi || 'the bot'} has not picked it up. Look in its chat.`,
      ancora: 'Still waiting after your answer?', rifai: 'Answer again', prossima: 'Next request',
      gia: 'Already answered', giaDice: 'This went out before. Your new answer was not sent.',
      copiata: 'Copied. Paste it into the chat.',
      forse: 'Orca did not confirm it.', forseDice: (chi) => `It may have arrived all the same. Check ${chi ? chi + '’s' : 'the'} chat before you send it again.`, rimandaA: (chi) => `Sending it again goes to ${chi}.`, forseResto: (x) => `Not sent yet: ${x}.`, arrivata: 'It arrived', rimanda: 'Not there, send again',
      errore: 'Not sent', senzaMotivo: 'Orca did not say why.', riprova: 'Try again',
      spento: 'Sending answers to bots is off', spentoDice: 'Turn it on to answer from here. Your answer goes only to the bot that asked.',
      attiva: 'Turn on and send', attivando: 'Turning on…', nonAttivato: 'It could not be turned on.', copia: 'Copy and open chat',
      sparita: 'This request is no longer waiting. Your text was not sent.', sparitaForse: 'This request is no longer waiting. Orca did not confirm your text: it may have arrived.', scarta: 'Discard text'
    },
    libro: {
      nome: (chi) => `${chi}: details`, chiudi: 'Close', apri: 'Open chat',
      chiede: 'Needs your answer', adesso: 'Now', compito: 'Task', richiesta: 'Your latest request', strumento: 'Using',
      todo: 'Progress', todoConta: (f, n) => `${f} of ${n} done`,
      scheda: 'About', agente: 'Agent', modello: 'Model', sforzo: 'Effort', contesto: 'Context used', turno: 'This run', spazio: 'Workspace',
      sub: 'Sub-agents', subConta: (n) => molti(n, 'sub-agent', 'sub-agents') + ' running',
      comandi: 'Background tasks', comando: 'Background task', comandiConta: (n) => molti(n, 'background task', 'background tasks') + ' running',
      pr: 'Pull request', item: 'Open items', avviati: 'Agents it started', automazioni: 'Automations',
      attiva: 'on', ferma: 'off', prossima: (d) => `next in ${d}`, altri: (n) => `${n} more`,
      messaggio: 'Send a message', segnaposto: (chi) => `Message ${chi}`, manda: 'Send message',
      gatto: 'Change cat', gattoDice: 'Pick a cat, then its colours.', gatti: 'Cats', colori: 'Colours',
      gattoN: (n) => `Cat ${n}`, coloreN: (n) => (n === 1 ? 'Original colours' : `Colours ${n}`)
    },
    sforzi: { minimal: 'Minimal', low: 'Low', medium: 'Medium', high: 'High', xhigh: 'Very high', max: 'Max' },
    prStati: { open: 'Open', closed: 'Closed', merged: 'Merged', draft: 'Draft' },
    prControlli: { success: 'Checks passed', passing: 'Checks passed', passed: 'Checks passed', failure: 'Checks failed', failing: 'Checks failed', failed: 'Checks failed', pending: 'Checks running', running: 'Checks running' },
    itemStati: { needs_you: 'Needs you', in_progress: 'In progress', planned: 'Planned', waiting: 'Waiting', sent: 'Sent', blocked: 'Blocked', snoozed: 'Snoozed' },
    figliStati: { lavoro: 'Working', aspetta: 'Waiting', finito: 'Done', errore: 'Error', fermo: 'Idle', riposo: 'Resting' }
  },
  'zh-CN': {
    durata: durataZh, durate: forme('秒', '分', '小时', '天'),
    fa: (ms) => (ms < MIN ? '刚刚' : durataZh(ms) + '前'),
    motivi: { CLI: 'Orca 没有接受，内容没有发送。', sessione: '这个聊天现在无法接收消息。', input: '这段内容无法发送：为空、太长，或以“--”开头。' },
    nascosti: (n) => `另有 ${n} 个没有显示：已完成、出错或休息中`,
    chatCasa: '主聊天',
    parola: '问题', alLavoro: (n) => `${n} 工作中`, nonApre: 'Orca 无法打开这个聊天。', nonCopia: '无法复制。',
    vista: { nome: '办公室视图', classica: '经典', gilda: '公会' },
    scene: { nome: '场景', taverna: '酒馆大厅', piazza: '村庄广场', biblio: '月光图书馆' },
    stati: { lavoro: '工作中', aspetta: '等你处理', errore: '出错', finito: '已完成', riposo: '休息中' },
    filtri: { nome: '显示', tutti: '全部', lavoro: '工作中', aspetta: '等你处理', errore: '出错', finito: '已完成', riposo: '休息中' },
    tipi: { item: '事项', domanda: '提问', permesso: '请求权限', piano: '计划待批准', attesa: '等你回复', errore: '出错停下' },
    mestieri: { codice: '编程', ricerca: '研究', server: '服务器', dati: '数据', revisione: '审查', prova: '测试', rilascio: '发布', disegno: '设计', testi: '写作', soldi: '财务', piano: '规划', posta: '消息', riparo: '修复', generico: '综合' },
    vuoto: {
      nessuno: '还没有智能体', nessunoDice: '在 Orca 中启动一个智能体，它就会走进来。',
      filtro: '没有处于这个状态的智能体', mostraTutti: '显示全部',
      carica: '公会正在开门…', errore: '场景无法绘制', vistaClassica: '使用经典视图',
      stanze: (n) => `${n} 个项目没有智能体`
    },
    gatti: (n) => `${n} 个智能体`,
    bacheca: {
      nome: '等你处理的请求',
      titolo: (n) => `${n} 件事等你处理`,
      nuova: (chi) => `${chi} 等你处理`,
      prima: '上一个请求', dopo: '下一个请求', posto: (i, n) => `${i} / ${n}`,
      riduci: '收起', apri: '展开', dettagli: '查看详情',
      attende: (d) => `已等 ${d}`, mandata: '已发送，等待 Bot 处理'
    },
    risposta: {
      passo: (i, n) => `第 ${i} 题，共 ${n} 题`, passoPrima: '上一题', passoDopo: '下一题', risposto: '已回答',
      tutto: '显示全文', meno: '收起全文',
      consigliata: '推荐', opzioni: '选项',
      unClic: (a) => (a ? `点击选项即发送给 ${a}。` : a === '' ? '还没有开启向 Bot 发送：点击后会先询问你。' : '点击选项即发送。'),
      piu: '可以选择多项。', piuVerso: (a) => (a ? `可以选择多项，会发送给 ${a}。` : '可以选择多项。'),
      manda: '发送回复', mandaN: (n) => (n ? `发送 ${n} 项选择` : '请先选择'),
      scrivi: '你的回复', segnaposto: (chi) => `回复 ${chi}`, tasti: '或按 ⌘ Enter', tastiCtrl: '或按 Ctrl Enter',
      soloLi: 'Orca 只允许在原聊天中回答这个问题。', soloLiTesto: '这个请求只能在它的聊天中回复。', soloLiErrore: '打开聊天查看出错原因。',
      senzaChat: '无法从这里打开它的聊天，请在 Orca 中查找。',
      apriRispondi: '打开聊天回答', apri: '打开聊天', apriDi: (chi) => `打开 ${chi} 的聊天`,
      invio: '正在发送…', inviata: '已发送', inviataDice: (chi) => `${chi || 'Bot'} 很快就会收到。`,
      nonPresa: (d, chi) => `${d}前已发送，${chi || 'Bot'} 还没有处理。请查看它的聊天。`,
      ancora: '回答后它还在等？', rifai: '重新回答', prossima: '下一个请求',
      gia: '之前已经回答过', giaDice: '这是之前发送的内容，你这次的回答没有发送。',
      copiata: '已复制，请粘贴到聊天中。',
      forse: 'Orca 没有确认收到。', forseDice: (chi) => `内容可能已经送达，再次发送前请先查看${chi ? ` ${chi} 的` : ''}聊天。`, rimandaA: (chi) => `再次发送会发给 ${chi}。`, forseResto: (x) => `还没有发送：${x}。`, arrivata: '已经收到了', rimanda: '没有收到，再发一次',
      errore: '没有发出去', senzaMotivo: 'Orca 没有说明原因。', riprova: '重试',
      spento: '还没有开启向 Bot 发送回答', spentoDice: '开启后就能在这里回答。你的回答只会发给提问的 Bot。',
      attiva: '开启并发送', attivando: '正在开启…', nonAttivato: '无法开启。', copia: '复制并打开聊天',
      sparita: '这个请求已不再等待，你写的内容没有发送。', sparitaForse: '这个请求已不再等待。Orca 没有确认收到你写的内容，它可能已经送达。', scarta: '放弃内容'
    },
    libro: {
      nome: (chi) => `${chi}：详情`, chiudi: '关闭', apri: '打开聊天',
      chiede: '等你回答', adesso: '现在', compito: '任务', richiesta: '你最近的要求', strumento: '正在使用',
      todo: '进度', todoConta: (f, n) => `已完成 ${f} / ${n}`,
      scheda: '资料', agente: '智能体', modello: '模型', sforzo: '推理强度', contesto: '上下文用量', turno: '本轮用时', spazio: '工作区',
      sub: '子智能体', subConta: (n) => `${n} 个子智能体运行中`,
      comandi: '后台任务', comando: '后台任务', comandiConta: (n) => `${n} 个后台任务运行中`,
      pr: 'Pull Request', item: '未完成事项', avviati: '它启动的智能体', automazioni: '自动化',
      attiva: '已开启', ferma: '已关闭', prossima: (d) => `${d}后运行`, altri: (n) => `还有 ${n} 个`,
      messaggio: '发送消息', segnaposto: (chi) => `给 ${chi} 发消息`, manda: '发送消息',
      gatto: '更换猫咪', gattoDice: '先选猫咪，再选配色。', gatti: '猫咪', colori: '配色',
      gattoN: (n) => `猫咪 ${n}`, coloreN: (n) => (n === 1 ? '原始配色' : `配色 ${n}`)
    },
    sforzi: { minimal: '极低', low: '低', medium: '中', high: '高', xhigh: '很高', max: '最高' },
    prStati: { open: '开启', closed: '已关闭', merged: '已合并', draft: '草稿' },
    prControlli: { success: '检查通过', passing: '检查通过', passed: '检查通过', failure: '检查未通过', failing: '检查未通过', failed: '检查未通过', pending: '检查进行中', running: '检查进行中' },
    itemStati: { needs_you: '等你处理', in_progress: '进行中', planned: '已计划', waiting: '等待中', sent: '已发送', blocked: '受阻', snoozed: '已推迟' },
    figliStati: { lavoro: '工作中', aspetta: '等待中', finito: '已完成', errore: '出错', fermo: '空闲', riposo: '休息中' }
  }
}

/** Le parole per una lingua: ogni cinese legge il semplificato, tutto il resto l'inglese. */
export const testo = (lingua) => TESTI[lingua] || (/^zh/i.test(String(lingua ?? '')) ? TESTI['zh-CN'] : TESTI.en)
