const me = Math.random().toString(36).slice(2)
let lang = [...(navigator.languages ?? []), navigator.language, 'en'].map((l) => (l || '').slice(0, 2).toLowerCase()).find((l) => l === 'en' || l === 'fr')
document.documentElement.lang = lang
const send = (type, extra = {}) => squadron.send({ ...extra, type, to: me, lang })

let rules = new Intl.PluralRules(lang)
const plural = (n, [one, many]) => `${n} ${rules.select(n) === 'one' ? one : many}`
const day = (d) => new Date(`${d}T12:00`).toLocaleDateString(lang, { day: 'numeric', month: 'short' })
const stamp = (ms) => new Date(ms).toLocaleString(lang, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const subject = (s, ticket) => (s.startsWith(ticket) ? s.slice(ticket.length).trimStart() : s)

const TEXTS = {
  fr: {
      save: 'Enregistrer',
      cancel: 'Annuler',
      addUrl: 'Ajouter l’URL',
      urlOf: (env) => `URL de ${env}`,
      open: (env) => `Ouvrir ${env} dans votre navigateur`,
      editUrl: (env) => `Modifier l’URL de ${env}`,
      httpsOnly: 'Une adresse en https://',
      releaseTag: 'Dernier tag de release',
      noRelease: 'Pas encore de release',
      validatedAt: (when) => `Validée le ${when}`,
      changedState: 'Modifiée depuis la validation',
      notValidated: 'Pas validée',
      envsCaption: 'Environnements de déploiement',
      envsHead: ['Environnement', 'Déployé', 'URL', 'État'],
      notOnOrigin: 'Absente d’origin',
      opened: 'La fenêtre Nouvel agent est ouverte : l’agent vous montrera les commits et attendra votre feu vert avant d’ouvrir la PR.',
      behindTitle: 'main n’est pas remergée dans la recette',
      behindHelp: (n, b) => `Il lui manque ${plural(n, ['commit', 'commits'])} de la production. La PR main → ${b} suit chaque MEP, le jour même.`,
      validate: 'Valider la recette',
      validating: 'Validation…',
      changedTitle: (env) => `${env} a changé depuis sa validation`,
      changedHelp: (when, was, now) => `Validée le ${when} sur ${was}, elle fait maintenant tourner ${now}. Testez-la, puis validez.`,
      notValidatedTitle: (env) => `${env} pas encore validée`,
      notValidatedHelp: 'Testez-la sur son URL, puis validez le commit qu’elle fait tourner.',
      validatedTitle: (env) => `${env} validée`,
      validatedHelp: (c) => `Elle fait tourner ${c}, le commit que vous avez testé.`,
      fromDevelop: 'Depuis develop',
      developHelp: (b) => `commits de develop pas encore dans ${b}`,
      deliverDevelop: (b) => `Livrer develop dans ${b}`,
      opening: 'Ouverture…',
      developCaption: 'Commits de develop à livrer',
      less: 'Moins',
      more: (n) => (rules.select(n) === 'one' ? 'Voir le dernier' : `Voir les ${n} autres`),
      developDone: 'develop est entièrement en recette.',
      groups: ['À livrer', 'Attend la MEP'],
      segs: { all: 'Tout', deliver: 'À livrer', withdrawn: 'Retirées', release: 'Attend la MEP' },
      withdrawn: 'Retirée',
      withdrawnHelp: 'Retirée de la recette par un revert : l’agent annule d’abord ce revert.',
      deliverTo: (t) => `Livrer ${t} en recette`,
      deliverKey: 'Livrer (Entrée)',
      deliver: 'Livrer',
      noMatch: (q) => `Rien ne correspond à « ${q} ».`,
      noRelease2: 'Rien en recette n’attend la MEP.',
      noFeature: 'Aucune feature à livrer en recette.',
      features: 'Features',
      filterFeatures: 'Filtrer les features',
      filterLabel: 'Filtrer par ticket ou commit',
      filter: 'Filtrer',
      featsCaption: 'Branches de feature pas encore en production',
      featsHead: { ticket: 'Ticket', last: 'Dernier commit', date: 'Date', new: 'Nouveaux', staged: 'En recette', action: 'Action' },
      toValidate: (env) => `${env} à valider`,
      notMergedBack: 'main pas remergée',
      validatedShort: (env) => `${env} validée`,
      developToDeliver: (n) => `${plural(n, ['commit', 'commits'])} de develop à livrer`,
      toDeliver: (n) => `${n} à livrer`,
      waiting: (n) => `${n} ${rules.select(n) === 'one' ? 'attend' : 'attendent'} la MEP`,
      keys: [['/', 'filtrer'], ['j k', 'se déplacer'], ['Entrée', 'livrer'], ['v', 'valider la recette'], ['d', 'livrer develop'], ['r', 'actualiser'], ['Échap', 'vider le filtre'], ['?', 'cette légende']],
      refresh: 'Actualiser',
      refreshing: 'Actualisation…',
      refreshKey: 'Actualiser (r)',
      shortcuts: 'Raccourcis clavier',
      shortcutsKey: 'Raccourcis clavier (?)',
      reading: 'Lecture des branches',
      readingHelp: 'git fetch sur origin, puis chaque branche de déploiement de bitbucket-pipelines.yml.',
      cantRead: 'Impossible de lire les environnements',
      noEnv: 'Aucun environnement de déploiement',
      noEnvHelp: (c) => ['bitbucket-pipelines.yml n’a aucune branche sous ', c('pipelines: branches:'), ' dont les steps ont un ', c('deployment'), '.'],
      handoff: (b) => ['La MEP se prépare avec l’extension ', b('MEP'), ' : son bouton MEP dans la barre d’outils de l’agent.'],
    },
  en: {
      save: 'Save',
      cancel: 'Cancel',
      addUrl: 'Add URL',
      urlOf: (env) => `URL of ${env}`,
      open: (env) => `Open ${env} in your browser`,
      editUrl: (env) => `Edit the URL of ${env}`,
      httpsOnly: 'An https:// address',
      releaseTag: 'Last release tag',
      noRelease: 'No release yet',
      validatedAt: (when) => `Validated ${when}`,
      changedState: 'Changed since validation',
      notValidated: 'Not validated',
      envsCaption: 'Deployment environments',
      envsHead: ['Environment', 'Deployed', 'URL', 'State'],
      notOnOrigin: 'Not on origin',
      opened: 'The New agent window is open: the agent will show you the commits and wait for your go before opening the pull request.',
      behindTitle: 'main is not merged back into staging',
      behindHelp: (n, b) => `${plural(n, ['commit', 'commits'])} of production missing. The main → ${b} pull request follows each release, the same day.`,
      validate: 'Validate staging',
      validating: 'Validating…',
      changedTitle: (env) => `${env} changed since its validation`,
      changedHelp: (when, was, now) => `Validated ${when} at ${was}; it now runs ${now}. Test it, then validate.`,
      notValidatedTitle: (env) => `${env} not validated yet`,
      notValidatedHelp: 'Test it on its URL, then validate the commit it runs.',
      validatedTitle: (env) => `${env} validated`,
      validatedHelp: (c) => `It runs ${c}, the commit you tested.`,
      fromDevelop: 'From develop',
      developHelp: (b) => `commits of develop not in ${b} yet`,
      deliverDevelop: (b) => `Deliver develop to ${b}`,
      opening: 'Opening…',
      developCaption: 'Commits of develop to deliver',
      less: 'Show less',
      more: (n) => `Show ${n} more`,
      developDone: 'develop is entirely in staging.',
      groups: ['To deliver', 'Waiting for a release'],
      segs: { all: 'All', deliver: 'To deliver', withdrawn: 'Withdrawn', release: 'Waiting for release' },
      withdrawn: 'Withdrawn',
      withdrawnHelp: 'Withdrawn from staging by a revert: the agent reverts that revert first.',
      deliverTo: (t) => `Deliver ${t} to staging`,
      deliverKey: 'Deliver (Enter)',
      deliver: 'Deliver',
      noMatch: (q) => `Nothing matches “${q}”.`,
      noRelease2: 'Nothing in staging waits for a release.',
      noFeature: 'No feature to deliver to staging.',
      features: 'Features',
      filterFeatures: 'Filter features',
      filterLabel: 'Filter by ticket or commit',
      filter: 'Filter',
      featsCaption: 'Feature branches not in production',
      featsHead: { ticket: 'Ticket', last: 'Last commit', date: 'Date', new: 'New', staged: 'In staging', action: 'Action' },
      toValidate: (env) => `${env} to validate`,
      notMergedBack: 'main not merged back',
      validatedShort: (env) => `${env} validated`,
      developToDeliver: (n) => `${plural(n, ['develop commit', 'develop commits'])} to deliver`,
      toDeliver: (n) => `${n} to deliver`,
      waiting: (n) => `${n} waiting for a release`,
      keys: [['/', 'filter'], ['j k', 'move'], ['Enter', 'deliver'], ['v', 'validate staging'], ['d', 'deliver develop'], ['r', 'refresh'], ['Esc', 'clear the filter'], ['?', 'this legend']],
      refresh: 'Refresh',
      refreshing: 'Refreshing…',
      refreshKey: 'Refresh (r)',
      shortcuts: 'Keyboard shortcuts',
      shortcutsKey: 'Keyboard shortcuts (?)',
      reading: 'Reading the branches',
      readingHelp: 'git fetch on origin, then each deployment branch of bitbucket-pipelines.yml.',
      cantRead: 'Can’t read the environments',
      noEnv: 'No deployment environment',
      noEnvHelp: (c) => ['bitbucket-pipelines.yml has no branch under ', c('pipelines: branches:'), ' whose steps have a ', c('deployment'), '.'],
      handoff: (b) => ['Releases are prepared by the ', b('Production release'), ' extension: its Release button in the agent’s toolbar.'],
    },
}
let T = TEXTS[lang]

const ICONS = {
  refresh: '<path d="M13 8a5 5 0 1 1-1.5-3.6M13 2.5v2.8h-2.8"/>',
  open: '<path d="M9.5 2.5h4v4M13.5 2.5 8 8M12 9.5v4H2.5V4h4"/>',
  edit: '<path d="M10.5 2.5 13.5 5.5 6 13H3v-3z"/>',
  alert: '<path d="M8 2.2 14.3 13.3H1.7z"/><path d="M8 6.5v3"/><path d="M8 11.3v.2"/>',
  check: '<path d="M3 8.5 6.5 12 13 4.5"/>',
  clock: '<circle cx="8" cy="8" r="5.5"/><path d="M8 5v3.3l2.2 1.4"/>',
  deliver: '<path d="M2.5 8h9"/><path d="M8.5 4.5 12 8l-3.5 3.5"/><path d="M14 3v10"/>',
  info: '<circle cx="8" cy="8" r="5.5"/><path d="M8 7.3v3.7"/><path d="M8 5.1v.2"/>',
  undo: '<path d="M5.5 4 2.5 7l3 3"/><path d="M2.5 7h7.5a3.3 3.3 0 0 1 0 6.6H8"/>',
  search: '<circle cx="7" cy="7" r="4.5"/><path d="m10.5 10.5 3 3"/>',
  keys: '<rect x="1.5" y="4" width="13" height="8" rx="1.5"/><path d="M4 7h.1M6.5 7h.1M9 7h.1M11.5 7h.1M5 9.5h6"/>',
  sort: '<path d="M5 6.5 8 3.5l3 3M5 9.5l3 3 3-3"/>',
}

function h(tag, props = {}, ...children) {
  const el = document.createElement(tag)
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v)
    else if (k in el && k !== 'role') el[k] = v
    else el.setAttribute(k, v)
  }
  el.append(...children.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false))
  return el
}
const icon = (name) => h('span', { className: 'ic', 'aria-hidden': 'true', innerHTML: `<svg viewBox="0 0 16 16">${ICONS[name]}</svg>` })
const kbd = (k) => h('kbd', {}, k)
const busyLabel = (on, busy, idle) => (on ? [h('span', { className: 'spin' }), busy] : idle)

const state = { data: null, error: '', loading: true, filter: 'all', q: '', sort: ['ticket', 1], cursor: 0, editing: null, keys: false, more: false, pending: null, last: null, done: null, rowError: {}, validatedNow: null }

const stagingOf = (d) => d.envs.find((s) => !s.env.prod)
const prodOf = (d) => d.envs.find((s) => s.env.prod)

function rows(d) {
  const st = stagingOf(d)
  const toDeliver = d.develop || !st ? [] : st.features.map((f) => ({ ...f, stage: f.withdrawn ? 'withdrawn' : 'deliver' }))
  const waiting = (prodOf(d)?.features || []).map((f) => ({ ...f, stage: 'release' }))
  return [...toDeliver, ...waiting]
}
const group = (r) => (r.stage === 'release' ? 1 : 0)
const inFilter = (r, k) => k === 'all' || (k === 'deliver' ? r.stage !== 'release' : r.stage === k)

function visible(d) {
  const q = state.q.trim().toLowerCase()
  const [key, dir] = state.sort
  const val = (r) => (key === 'ticket' ? r.ticket : key === 'date' ? r.last?.date || '' : key === 'new' ? r.ahead : r.waiting - r.ahead)
  return rows(d)
    .filter((r) => inFilter(r, state.filter))
    .filter((r) => !q || `${r.ticket} ${r.last?.subject || ''}`.toLowerCase().includes(q))
    .sort((a, b) => group(a) - group(b) || (val(a) > val(b) ? dir : val(a) < val(b) ? -dir : 0))
}

function start(key) {
  state.pending = key
  state.last = key
  state.done = null
  state.rowError = {}
  state.validatedNow = null
  render()
}

function refresh() {
  if (state.loading && state.data) return
  state.loading = true
  start(null)
  send('refresh')
}

function deliver(key) {
  if (state.pending || state.loading) return
  start(key)
  send('deliver', { ticket: key === '@develop' ? '' : key })
}

function validate(s) {
  if (state.pending || state.loading) return
  start(`@validate-${s.env.branch}`)
  send('validate', { branch: s.env.branch, commit: s.head?.hash || '' })
}

function editUrl(s) {
  state.editing = s.env.branch
  render()
  document.getElementById(`url-${s.env.branch}`)?.select()
}

function urlCell(s) {
  const env = s.env.deployment
  if (state.editing === s.env.branch) {
    const cancel = () => {
      state.editing = null
      render()
      document.getElementById(`edit-${s.env.branch}`)?.focus()
    }
    return h(
      'form',
      {
        className: 'url-edit',
        onsubmit: (e) => {
          e.preventDefault()
          state.editing = null
          start(null)
          send('url', { branch: s.env.branch, url: e.target.url.value })
        },
      },
      h('input', { id: `url-${s.env.branch}`, name: 'url', type: 'url', value: s.url, placeholder: 'https://…', pattern: 'https://.+', title: T.httpsOnly, 'aria-label': T.urlOf(env), onkeydown: (e) => { if (e.key === 'Escape') { e.stopPropagation(); cancel() } } }),
      h('button', { className: 'primary sm', type: 'submit' }, T.save),
      h('button', { className: 'sm', type: 'button', onclick: cancel }, T.cancel),
    )
  }
  if (!s.url) return h('div', { className: 'url' }, h('button', { id: `edit-${s.env.branch}`, className: 'sm', 'aria-label': T.addUrl, title: T.addUrl, onclick: () => editUrl(s) }, icon('edit'), h('span', { className: 'lbl' }, T.addUrl)))
  const shown = s.url.replace(/^https:\/\//, '')
  return h(
    'div',
    { className: 'url' },
    s.url.startsWith('https://') ? h('a', { href: s.url, title: T.open(env), 'aria-label': T.open(env) }, h('span', { className: 'ell' }, shown), icon('open')) : h('span', { className: 'plain', title: T.httpsOnly }, s.url),
    h('button', { id: `edit-${s.env.branch}`, className: 'icon', 'aria-label': T.editUrl(env), title: T.editUrl(env), onclick: () => editUrl(s) }, icon('edit')),
  )
}

function envState(s) {
  if (s.env.prod) return s.release ? h('span', { className: 'chip mono', title: T.releaseTag }, s.release) : h('span', { className: 'dim' }, T.noRelease)
  if (s.current) return h('span', { className: 'st ok' }, icon('check'), T.validatedAt(stamp(s.validated.at)))
  return h('span', { className: 'st wait' }, h('span', { className: 'dot' }), s.validated ? T.changedState : T.notValidated)
}

function envTable(d) {
  return h(
    'table',
    { className: 'grid envs' },
    h('caption', { className: 'sr-only' }, T.envsCaption),
    h('thead', {}, h('tr', {}, T.envsHead.map((t) => h('th', { scope: 'col' }, t)))),
    h(
      'tbody',
      {},
      d.envs.map((s) =>
        h(
          'tr',
          {},
          h('th', { scope: 'row' }, s.env.deployment, h('span', { className: 'chip mono' }, s.env.branch)),
          h('td', { title: s.head?.subject }, s.head ? [h('span', { className: 'mono' }, s.head.hash), h('span', { className: 'mono dim when' }, ` ${day(s.head.date)}`)] : h('span', { className: 'dim' }, T.notOnOrigin)),
          h('td', { className: 'urlcell', colSpan: state.editing === s.env.branch ? 2 : 1 }, urlCell(s)),
          state.editing !== s.env.branch && h('td', {}, envState(s)),
        ),
      ),
    ),
  )
}

function banner(tone, ic, title, help, action, result) {
  return h('section', { className: `banner ${tone}`, 'aria-label': title }, h('span', { className: 'b-ic' }, icon(ic)), h('div', { className: 'b-text' }, h('b', {}, title), h('span', {}, help), result), action)
}

function feedback(key) {
  if (state.done === key) return h('p', { className: 'feedback ok', role: 'status' }, icon('check'), T.opened)
  if (state.rowError[key]) return h('p', { className: 'feedback err', role: 'alert' }, icon('alert'), state.rowError[key])
  return null
}

function banners(d) {
  const st = stagingOf(d)
  if (!st) return []
  const env = st.env.deployment
  const out = []
  if (st.behind > 0) out.push(banner('wait', 'alert', T.behindTitle, T.behindHelp(st.behind, st.env.branch)))
  const key = `@validate-${st.env.branch}`
  if (!st.current && st.head) {
    const busy = state.pending === key
    const action = h('button', { id: 'validate', className: 'primary', 'aria-disabled': busy ? 'true' : null, title: `${T.validate} (v)`, onclick: () => validate(st) }, busyLabel(busy, T.validating, T.validate))
    out.push(
      st.validated
        ? banner('wait', 'clock', T.changedTitle(env), T.changedHelp(stamp(st.validated.at), st.validated.commit, st.head.hash), action, feedback(key))
        : banner('wait', 'clock', T.notValidatedTitle(env), T.notValidatedHelp, action, feedback(key)),
    )
  } else if (st.current && state.validatedNow === st.env.branch) out.push(banner('ok', 'check', T.validatedTitle(env), T.validatedHelp(st.validated.commit)))
  return out
}

function developSection(d) {
  const st = stagingOf(d)
  const busy = state.pending === '@develop'
  const list = state.more ? st.incoming : st.incoming.slice(0, 5)
  return h(
    'section',
    { className: 'block', 'aria-label': T.fromDevelop },
    h(
      'div',
      { className: 'bar' },
      h('h2', {}, T.fromDevelop),
      h('span', { className: 'mono dim' }, st.incoming.length),
      h('span', { className: 'help' }, T.developHelp(st.env.branch)),
      h('span', { className: 'grow' }),
      st.incoming.length > 0 && h('button', { id: 'develop', className: 'primary sm', 'aria-disabled': busy ? 'true' : null, title: `${T.deliverDevelop(st.env.branch)} (d)`, onclick: () => deliver('@develop') }, busyLabel(busy, T.opening, [icon('deliver'), T.deliverDevelop(st.env.branch)])),
    ),
    feedback('@develop'),
    st.incoming.length
      ? h(
          'table',
          { className: 'grid commits' },
          h('caption', { className: 'sr-only' }, T.developCaption),
          h('tbody', {}, list.map((c) => h('tr', {}, h('td', { className: 'mono dim' }, c.hash), h('td', { className: 'ell', title: c.subject }, c.subject), h('td', { className: 'mono dim num' }, day(c.date))))),
          st.incoming.length > 5 && h('tfoot', {}, h('tr', {}, h('td', { colSpan: 3 }, h('button', { id: 'more', className: 'sm', onclick: () => { state.more = !state.more; render() } }, state.more ? T.less : T.more(st.incoming.length - 5))))),
        )
      : h('p', { className: 'quiet' }, T.developDone),
  )
}

function sortHead(label, key, cls) {
  const on = state.sort[0] === key
  return h('th', { scope: 'col', className: cls, 'aria-sort': on ? (state.sort[1] > 0 ? 'ascending' : 'descending') : null }, h('button', { id: `sort-${key}`, className: 'th', onclick: () => { state.sort = [key, on ? -state.sort[1] : 1]; render() } }, label, icon('sort')))
}

function featureTable(d) {
  const list = visible(d)
  const all = rows(d)
  const H = T.featsHead
  state.cursor = Math.min(state.cursor, Math.max(0, list.length - 1))
  const keys = d.develop ? ['all', 'release'] : ['all', 'deliver', 'withdrawn', 'release']
  const segs = keys.map((k) => h('button', { id: `seg-${k}`, 'aria-pressed': String(state.filter === k), onclick: () => { state.filter = k; state.cursor = 0; render() } }, T.segs[k], h('span', { className: 'mono' }, all.filter((r) => inFilter(r, k)).length)))
  const body = []
  list.forEach((r, i) => {
    if (i === 0 || group(list[i - 1]) !== group(r)) body.push(h('tr', { className: 'group' }, h('th', { colSpan: 6, scope: 'colgroup' }, T.groups[group(r)], h('span', { className: 'mono' }, list.filter((x) => group(x) === group(r)).length))))
    const can = r.stage !== 'release'
    const busy = state.pending === r.ticket
    body.push(
      h(
        'tr',
        { id: `row-${i}`, tabIndex: -1, className: i === state.cursor ? 'cur' : '', onclick: () => { state.cursor = i; render() } },
        h('td', { className: 'mono tk' }, r.ticket),
        h('td', { className: 'subj', title: r.last?.subject }, r.withdrawn && h('span', { className: 'chip', title: T.withdrawnHelp }, icon('undo'), T.withdrawn), r.last ? subject(r.last.subject, r.ticket) : ''),
        h('td', { className: 'mono dim num date' }, r.last ? day(r.last.date) : ''),
        h('td', { className: 'mono num' }, can ? r.ahead : '–'),
        h('td', { className: 'mono num dim staged' }, r.stage === 'release' ? r.waiting : r.withdrawn ? '–' : r.waiting - r.ahead),
        h('td', { className: 'act' }, can && h('button', { id: `deliver-${r.ticket}`, className: 'sm', 'aria-disabled': busy ? 'true' : null, 'aria-label': T.deliverTo(r.ticket), title: T.deliverKey, onclick: (e) => { e.stopPropagation(); state.cursor = i; deliver(r.ticket) } }, busyLabel(busy, T.opening, [icon('deliver'), T.deliver]))),
      ),
    )
    const fb = feedback(r.ticket)
    if (fb) body.push(h('tr', { className: 'result' }, h('td', { colSpan: 6 }, fb)))
  })
  const empty = state.q ? T.noMatch(state.q) : state.filter === 'release' ? T.noRelease2 : T.noFeature
  return h(
    'section',
    { className: 'block', 'aria-label': T.features },
    h(
      'div',
      { className: 'bar' },
      h('div', { className: 'segs', role: 'group', 'aria-label': T.filterFeatures }, segs),
      h('span', { className: 'grow' }),
      h('label', { className: 'search' }, icon('search'), h('span', { className: 'sr-only' }, T.filterLabel), h('input', { id: 'q', type: 'search', value: state.q, placeholder: T.filter, oninput: (e) => { state.q = e.target.value; state.cursor = 0; render() } }), kbd('/')),
    ),
    h(
      'table',
      { className: 'grid feats' },
      h('caption', { className: 'sr-only' }, T.featsCaption),
      h('thead', {}, h('tr', {}, sortHead(H.ticket, 'ticket', 'tk'), h('th', { scope: 'col' }, H.last), sortHead(H.date, 'date', 'num date'), sortHead(H.new, 'new', 'num new'), sortHead(H.staged, 'staged', 'num staged'), h('th', { className: 'act' }, h('span', { className: 'sr-only' }, H.action)))),
      h('tbody', {}, body.length ? body : h('tr', {}, h('td', { colSpan: 6, className: 'quiet' }, empty))),
    ),
  )
}

function summary(d) {
  const st = stagingOf(d)
  const all = rows(d)
  const parts = [
    st && !st.current && [h('span', { className: 'dot' }), T.toValidate(st.env.deployment)],
    st && st.behind > 0 && [h('span', { className: 'dot' }), T.notMergedBack],
    st && st.current && [h('span', { className: 'ok' }, icon('check')), T.validatedShort(st.env.deployment)],
    d.develop ? st && T.developToDeliver(st.incoming.length) : st && T.toDeliver(all.filter((r) => r.stage !== 'release').length),
    T.waiting(all.filter((r) => r.stage === 'release').length),
  ].filter(Boolean)
  return parts.map((p, i) => h('span', { className: 'part' }, p, i < parts.length - 1 && h('span', { className: 'sep' }, '·')))
}

function legend() {
  return h('p', { className: 'legend', id: 'legend' }, T.keys.map(([a, b]) => h('span', {}, kbd(a), ` ${b}`)))
}

function centered(ic, title, text, alert) {
  return h('div', { className: 'center', role: alert ? 'alert' : null }, h('span', { className: 'c-ic' }, icon(ic)), h('h2', {}, title), h('p', {}, text), h('button', { id: 'refresh', onclick: refresh }, icon('refresh'), T.refresh))
}

function render() {
  const d = state.data
  const app = document.getElementById('app')
  const focus = document.activeElement?.id
  const caret = document.activeElement?.selectionStart
  if (!d && state.loading) return app.replaceChildren(h('div', { className: 'center', role: 'status' }, h('span', { className: 'ring' }), h('h2', {}, T.reading), h('p', {}, T.readingHelp)))
  if (!d) return app.replaceChildren(centered('alert', T.cantRead, state.error, true))
  if (!d.envs.length) return app.replaceChildren(centered('info', T.noEnv, T.noEnvHelp((c) => h('code', {}, c))))
  app.replaceChildren(
    ...[
      h(
        'div',
        { className: 'toolbar' },
        h('p', { className: 'summary' }, summary(d)),
        h('button', { id: 'keys', className: 'icon', 'aria-pressed': String(state.keys), 'aria-controls': 'legend', 'aria-label': T.shortcuts, title: T.shortcutsKey, onclick: () => { state.keys = !state.keys; render() } }, icon('keys')),
        h('button', { id: 'refresh', className: 'ghost sm', 'aria-disabled': state.loading ? 'true' : null, title: T.refreshKey, onclick: refresh }, busyLabel(state.loading, T.refreshing, [icon('refresh'), T.refresh])),
      ),
      state.keys && legend(),
      d.note && h('p', { className: 'note', role: 'status' }, icon('alert'), d.note),
      state.error && h('p', { className: 'feedback err', role: 'alert' }, icon('alert'), state.error),
      h(
        'div',
        { className: state.loading ? 'panel busy' : 'panel' },
        envTable(d),
        banners(d),
        d.develop && stagingOf(d) && developSection(d),
        featureTable(d),
        h('p', { className: 'handoff' }, icon('info'), h('span', {}, T.handoff((t) => h('b', {}, t)))),
      ),
    ].filter(Boolean),
  )
  if (focus) {
    const el = document.getElementById(focus)
    el?.focus()
    if (caret != null && el?.setSelectionRange) el.setSelectionRange(caret, caret)
  }
}

function moveTo(i) {
  state.cursor = i
  render()
  document.getElementById(`row-${state.cursor}`)?.focus()
}

document.addEventListener('keydown', (e) => {
  const d = state.data
  if (e.target.matches('input[type=search]')) {
    if (e.key === 'Escape') { state.q = ''; render(); e.target.blur() }
    if (e.key === 'Enter' || e.key === 'ArrowDown') { e.preventDefault(); e.target.blur(); moveTo(0) }
    return
  }
  if (e.target.matches('input, textarea') || e.ctrlKey || e.metaKey || e.altKey || !d || !d.envs.length) return
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('button, a')) return
  const list = visible(d)
  const r = list[state.cursor]
  const st = stagingOf(d)
  const act = {
    '/': () => document.getElementById('q')?.focus(),
    j: () => moveTo(Math.min(state.cursor + 1, list.length - 1)),
    ArrowDown: () => moveTo(Math.min(state.cursor + 1, list.length - 1)),
    k: () => moveTo(Math.max(state.cursor - 1, 0)),
    ArrowUp: () => moveTo(Math.max(state.cursor - 1, 0)),
    Enter: () => { if (r && r.stage !== 'release') deliver(r.ticket) },
    v: () => { if (st && !st.current && st.head) validate(st) },
    d: () => { if (d.develop && st?.incoming.length) deliver('@develop') },
    r: refresh,
    '?': () => { state.keys = !state.keys; render() },
    Escape: () => { state.q = ''; render() },
  }[e.key]
  if (act) { e.preventDefault(); act() }
})

squadron.on((msg) => {
  if (!msg || msg.to !== me) return
  const key = state.last
  state.pending = null
  state.last = null
  if (msg.type === 'report') {
    if (key?.startsWith('@validate-')) state.validatedNow = key.slice(10)
    state.data = msg
    state.error = ''
    state.loading = false
  } else if (msg.type === 'opened') state.done = key
  else if (msg.type === 'error') {
    state.loading = false
    if (key && state.data) state.rowError = { [key]: msg.message }
    else state.error = msg.message
  }
  render()
})

squadron.language?.((next) => {
  if (next === lang || !TEXTS[next]) return
  lang = next
  rules = new Intl.PluralRules(lang)
  T = TEXTS[lang]
  document.documentElement.lang = lang
  if (!state.pending) {
    state.loading = true
    send('refresh')
  }
  render()
})

render()
send('ready')
