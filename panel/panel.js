const me = Math.random().toString(36).slice(2)
const lang = (navigator.language || 'en').toLowerCase()
const fr = lang.startsWith('fr')

const T = fr
  ? {
      title: 'Environnements',
      refresh: 'Actualiser',
      loading: 'Chargement…',
      none: 'Aucun environnement de déploiement trouvé : bitbucket-pipelines.yml n’a pas de branche avec un deployment.',
      url: 'URL de l’environnement (https://…)',
      head: 'Déployé : ',
      incoming: (n, s) => `${n} commit${n > 1 ? 's' : ''} de ${s} à livrer`,
      upToDate: (s) => `À jour avec ${s}`,
      validated: (d) => `Staging validée le ${d}`,
      changed: 'Staging modifiée depuis sa validation',
      notValidated: 'Staging pas encore validée',
      validate: 'Valider la staging',
      deliver: (e) => `Livrer en ${e}`,
      unstaged: (n) => `⚠ ${n} commit${n > 1 ? 's' : ''} partirai${n > 1 ? 'ent' : 't'} en production sans être passé${n > 1 ? 's' : ''} par la staging`,
      confirm: 'Confirmer : livrer quand même',
      opened: 'La fenêtre Nouvel agent est ouverte : l’agent vous montrera les commits et attendra votre feu vert.',
      make: (t) => `via make ${t}`,
      source: (s) => `Les changements viennent de ${s}.`,
    }
  : {
      title: 'Environments',
      refresh: 'Refresh',
      loading: 'Loading…',
      none: 'No deployment environment found: bitbucket-pipelines.yml has no branch with a deployment.',
      url: 'Environment URL (https://…)',
      head: 'Deployed: ',
      incoming: (n, s) => `${n} commit${n > 1 ? 's' : ''} of ${s} to deliver`,
      upToDate: (s) => `Up to date with ${s}`,
      validated: (d) => `Staging validated on ${d}`,
      changed: 'Staging changed since its validation',
      notValidated: 'Staging not validated yet',
      validate: 'Validate staging',
      deliver: (e) => `Deliver to ${e}`,
      unstaged: (n) => `⚠ ${n} commit${n > 1 ? 's' : ''} would reach production without going through staging`,
      confirm: 'Confirm: deliver anyway',
      opened: 'The New agent window is open: the agent will show you the commits and wait for your go.',
      make: (t) => `via make ${t}`,
      source: (s) => `Changes come from ${s}.`,
    }

const state = { data: null, error: '', note: '', confirm: '', at: 0 }
const send = (type, extra = {}) => squadron.send({ ...extra, type, to: me, lang })

function h(tag, props = {}, ...children) {
  const el = document.createElement(tag)
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v)
    else if (k in el) el[k] = v
    else el.setAttribute(k, v)
  }
  el.append(...children.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false))
  return el
}

const commitLine = (c) => h('li', {}, h('code', {}, c.hash), c.subject, h('span', { className: 'muted' }, ` · ${c.date}`))

// Production asks a second click when staging is not validated as it is, or when commits skipped it.
function deliver(s, risky) {
  if (risky && (state.confirm !== s.env.branch || Date.now() - state.at > 5000)) {
    state.confirm = s.env.branch
    state.at = Date.now()
    return render()
  }
  state.confirm = ''
  state.note = ''
  send('deliver', { branch: s.env.branch })
}

function card(s, d) {
  const staging = d.envs.find((x) => !x.env.prod)
  const risky = s.env.prod && (!staging || !staging.current || s.unstaged.length > 0)
  const asking = state.confirm === s.env.branch && Date.now() - state.at <= 5000
  return h(
    'section',
    { className: 'env' },
    h('div', { className: 'bar' }, h('strong', {}, s.env.deployment), h('span', { className: `tag ${s.env.prod ? 'err' : ''}` }, s.env.branch), s.env.target && h('span', { className: 'muted' }, T.make(s.env.target))),
    h('div', { className: 'bar' }, h('input', { value: s.url, placeholder: T.url, 'aria-label': T.url, onchange: (e) => send('url', { branch: s.env.branch, url: e.target.value }) })),
    s.head && h('p', { className: 'muted' }, T.head, h('code', {}, s.head.hash), ` ${s.head.subject} · ${s.head.date}`),
    s.incoming.length ? h('details', {}, h('summary', {}, T.incoming(s.incoming.length, d.source)), h('ul', { className: 'commits' }, s.incoming.map(commitLine))) : h('p', { className: 'muted' }, T.upToDate(d.source)),
    s.unstaged.length > 0 && h('details', { open: true }, h('summary', { className: 'warn' }, T.unstaged(s.unstaged.length)), h('ul', { className: 'commits' }, s.unstaged.map(commitLine))),
    !s.env.prod && h('p', { className: s.current ? 'muted' : 'warn' }, s.current ? T.validated(new Date(s.validated.at).toLocaleString(lang)) : s.validated ? T.changed : T.notValidated),
    h(
      'div',
      { className: 'bar' },
      !s.env.prod && !s.current && h('button', { onclick: () => send('validate', { branch: s.env.branch }) }, T.validate),
      h('span', { className: 'status' }),
      h('button', { className: asking ? 'danger' : 'primary', disabled: !s.incoming.length, onclick: () => deliver(s, risky) }, asking ? T.confirm : T.deliver(s.env.deployment)),
    ),
  )
}

function render() {
  const d = state.data
  document.getElementById('app').replaceChildren(
    ...[
      h('header', { className: 'bar' }, h('strong', {}, T.title), h('span', { className: 'status muted', role: 'status' }, d ? T.source(d.source) : T.loading), h('button', { onclick: () => { state.data = null; render(); send('refresh') } }, T.refresh)),
      state.error && h('p', { className: 'error' }, state.error),
      state.note && h('p', { className: 'muted' }, state.note),
      d?.note && h('p', { className: 'warn' }, d.note),
      d && (d.envs.length ? d.envs.map((s) => card(s, d)) : h('p', { className: 'muted empty' }, T.none)),
    ]
      .flat(Infinity)
      .filter(Boolean),
  )
}

squadron.on((msg) => {
  if (!msg || msg.to !== me) return
  if (msg.type === 'report') {
    state.data = msg
    state.error = ''
  } else if (msg.type === 'opened') state.note = T.opened
  else if (msg.type === 'error') {
    state.error = msg.message
    if (!state.data) state.data = { envs: [], source: '' }
  }
  render()
})

render()
send('ready')
