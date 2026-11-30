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
      release: (t) => `Dernière MEP : ${t}`,
      behind: (n) => `main n’est pas remergée dans la recette : ${n} commit${n > 1 ? 's' : ''} de la production lui manque${n > 1 ? 'nt' : ''}. La PR main → staging suit chaque MEP, le jour même.`,
      develop: (n) => `${n} commit${n > 1 ? 's' : ''} de develop à livrer en recette`,
      developDone: 'develop est entièrement en recette.',
      deliverDevelop: 'Livrer develop en recette',
      toStaging: (n) => `${n} feature${n > 1 ? 's' : ''} à livrer en recette`,
      stagingDone: 'Aucune feature à livrer en recette.',
      ahead: (n) => `${n} commit${n > 1 ? 's' : ''}`,
      withdrawn: 'retiré de la recette',
      deliver: 'Livrer en recette',
      validated: (d) => `Recette validée le ${d}`,
      changed: 'Recette modifiée depuis sa validation',
      notValidated: 'Recette pas encore validée',
      validate: 'Valider la recette',
      toProd: (n) => `${n} feature${n > 1 ? 's' : ''} en recette, en attente de MEP`,
      prodDone: 'Rien en recette qui attende la MEP.',
      notInProd: (n) => `${n} feature${n > 1 ? 's' : ''} pas encore en production`,
      mep: 'La mise en production se prépare avec l’extension MEP : bouton MEP de la barre d’outils de l’agent.',
      opened: 'La fenêtre Nouvel agent est ouverte : l’agent vous montrera les commits et attendra votre feu vert avant d’ouvrir la PR.',
    }
  : {
      title: 'Environments',
      refresh: 'Refresh',
      loading: 'Loading…',
      none: 'No deployment environment found: bitbucket-pipelines.yml has no branch with a deployment.',
      url: 'Environment URL (https://…)',
      head: 'Deployed: ',
      release: (t) => `Last release: ${t}`,
      behind: (n) => `main is not merged back into staging: ${n} commit${n > 1 ? 's' : ''} of production missing. The main → staging pull request follows each release, the same day.`,
      develop: (n) => `${n} commit${n > 1 ? 's' : ''} of develop to deliver to staging`,
      developDone: 'develop is entirely in staging.',
      deliverDevelop: 'Deliver develop to staging',
      toStaging: (n) => `${n} feature${n > 1 ? 's' : ''} to deliver to staging`,
      stagingDone: 'No feature to deliver to staging.',
      ahead: (n) => `${n} commit${n > 1 ? 's' : ''}`,
      withdrawn: 'withdrawn from staging',
      deliver: 'Deliver to staging',
      validated: (d) => `Staging validated on ${d}`,
      changed: 'Staging changed since its validation',
      notValidated: 'Staging not validated yet',
      validate: 'Validate staging',
      toProd: (n) => `${n} feature${n > 1 ? 's' : ''} in staging, waiting for a release`,
      prodDone: 'Nothing in staging waits for a release.',
      notInProd: (n) => `${n} feature${n > 1 ? 's' : ''} not in production yet`,
      mep: 'Production releases are prepared with the Production release extension: its button in the agent’s toolbar.',
      opened: 'The New agent window is open: the agent will show you the commits and wait for your go before opening the pull request.',
    }

const state = { data: null, error: '', note: '' }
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

function deliver(ticket) {
  state.note = ''
  send('deliver', { ticket })
}

function featureLine(f, staging) {
  return h(
    'li',
    { className: 'feature' },
    h('code', {}, f.ticket),
    staging && h('span', { className: 'muted' }, T.ahead(f.ahead)),
    f.withdrawn && h('span', { className: 'tag err' }, T.withdrawn),
    h('span', { className: 'muted grow' }, f.last ? `${f.last.subject} · ${f.last.date}` : ''),
    staging && h('button', { onclick: () => deliver(f.ticket) }, T.deliver),
  )
}

function stagingBody(s, d) {
  if (d.develop) {
    return [
      s.incoming.length ? h('details', {}, h('summary', {}, T.develop(s.incoming.length)), h('ul', { className: 'commits' }, s.incoming.map(commitLine))) : h('p', { className: 'muted' }, T.developDone),
      s.incoming.length > 0 && h('div', { className: 'bar' }, h('button', { className: 'primary', onclick: () => deliver('') }, T.deliverDevelop)),
    ]
  }
  return s.features.length ? h('details', { open: true }, h('summary', {}, T.toStaging(s.features.length)), h('ul', { className: 'commits' }, s.features.map((f) => featureLine(f, true)))) : h('p', { className: 'muted' }, T.stagingDone)
}

function card(s, d) {
  const hasStaging = d.envs.some((x) => !x.env.prod)
  return h(
    'section',
    { className: 'env' },
    h('div', { className: 'bar' }, h('strong', {}, s.env.deployment), h('span', { className: `tag ${s.env.prod ? 'err' : ''}` }, s.env.branch)),
    h('div', { className: 'bar' }, h('input', { value: s.url, placeholder: T.url, 'aria-label': T.url, onchange: (e) => send('url', { branch: s.env.branch, url: e.target.value }) })),
    s.head && h('p', { className: 'muted' }, T.head, h('code', {}, s.head.hash), ` ${s.head.subject} · ${s.head.date}`),
    s.env.prod && s.release && h('p', { className: 'muted' }, T.release(s.release)),
    !s.env.prod && s.behind > 0 && h('p', { className: 'warn' }, T.behind(s.behind)),
    s.env.prod
      ? [
          s.features.length
            ? h('details', { open: true }, h('summary', {}, hasStaging ? T.toProd(s.features.length) : T.notInProd(s.features.length)), h('ul', { className: 'commits' }, s.features.map((f) => featureLine(f, false))))
            : h('p', { className: 'muted' }, T.prodDone),
          h('p', { className: 'muted' }, T.mep),
        ]
      : [
          stagingBody(s, d),
          h(
            'div',
            { className: 'bar' },
            h('span', { className: s.current ? 'muted grow' : 'warn grow' }, s.current ? T.validated(new Date(s.validated.at).toLocaleString(lang)) : s.validated ? T.changed : T.notValidated),
            !s.current && h('button', { onclick: () => send('validate', { branch: s.env.branch }) }, T.validate),
          ),
        ],
  )
}

function render() {
  const d = state.data
  document.getElementById('app').replaceChildren(
    ...[
      h('header', { className: 'bar' }, h('strong', {}, T.title), h('span', { className: 'status muted', role: 'status' }, d ? '' : T.loading), h('button', { onclick: () => { state.data = null; render(); send('refresh') } }, T.refresh)),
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
    if (!state.data) state.data = { envs: [], develop: false }
  }
  render()
})

render()
send('ready')
