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

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), page = path.join(root, 'index.html'), old = readFileSync(page, 'utf8').replaceAll('\r\n', '\n')
const safe = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const word = key => { const text = say(key); if (typeof text !== 'string' || text === key) throw new Error(`src/words.js has no "${key}"`); return safe(text) }

// The files that are needed at once: app.js and what it asks for, and so on. `import()` may come later.
const needed = new Set()
;(function follow(file) {
  if (needed.has(file)) return
  needed.add(file)
  for (const [, , next] of readFileSync(path.join(root, file), 'utf8').matchAll(/^(import|export)\s[^'"]*?from\s*['"](\.[^'"]+)['"]/gm)) follow(path.posix.join(path.posix.dirname(file), next))
})('src/app.js')

const fresh = old
  .replace(/(<(\w+)\b[^>]*\sdata-say="([\w.]+)"[^>]*>)[^<]*(<\/\2>)/g, (_, open, tag, key, close) => open + word(key) + close)
  .replace(/( data-say-label="([\w.]+)")( aria-label="[^"]*")?/g, (_, mark, key) => `${mark} aria-label="${word(key)}"`)
  .replace(/data-drop-text="[^"]*"/, `data-drop-text="${word('drop')}"`)
  .replace(/(<ol class="tips">)[\s\S]*?(<\/ol>)/, (_, open, close) => `${open}\n${words.how.map(([title, text], i) => `      <li><div class="drawing">${drawings[i]}</div><div><h3>${safe(title)}</h3><p>${safe(text)}</p></div></li>\n`).join('')}    ${close}`)
  .replace(/(<div id="can">)[\s\S]*?(<\/div>)/, (_, open, close) => open + words.can.map(t => `<p>${safe(t)}</p>`).join('') + close)
  .replace(/(<p id="tested">)[^<]*(<\/p>)/, (_, open, close) => open + safe(say('test', tested)) + close)
  .replace(/^(<link rel="modulepreload" href="[^"]*">)+$/m, [...needed].map(file => `<link rel="modulepreload" href="${file}">`).join(''))

if (process.argv.includes('--check')) {
  if (fresh !== old) { console.log('index.html does not say what src/words.js says: run node tools/page.mjs'); process.exit(1) }
  console.log(`index.html says what src/words.js says, ${needed.size} files are needed at once`)
} else { writeFileSync(page, fresh); console.log(`${needed.size} files at once, ${Math.round(fresh.length / 1024)} KB`) }
