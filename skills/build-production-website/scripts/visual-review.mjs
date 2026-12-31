import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'

// Inspect the current state without clicking, submitting forms, or logging page text.
export async function inspectVisual(page) {
  return page.evaluate(() => {
    const root = document.documentElement
    const viewport = { width: root.clientWidth, height: root.clientHeight }
    const activeModal =
      document.querySelector('dialog:modal') ||
      [...document.querySelectorAll('[aria-modal="true"]')].find((el) => el.getClientRects().length)
    const scope = activeModal || document.body
    const findings = []
    const counts = { text: 0, contrastChecked: 0, contrastSkipped: 0, controls: 0, hitTested: 0 }
    let truncated = false
    const styleCache = new WeakMap()
    const style = (el) => {
      if (!styleCache.has(el)) styleCache.set(el, getComputedStyle(el))
      return styleCache.get(el)
    }
    const path = (el) => {
      const result = []
      for (let p = el; p && p !== document.body && p !== root; p = p.parentElement) {
        let index = 1
        for (
          let sibling = p.previousElementSibling;
          sibling;
          sibling = sibling.previousElementSibling
        ) {
          if (sibling.tagName === p.tagName) index++
        }
        result.unshift(p.localName + ':nth-of-type(' + index + ')')
      }
      return 'body' + (result.length ? ' > ' + result.join(' > ') : '')
    }
    const add = (code, el, detail, level = 'review') => {
      if (findings.length >= 100) {
        truncated = true
        if (level !== 'blocker') return
        const advisory = findings.findIndex((f) => f.level !== 'blocker')
        if (advisory < 0) return
        findings.splice(advisory, 1)
      }
      const box = el.getBoundingClientRect()
      findings.push({
        code,
        level,
        target: path(el),
        x: Math.round(box.left + scrollX),
        y: Math.round(box.top + scrollY),
        detail,
      })
    }
    const visible = (el) => {
      const box = el.getBoundingClientRect()
      if (box.width <= 1 || box.height <= 1 || style(el).visibility !== 'visible') return false
      if (
        el.checkVisibility &&
        !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })
      )
        return false
      return !el.closest('[inert]')
    }
    const rgb = (value) => {
      const match = /^rgb\((\d+), (\d+), (\d+)\)$/.exec(value)
      return match ? match.slice(1).map(Number) : null
    }
    const luminance = (channels) =>
      channels.reduce((total, n, i) => {
        const c = n / 255
        const linear = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
        return total + linear * [0.2126, 0.7152, 0.0722][i]
      }, 0)
    function contrast(el) {
      const s = style(el)
      const fg = rgb(s.color)
      if (
        !fg ||
        s.textShadow !== 'none' ||
        (s.webkitTextFillColor && s.webkitTextFillColor !== s.color)
      )
        return
      let bg
      for (let p = el; p; p = p.parentElement) {
        const ps = style(p)
        if (
          ps.opacity !== '1' ||
          ps.filter !== 'none' ||
          ps.mixBlendMode !== 'normal' ||
          ps.backdropFilter !== 'none'
        )
          return
        if (!bg) {
          if (ps.backgroundImage !== 'none') return
          if (ps.backgroundColor !== 'rgba(0, 0, 0, 0)') {
            bg = rgb(ps.backgroundColor)
            if (!bg) return
          }
        }
      }
      if (!bg) return
      const a = luminance(fg),
        b = luminance(bg)
      const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
      const size = parseFloat(s.fontSize)
      const minimum = size >= 24 || (size >= 56 / 3 && parseInt(s.fontWeight, 10) >= 700) ? 3 : 4.5
      return { ratio, minimum }
    }
    const interactive =
      'a[href],button,input:not([type=hidden]),textarea,select,summary,[role=button],[role=link],[role=tab],[role=switch]'
    function inspectText(el, nodes) {
      counts.text++
      const result = contrast(el)
      if (result) {
        counts.contrastChecked++
        if (result.ratio < result.minimum)
          add(
            'low-contrast',
            el,
            'Estimated ' +
              Math.floor(result.ratio * 100) / 100 +
              ':1, review against ' +
              result.minimum +
              ':1',
          )
      } else counts.contrastSkipped++
      const rects = []
      for (const node of nodes) {
        const range = document.createRange()
        range.selectNodeContents(node)
        for (const rect of range.getClientRects())
          if (rect.width > 1 && rect.height > 1) rects.push(rect)
      }
      if (!rects.length) return
      for (let p = el; p && p !== document.body; p = p.parentElement) {
        const s = style(p)
        if (s.display === 'inline') continue
        const x = ['hidden', 'clip'].includes(s.overflowX)
        const y = ['hidden', 'clip'].includes(s.overflowY)
        if (!x && !y) continue
        const box = p.getBoundingClientRect()
        if (box.width <= 1 || box.height <= 1) return
        const cut = rects.some(
          (r) =>
            (x && (r.left < box.left - 2 || r.right > box.right + 2)) ||
            (y && (r.top < box.top - 3 || r.bottom > box.bottom + 3)),
        )
        if (!cut) continue
        const intentional = s.textOverflow === 'ellipsis' || parseInt(s.webkitLineClamp, 10) > 0
        add(
          intentional ? 'truncated-text' : 'clipped-text',
          el,
          (intentional ? 'Confirm intended truncation in ' : 'Text extends beyond ') + path(p),
        )
        return
      }
    }
    function inspectControl(el) {
      if (el.matches(':disabled,[aria-disabled="true"]')) return
      counts.controls++
      const box = el.getBoundingClientRect()
      if ((box.width < 24 || box.height < 24) && style(el).display !== 'inline')
        add(
          'small-target',
          el,
          Math.round(box.width) +
            ' by ' +
            Math.round(box.height) +
            ' CSS pixels. Check hit area and spacing.',
        )
      if (
        box.left < 0 ||
        box.right > viewport.width ||
        box.top < 0 ||
        box.bottom > viewport.height ||
        el.getClientRects().length !== 1 ||
        style(el).pointerEvents === 'none'
      )
        return
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
        const r = p.getBoundingClientRect()
        if (
          (style(p).overflowX !== 'visible' &&
            (box.left < r.left - 1 || box.right > r.right + 1)) ||
          (style(p).overflowY !== 'visible' && (box.top < r.top - 1 || box.bottom > r.bottom + 1))
        )
          return
      }
      counts.hitTested++
      const points = [
        [0.5, 0.5],
        [0.25, 0.5],
        [0.75, 0.5],
        [0.5, 0.25],
        [0.5, 0.75],
      ]
      const hits = points.map(([x, y]) =>
        document.elementFromPoint(box.left + x * box.width, box.top + y * box.height),
      )
      const reached = hits.map((t) => !!t && (el.contains(t) || t.closest('label')?.control === el))
      if (reached[0]) return
      if (reached.some(Boolean))
        add('obstructed-center', el, 'The center missed the target. Inspect overlays and hit area.')
      else if (hits.every((t) => t && t === hits[0]) && !hits[0].contains(el))
        add('covered-control', el, 'Five pointer samples hit ' + path(hits[0]), 'blocker')
      else add('check-hit-area', el, 'No sample hit the control. Check shape and stacking.')
    }
    const walker = document.createTreeWalker(scope, NodeFilter.SHOW_ELEMENT)
    let scanned = 0
    for (let el = scope; el; el = walker.nextNode()) {
      if (++scanned > 8000) {
        truncated = true
        break
      }
      if (!(el instanceof HTMLElement) || el.matches('script,style,noscript,template')) continue
      const control = el.matches(interactive)
      const texts = [...el.childNodes].filter((n) => n.nodeType === 3 && n.nodeValue.trim())
      if ((!control && !texts.length) || !visible(el)) continue
      if (control) inspectControl(el)
      if (texts.length && !el.matches('textarea,option,select,:disabled')) inspectText(el, texts)
    }
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced)
      for (const animation of document.getAnimations()) {
        const target = animation.effect?.target
        if (
          !target ||
          !(target instanceof HTMLElement) ||
          !visible(target) ||
          animation.playState !== 'running'
        )
          continue
        const t = animation.effect.getTiming()
        if (t.iterations === Infinity || Number(t.duration) * t.iterations > 500)
          add(
            'reduced-motion-review',
            target,
            'Long or looping animation runs with reduced motion requested.',
          )
      }
    return {
      viewport,
      reducedMotion: reduced,
      modal: Boolean(activeModal),
      counts,
      truncated,
      findings,
    }
  })
}

const escape = (v) =>
  String(v)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
export async function writeReview(dir, results) {
  const cards = results
    .map((r) => {
      const audit = r.visual
      const issues = r.issues.map((issue) => '<li>' + escape(issue) + '</li>').join('')
      const items =
        audit?.findings
          .map(
            (f) =>
              '<li><b>' +
              escape(f.level + ' / ' + f.code) +
              '</b> at ' +
              f.x +
              ', ' +
              f.y +
              '<br>' +
              escape(f.detail) +
              '<br><code>' +
              escape(f.target) +
              '</code></li>',
          )
          .join('') || ''
      const figures = ['screen', 'full']
        .map((key, i) => {
          const file = r.captures?.[key]
          if (!file) return ''
          const label = i ? 'Full page' : 'First viewport'
          return (
            '<figure><figcaption>' +
            label +
            '</figcaption><a href="' +
            escape(file) +
            '"><img loading="lazy" src="' +
            escape(file) +
            '" alt="' +
            label +
            ' at ' +
            r.width +
            ' pixels"></a></figure>'
          )
        })
        .join('')
      const summary = audit
        ? 'Hit-tested ' +
          audit.counts.hitTested +
          ' of ' +
          audit.counts.controls +
          ' controls. Estimated contrast on ' +
          audit.counts.contrastChecked +
          ' of ' +
          audit.counts.text +
          ' text elements.' +
          (audit.truncated ? ' Inspection limit reached. Review manually.' : '')
        : 'Inspection incomplete.'
      return (
        '<article><h2>' +
        escape(r.route) +
        ' <span>' +
        r.width +
        ' px</span></h2><div>' +
        figures +
        '</div><p>' +
        summary +
        '</p>' +
        (issues || items
          ? '<ul>' + issues + items + '</ul>'
          : '<p>Review the visual hierarchy, crop and states by hand.</p>') +
        '</article>'
      )
    })
    .join('')
  const html =
    '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<title>Visual review</title><style>*{box-sizing:border-box}body{font:16px/1.5 system-ui;color:#1e3037;background:#f3f5f3;margin:3vw auto;padding:1rem;max-width:1440px}main,article div{display:grid;gap:1rem;grid-template-columns:repeat(2,minmax(0,1fr))}article{background:white;border-radius:12px;padding:1rem;overflow-wrap:anywhere}h2{margin-top:0}span{float:right;font-size:1rem}figure{margin:0}figcaption{font-size:14px;margin-bottom:.35rem}img{display:block;width:100%;max-height:380px;object-fit:contain;object-position:top;border:1px solid #bbc6c6}li{margin:.6rem 0}code{font-size:.8rem}b{color:#8b3025}@media(max-width:880px){main{grid-template-columns:1fr}}</style>' +
    '<h1>Visual review</h1><p>Open an image at full size. Verify possible defects on the actual page. Screenshots can contain private data.</p><main>' +
    cards +
    '</main></html>'
  await writeFile(join(dir, 'review.html'), html, { flag: 'wx', mode: 0o600 })
}
