// On the runner, package exactly the shipped files, then write every crawler
// page with the same DOM and the same words used by the interactive app.
import {chromium} from 'playwright'
import {loadPack,languages} from './packs.mjs'
import {translatePage} from '../src/page.mjs'
import {tested} from '../src/words.js'
import {cp,mkdir,readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'

const site='site'
await mkdir(site,{recursive:true})
for (const file of [
  'src','styles','fonts','pictures','vendor','locales','social','example.mp4','example.json',
  'sw.js','app.webmanifest','share.jpg','icon.svg','icon-180.png','icon-192.png','icon-512.png'
]) await cp(file,join(site,file),{recursive:true})
const browser=await chromium.launch()
try {
  const page=await browser.newPage()
  await page.route('**/*', route=>route.abort())
  const manifest=JSON.parse(await readFile('app.webmanifest'))
  for(const lang of languages){
    const {words}=await loadPack(lang)
    for(const base of ['','_new']){
      const folder=join(site,base,lang==='en'?'':'_localized/'+lang)
      await mkdir(folder,{recursive:true})
      for(const file of ['index.html','404.html']){
        const html=await readFile(join(base,file),'utf8')
        await writeFile(join(folder,file),await page.evaluate(translatePage,{html,lang,words,languages,tested}))
      }
      if(!base && lang!=='en'){
        await writeFile(join(folder,'app.webmanifest'),JSON.stringify({
          ...manifest,lang,dir:['ar','ur'].includes(lang)?'rtl':'ltr',
          description:words.manifest,start_url:'./?lang='+lang
        }))
      }
    }
  }
  console.log('80 localized pages, 20 manifests and 20 social images')
} finally { await browser.close() }
