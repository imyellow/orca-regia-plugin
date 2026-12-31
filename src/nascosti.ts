// The agents Orca lists (`agent list`) and leaves out of the workspaces it shows (`worktree ps`): those in a git worktree of a
// project whose external worktrees are hidden, for one. They are put back among the workspaces, in the shape `worktree ps` has,
// so that whoever reads those (the Office, the Guild, the queue, the counters, a click) finds them like all the others.
type Grezzo = any

const testo = (v: unknown): string => (typeof v === 'string' ? v : '')
const diQui = (x: Grezzo): boolean => Boolean(x) && typeof x === 'object' && (!x.hostId || x.hostId === 'local')

/** One of them, and since when it is in its state: `agent list` gives only the last update, which also moves on its own. */
export type Nascosto = { agente: Grezzo; da: number | null }

/** Every name an agent goes by in either list. One name in common is enough: it is the same agent. */
const chiavi = (g: Grezzo): string[] => [g?.orcaSessionId && 'orca_session_id:' + g.orcaSessionId, g?.paneKey, g?.address].map(testo).filter(Boolean)

/**
 * Who is hidden now. `lista`: the answer of `agent list`, or null when it did not come: then those of before stay (`prima`),
 * and nobody else is taken from an old list. Whoever is among the workspaces is not hidden, and those know more of it.
 */
export function trovaNascosti(worktrees: Grezzo[], lista: Grezzo[] | null, prima: Nascosto[]): Nascosto[] {
  const visti = new Set((worktrees ?? []).flatMap((w) => (Array.isArray(w?.agents) ? w.agents : []).flatMap(chiavi)))
  const erano = new Map(prima.map((n) => [chiavi(n.agente)[0], n]))
  const fuori: Nascosto[] = []
  for (const agente of lista ?? prima.map((n) => n.agente)) {
    const nomi = diQui(agente) ? chiavi(agente) : []
    if (!nomi.length || nomi.some((k) => visti.has(k))) continue
    nomi.forEach((k) => visti.add(k))
    const era = erano.get(nomi[0])
    fuori.push({ agente, da: era && era.agente.state === agente.state ? era.da : Number.isFinite(agente.updatedAt) ? agente.updatedAt : null })
  }
  return fuori
}

/**
 * The workspaces with the hidden agents in them, each in its own: a row of `worktree ps`, or a new one with what `agent list`
 * says. The project is the one of the repository. A folder has none: it takes its own name, and only once the workspaces have
 * been read, because until then the home of a bot is a folder like any other.
 */
export function conNascosti(worktrees: Grezzo[], nascosti: Nascosto[]): Grezzo[] {
  if (!nascosti.length) return worktrees
  const righe = [...worktrees], posto = new Map<string, number>()
  righe.forEach((w, i) => posto.set(testo(w?.worktreeId), i))
  for (const { agente: a, da } of nascosti) {
    const id = testo(a.worktreeId), taglio = id.indexOf('::'), repoId = taglio > 0 ? id.slice(0, taglio) : ''
    let i = id ? posto.get(id) : undefined
    if (i === undefined) {
      const repo = testo(a.repo) || (repoId && testo(worktrees.find((w) => w?.repoId === repoId)?.repo)) || (worktrees.length ? testo(a.workspace) : '')
      if (!repo) continue
      i = righe.push({ workspaceKind: repoId ? 'git' : 'folder-workspace', worktreeId: id, repoId, hostId: 'local', repo, path: repoId ? id.slice(taglio + 2) : '', branch: '', displayName: testo(a.workspace), status: '', bot: null, linkedPR: null, agents: [] }) - 1
      posto.set(id, i)
    }
    const g = {
      paneKey: a.paneKey, address: a.orcaSessionId ? 'orca_session_id:' + a.orcaSessionId : a.paneKey, orcaSessionId: a.orcaSessionId ?? null, parentPaneKey: null,
      state: a.state, agentType: a.agent, taskTitle: null, conversationName: a.title, lastAssistantMessage: a.lastAssistantMessage, stateStartedAt: da, updatedAt: a.updatedAt, children: []
    }
    righe[i] = { ...righe[i], agents: [...(Array.isArray(righe[i].agents) ? righe[i].agents : []), g] }
  }
  return righe
}
