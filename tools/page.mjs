// Writes all words of the page out of src/words.js into index.html, so that they stand there before
// the program has come, and also for somebody who has scripts switched off. It writes the list of the
// program's files as well: then a browser fetches them all at once and not one after the other.
//   node tools/page.mjs           writes them
//   node tools/page.mjs --check   says whether they are right
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { drawings } from './drawings.js'
import { say, tested, words } from '../src/words.js'
import { languages, loadPack } from './packs.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const safe = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const word = key => { const text = say(key); if (typeof text !== 'string' || text === key) throw new Error(`src/words.js has no "${key}"`); return safe(text) }

// The files that are needed at once: app.js and what it asks for, and so on. `import()` may come later.
const needed = new Set()
;(function follow(file) {
  if (needed.has(file)) return
  needed.add(file)
  for (const [, , next] of readFileSync(path.join(root, file), 'utf8').matchAll(/^(import|export)\s[^'"]*?from\s*['"](\.[^'"]+)['"]/gm)) follow(path.posix.join(path.posix.dirname(file), next))
})('src/app.js')

const checking = process.argv.includes('--check')
const input = name => readFileSync(path.join(root, name), 'utf8').replaceAll('\r\n', '\n')
function save(name, fresh) {
  if (checking) {
    if (fresh !== input(name)) throw new Error(name + ' is out of date. Run node tools/page.mjs')
  } else writeFileSync(path.join(root, name), fresh)
}

for (const name of ['index.html', '404.html', '_new/index.html', '_new/404.html']) {
  const early = '<script data-early>\n'+input("tools/language-start.js").trimEnd()+'\n</script>\n'
  const fresh = input(name)
  .replace(/<script data-early>[\s\S]*?<\/script>\n/, "")
  .replace(/(<meta name="viewport".*?>\n)/, s => s+early)
  .replace(/<link rel="stylesheet" href="\/styles\/locale.css">\n/, "")
  .replace("</head>", '<link rel="stylesheet" href="/styles/locale.css">\n</head>')
  .replace(/( data-content="([\w.]+)") content="[^"]*"/g, (_, mark, key) => mark + ' content="' + word(key) + '"')
  .replace(/(<(\w+)\b[^>]*\sdata-say="([\w.]+)"[^>]*>)[^<]*(<\/\2>)/g, (_, open, tag, key, close) => open + word(key) + close)
  .replace(/( data-say-label="([\w.]+)")( aria-label="[^"]*")?/g, (_, mark, key) => `${mark} aria-label="${word(key)}"`)
  .replace(/data-drop-text="[^"]*"/, `data-drop-text="${word('drop')}"`)
  .replace(/(<ol class="tips">)[\s\S]*?(<\/ol>)/, (_, open, close) => `${open}\n${words.how.map(([title, text], i) => `      <li><div class="drawing">${drawings[i]}</div><div><h3>${safe(title)}</h3><p>${safe(text)}</p></div></li>\n`).join('')}    ${close}`)
  .replace(/(<div id="can">)[\s\S]*?(<\/div>)/, (_, open, close) => open + words.can.map(t => `<p>${safe(t)}</p>`).join('') + close)
  .replace(/(<p id="tested">)[^<]*(<\/p>)/, (_, open, close) => open + safe(say('test', tested)) + close)
  .replace(/^(<link rel="modulepreload" href="[^"]*">)+$/m, [...needed].map(file => `<link rel="modulepreload" href="${file}">`).join(''))

  save(name, fresh)
}
const manifest = input('app.webmanifest')
  .replace(/"(short_name|name|description)": "[^"]*"/g, (_, key) => '"' + key + '": ' + JSON.stringify(say(key === 'description' ? 'manifest' : 'nameplate')))
save('app.webmanifest', manifest)
// Use one path per language, independent of the design cookie. Both the
// local server and the release serve these files from the same directory.
for (const lang of languages) {
  if (lang === 'en') continue
  const { words } = await loadPack(lang)
  const local = {
    ...JSON.parse(manifest), lang, dir: ['ar','ur'].includes(lang) ? 'rtl' : 'ltr',
    description: words.manifest, start_url: '/?lang=' + lang
  }
  save('locales/' + lang + '.webmanifest', JSON.stringify(local) + '\n')
}
console.log('First screen, preview, manifest and 404 use the words table, ' + needed.size + ' preloads')
