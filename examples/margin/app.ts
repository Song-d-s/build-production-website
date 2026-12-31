function required<T extends HTMLElement>(scope: ParentNode, selector: string): T {
  const el = scope.querySelector<T>(selector)
  if (!el) throw new Error('Reading list element is missing')
  return el
}
const filter = required<HTMLButtonElement>(document, '#filter')
const count = required(filter, 'span')
const message = required(document, '[role=status]')
const empty = required(document, '#empty')
const notes = [...document.querySelectorAll('article')].map((article) => ({
  article,
  button: required<HTMLButtonElement>(article, 'button'),
  label: required(article, 'h2').textContent,
  key: 'margin.' + article.id,
}))

function refresh() {
  try {
    const saved = notes.map((note) => localStorage.getItem(note.key) === '1')
    const total = saved.filter(Boolean).length
    const filtered = location.hash === '#saved'
    count.textContent = String(total)
    filter.hidden = false
    filter.setAttribute('aria-pressed', String(filtered))
    empty.hidden = !filtered || total > 0
    notes.forEach(({ article, button, label }, index) => {
      const selected = saved[index] === true
      if (filtered && !selected && document.activeElement === button) filter.focus()
      article.hidden = filtered && !selected
      button.hidden = false
      button.dataset.saved = String(selected)
      button.textContent = selected ? 'Remove' : 'Save'
      button.setAttribute('aria-label', button.textContent + ' ' + label)
    })
    message.textContent = ''
  } catch {
    message.textContent = 'Storage unavailable. Allow browser storage and reload to save notes.'
    empty.hidden = true
    filter.hidden = true
    notes.forEach(({ article, button }) => {
      article.hidden = false
      button.hidden = true
    })
  }
}

for (const { button, key } of notes) {
  button.addEventListener('click', () => {
    try {
      if (localStorage.getItem(key) === '1') localStorage.removeItem(key)
      else localStorage.setItem(key, '1')
      refresh()
    } catch {
      message.textContent = 'Could not save the change. Try again.'
    }
  })
}
filter.addEventListener('click', () => {
  const toggle = location.hash === '#saved' ? '' : '#saved'
  history.pushState(null, '', location.pathname + location.search + toggle)
  refresh()
})
window.addEventListener('popstate', refresh)
window.addEventListener('storage', refresh)
refresh()
