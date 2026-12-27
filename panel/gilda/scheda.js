// La Gilda in una scheda grande di Orca (menu «+»). Il file aperto serve solo ad avere la scheda: non ci si scrive niente.
import { Gilda } from './gilda.js'
const api = globalThis.orca
const cinese = (l) => (/^zh/i.test(String(l || '')) ? 'zh-CN' : 'en')
const gilda = new Gilda(document.getElementById('gilda'), { api, lingua: cinese(api.locale || navigator.language) })
const usa = (l) => { document.documentElement.lang = l; gilda.cambiaLingua(l) }
void gilda.accendi()
// La lingua scelta nel pannello vale anche qui.
api.plugin.request('regia.lingua', {}).then((r) => { const l = r?.linguaScelta?.lingua; if (l) usa(cinese(l)) }).catch(() => {})
api.document?.onDidChange?.(() => {})
