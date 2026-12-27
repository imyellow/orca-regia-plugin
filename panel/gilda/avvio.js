// L'attacco al pannello: l'interruttore «Classic / Guild» accanto a «EN / 中文», e la Gilda al posto dell'Office quando
// è accesa. Non tocca il codice del pannello: guarda quale scheda è scelta e mostra l'una o l'altra. Se qualcosa qui
// si rompe, resta l'Office di sempre.
import { Gilda } from './gilda.js'
import { testo } from './testi.js'

const api = globalThis.orca, $ = (id) => document.getElementById(id), radice = document.documentElement
const CHIAVE = 'gilda.vista', DENTRO = 'gilda.dentro'
const lingua = () => radice.lang || 'en'
const inOffice = () => $('schede')?.querySelector('[data-vista="ufficio"]')?.getAttribute('aria-selected') === 'true'

function avvia() {
  const barra = $('lingue'), vista = $('vista')
  if (!api?.plugin || !barra || !vista || !$('schede')) return
  let accesa = true, gilda = null
  const casa = document.createElement('section')
  casa.id = 'gilda'; casa.hidden = true
  vista.after(casa)
  const scambio = document.createElement('span')
  scambio.className = 'lingue g-scambio'; scambio.setAttribute('role', 'group')
  barra.before(scambio)

  const vesti = () => {
    const T = testo(lingua()).vista
    scambio.setAttribute('aria-label', T.nome)
    const h = [['classica', !accesa], ['gilda', accesa]].map(([k, su]) => `<button type="button" class="lingua" data-gilda="${k}" aria-pressed="${su}">${T[k]}</button>`).join('<span class="p" aria-hidden="true">/</span>')
    if (scambio.innerHTML !== h) scambio.innerHTML = h
  }
  const aggiorna = () => {
    vesti()
    const su = accesa && inOffice()
    radice.classList.toggle('con-gilda', su)
    casa.hidden = !su
    if (su) {
      gilda ??= new Gilda(casa, { api, lingua: lingua(), sopra: () => document.querySelector('.testa')?.offsetHeight || 0, sotto: () => document.querySelector('.piede')?.offsetHeight || 0 })
      casa.style.setProperty('--gl-su', (document.querySelector('.testa')?.offsetHeight || 0) + 10 + 'px')
      gilda.cambiaLingua(lingua())
      void gilda.accendi()
    } else if (gilda?.viva) gilda.spegni()
  }
  scambio.addEventListener('click', (ev) => {
    const b = ev.target.closest?.('[data-gilda]')
    if (!b) return
    accesa = b.dataset.gilda === 'gilda'
    void api.storage?.set(CHIAVE, accesa).catch(() => {})
    // Da un'altra scheda l'interruttore porta all'Office: si vede subito cosa cambia.
    if (!inOffice()) $('schede').querySelector('[data-vista="ufficio"]')?.click()
    aggiorna()
    scambio.querySelector(`[data-gilda="${accesa ? 'gilda' : 'classica'}"]`)?.focus({ preventScroll: true })
  })
  // Riaperto il pannello si torna dov'eri: se era la Gilda, si apre lì. Conta solo un clic vero su una scheda.
  $('schede').addEventListener('click', (ev) => {
    const b = ev.isTrusted && ev.target.closest?.('[data-vista]')
    if (b) void api.storage?.set(DENTRO, accesa && b.dataset.vista === 'ufficio').catch(() => {})
  })
  const guarda = new MutationObserver(aggiorna)
  guarda.observe($('schede'), { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-selected'] })
  guarda.observe(radice, { attributes: true, attributeFilter: ['lang'] })
  aggiorna()
  Promise.all([api.storage?.get(CHIAVE), api.storage?.get(DENTRO)]).then(([vista, dentro]) => {
    if (vista === false) { accesa = false; return aggiorna() }
    if (dentro === false) return
    // Le schede compaiono col primo quadro: si aspetta quella dell'Office, senza insistere se intanto hai scelto altro.
    const apri = () => { const b = $('schede').querySelector('[data-vista="ufficio"]'); if (!b) return false; if ($('schede').querySelector('[data-vista="panoramica"]')?.getAttribute('aria-selected') === 'true') b.click(); return true }
    if (apri()) return
    const attesa = new MutationObserver(() => { if (apri()) attesa.disconnect() })
    attesa.observe($('schede'), { childList: true, subtree: true })
  }).catch(() => {})
}
try { avvia() } catch (err) { console.error('[gilda]', err); radice.classList.remove('con-gilda') }
