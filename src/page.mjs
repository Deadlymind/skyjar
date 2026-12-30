// This same function paints the live page and the script-free preview on the runner.
export function translatePage({html,lang,words,languages,tested}) {
  const doc = html ? new DOMParser().parseFromString(html,'text/html') : document
  const root = doc.documentElement
  root.lang = lang
  root.dir = ['ar','ur'].includes(lang) ? 'rtl' : 'ltr'
  const modern = root.dataset.look === 'new'
  const number = new Intl.NumberFormat(lang)
  for (const [attr,prop] of [['data-say','textContent'],['data-say-label','aria-label'],['data-content','content']]) {
    for (const el of doc.querySelectorAll('[' + attr + ']')) {
      const key = el.getAttribute(attr), text = words[key]
      if (typeof text !== 'string') throw Error('Missing text for ' + key)
      if (prop === 'textContent') el.textContent = text
      else el.setAttribute(prop, text)
    }
  }
  const address = code => {
    const url = new URL('https://skyjar.deadlymind.com/')
    if (modern) url.searchParams.set('look','new')
    if (code !== 'en') url.searchParams.set('lang',code)
    return url
  }
  const url = address(lang)
  doc.querySelector('a.mark, [data-say="missingBack"]')?.setAttribute('href', '/' + url.search)
  const page = doc.querySelector('link[rel="canonical"]')
  if (page) {
    page.href = url.href
    // The English pre-render has an English tag. Other languages use the
    // same still life with bare glass until the live tag can be painted.
    for (const el of doc.querySelectorAll('.still img,.still source,img.still')) {
      const attr = el.localName === 'source' ? 'srcset' : 'src'
      const source = el.getAttribute(attr)
      const next = source.replace(/(?:-plain)?.webp$/,lang==='en' ? '.webp' : '-plain.webp')
      if (next !== source) el.setAttribute(attr,next)
    }
    doc.querySelector('meta[property="og:url"]').content = url.href
    for (const el of doc.querySelectorAll('meta[property="og:image"],meta[name="twitter:image"]')) {
      el.content = url.origin + (lang==='en' ? '/share.jpg' : '/social/' + lang + '.jpg')
    }
    for (const el of doc.querySelectorAll('link[hreflang]')) el.remove()
    for (const code of [...languages,'x-default']) {
      const link = doc.createElement('link')
      link.rel = 'alternate'
      link.hreflang = code
      link.href = address(code==='x-default' ? 'en' : code).href
      doc.head.append(link)
    }
    const manifest = doc.querySelector('link[rel="manifest"]')
    manifest.setAttribute('href', lang==='en' ? '/app.webmanifest' : '/locales/'+lang+'.webmanifest')
    const choice = doc.querySelector('[data-switch]')
    choice.setAttribute('href','?look=' + (modern ? 'classic' : 'new-kept') + (lang==='en' ? '' : '&lang=' + lang))
    for (const [i,el] of [...doc.querySelectorAll('.tips li')].entries()) {
      el.querySelector('h3').textContent = words.how[i][0]
      el.querySelector('p').textContent = words.how[i][1]
    }
    for (const el of doc.querySelectorAll('[data-zoom]')) el.textContent = words.magnification.replace('{value}', number.format(Number(el.dataset.zoom)))
    for (const el of doc.querySelectorAll('.drawing text:not([data-zoom])')) {
      if (!el.dataset.number && Number.isFinite(Number(el.textContent))) el.dataset.number = el.textContent
      if (el.dataset.number) el.textContent = number.format(Number(el.dataset.number))
    }
    doc.querySelectorAll('#can p').forEach((el,i) => { el.textContent = words.can[i] })
    doc.querySelector('#tested').textContent = words.test.replace(/\{(\w+)\}/g, (_,key)=>number.format(tested[key]))
    doc.body.dataset.dropText = words.drop
  }
  if (html) return '<!doctype html>\n' + root.outerHTML + '\n'
}
