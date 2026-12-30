import assert from 'node:assert/strict'
import {languages,loadPack,English} from '../tools/packs.mjs'
import {say,useLanguage} from '../src/words.js'
import {readFileSync} from 'node:fs'
import {checkManifest} from './manifest.mjs'

// Names, the site address, native language names and these cognates really coincide.
const identical={
  fr:['colours.orange','colours.turquoise','colours.violet'],
  de:['tapGo'],it:['privacyHead'],nl:['privacyHead','tapGo','kinds.ring','kinds.palm','colours.violet'],pl:['tapGo']
}
function scan(source,target,lang,key=''){
  if(typeof source==='string'){
    if(source===target && /[A-Za-z]{3}/.test(source.replaceAll(/\{\w+\}/g,''))){
      assert(['nameplate','cardFoot','english','more','code',...identical[lang]||[]].includes(key),lang+' '+key)
    }
  }else for(const k of Object.keys(source))scan(source[k],target[k],lang,key?key+'.'+k:k)
}

for(const lang of languages){
  const pack=await loadPack(lang)
  const path=lang==='en'?'/app.webmanifest':'/locales/'+lang+'.webmanifest'
  checkManifest(JSON.parse(readFileSync('.'+path)),'https://skyjar.deadlymind.com'+path,lang,pack.words)
  if(lang!=='en')scan(English,pack.words,lang)
  useLanguage(pack)
  for (const [key,entry] of Object.entries(pack.words)) {
    if (typeof entry.one!=='string')continue
    for (const n of [0,1,2,3,5,11,21,22,31,101]) {
      const variant=new Intl.PluralRules(lang).select(n)
      const pattern=n===1?entry.one:pack.forms?.[key+'.other']?.[variant]??entry.other
      const actual=say(key,{n})
      assert.equal(actual,pattern.replace('{n}',n.toLocaleString(lang)),lang+' '+key+' '+n)
      if(n!==1 && entry.other.includes('{n}'))assert(actual.includes(n.toLocaleString(lang)),actual)
    }
  }
  if(lang==='fr')assert.equal(say('readingFound',{n:0}),'0 bouquet trouvé')
  if(lang==='ru')assert.equal(say('readingFound',{n:21}),'Найден 21 залп')
  if(lang==='uk')assert.equal(say('readingFound',{n:31}),'Знайдено 31 залп')
  // The saved count is for this evening, and the sound toggle describes
  // the current state. These are not a total or a command to change state.
  if(lang==='fr')assert.match(say('keptAll',{n:4}),/^Tous ces bocaux .*\(4\)/)
  if(lang==='pt')assert.match(say('keptAll',{n:4}),/^Todos os 4 potes /)
  if(lang==='tr')assert.match(say('shelfText'),/en fazla 400 .*son 400 /)
  if(lang==='vi'){
    assert.equal(say('soundOn'),'Đang bật tiếng')
    assert.equal(say('soundOff'),'Đang tắt tiếng')
  }
  const data=readFileSync(lang==='en'?'share.jpg':'social/'+lang+'.jpg')
  const offset=data.indexOf(Buffer.from([255,192]))
  assert(offset>0 && data.readUInt16BE(offset+7)===1200 && data.readUInt16BE(offset+5)===630,lang+' share picture')
}
console.log('20 tables, placeholders, counted forms, identical strings and 1200 × 630 share pictures passed')
