// Run against the packed Caddy site on the GitHub runner.
import {chromium} from 'playwright'
import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {languages,loadPack} from '../tools/packs.mjs'
import {checkPage} from './preview.mjs'
import {checkManifest} from './manifest.mjs'
import {inspectLayout} from './geometry.mjs'

const home='https://skyjar.deadlymind.com/'
const sizes=[[320,568],[390,844],[1440,900]]
const browser=await chromium.launch({args:['--host-resolver-rules=MAP *.deadlymind.com 127.0.0.1:443','--ignore-certificate-errors']})
const options={ignoreHTTPSErrors:true,reducedMotion:'reduce',colorScheme:'light'}
const complete=new Set(['de','ja','hi','ar','ru'])
const layoutFailures=[]

async function priority() {
  const ctx=await browser.newContext({...options,locale:'de-DE',serviceWorkers:'block'})
  try{
    const page=await ctx.newPage(), requests=new Set()
    page.on('request',r=>{if(r.url().includes('/locales/'))requests.add(new URL(r.url()).pathname)})
    const visit=async(path,lang)=>{
      requests.clear()
      await page.goto(home+path)
      await page.waitForFunction(()=>window.ready)
      assert.equal(await page.locator('[data-language]').inputValue(),lang)
      assert.equal(await page.title(),(await loadPack(lang)).words.title)
      assert.deepEqual([...requests].filter(file=>file.endsWith('.json')),lang==='en'?[]:['/locales/'+lang+'.json'])
      for(const file of requests)assert(['/locales/'+lang+'.json','/locales/'+lang+'.webmanifest'].includes(file),file)
    }
    await visit('','de')
    await page.evaluate(()=>localStorage.setItem('loadout.language','ja'))
    await visit('?lang=invalid','ja')
    await visit('?lang=ar','ar')
    await visit('?lang=en','en')
    await page.route('**/locales/ja.json',async route=>{
      await new Promise(done=>setTimeout(done,1300))
      await route.abort().catch(()=>{})
    })
    await page.goto(home,{waitUntil:'commit'})
    await page.waitForSelector('html[data-arriving] body',{state:'attached',timeout:800})
    assert(await page.locator('body').isHidden())
    await page.waitForFunction(()=>document.documentElement.lang==='en'&& !document.documentElement.hasAttribute('data-arriving'))
    assert(await page.locator('body').isVisible())
  }finally{await ctx.close()}
}

async function journey(lang,modern){
  const ctx=await browser.newContext(options)
  const page=await ctx.newPage(), errors=[]
  const {words}=await loadPack(lang)
  const design=modern?'new':'classic'
  const query='?look='+(modern?'new-kept':'classic')+'&lang='+lang
  const path='checks/'+design+'/'+lang+'-'
  const rtl=['ar','ur'].includes(lang)
  const press=key=>page.getByRole('button',{name:words[key],exact:true}).click()
  const state=name=>page.waitForFunction(name=>window.skyjar?.now.name===name,name)
  const ready=code=>page.waitForFunction(code=>window.ready&&document.documentElement.lang===code&&
    document.querySelector('[data-language]')?.value===code&&!!navigator.serviceWorker.controller&&
    !document.documentElement.hasAttribute('data-arriving'),code)
  const change=async code=>{
    await page.locator('[data-language]').selectOption(code)
    await page.waitForURL(url=>url.searchParams.get('lang')===code)
    await ready(code)
    assert.equal(await page.evaluate(()=>localStorage.getItem('loadout.language')),code)
  }
  const capture=async stage=>{
    for(const [width,height] of sizes){
      await page.setViewportSize({width,height})
      await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}))
      const {issues,dir,lang:actual}=await page.evaluate(inspectLayout)
      if(actual!==lang)issues.push('wrong language '+actual)
      if(dir!==(rtl?'rtl':'ltr'))issues.push('wrong direction '+dir)
      const file=path+width+'-'+stage+'.jpg'
      const opts={path:file,quality:80,animations:'disabled'}
      if(stage==='start'||stage==='missing')await page.screenshot({...opts,fullPage:true})
      else await page.locator('section.window').screenshot(opts)
      if(issues.length)layoutFailures.push(file+' '+issues.join(', '))
    }
  }
  page.setDefaultTimeout(22000)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(home))errors.push(r.url())})
  try{
    for(const missing of [false,true]){
      const response=await ctx.request.get(home+(missing?'missing':'')+query)
      assert.equal(response.status(),missing?404:200)
      const source=await response.text()
      assert.deepEqual(await page.evaluate(checkPage,{source,lang,modern,words,missing,languages}),[])
    }
    await page.goto(home+query)
    await ready(lang)
    // Follow the page's real link with the design cookie. This direct HTTP
    // check must not be satisfied by a service worker's cached translation.
    const href=await page.locator('link[rel=manifest]').evaluate(el=>el.href)
    assert.equal(new URL(href).origin,new URL(home).origin)
    const manifest=await ctx.request.get(href)
    assert.equal(manifest.status(),200)
    checkManifest(await manifest.json(),href,lang,words)
    assert.equal(await page.title(),words.title)
    assert.equal(await page.locator('html').getAttribute('data-look')||'classic',design)
    assert.equal(await page.locator('[data-language] option').count(),20)
    assert.equal(await page.locator('h1').textContent(),modern?words.fieldHead:words.head)
    await capture('start')
    await page.setInputFiles('#file','test/show.webm')
    await page.waitForFunction(()=>['tap','check','nothing','trouble'].includes(skyjar.now.name),null,{timeout:60000})
    if(await page.evaluate(()=>skyjar.now.name==='tap'))await press('tapGo')
    await state('check')
    await page.waitForFunction(()=>!!document.querySelector('#which')?.textContent)
    await capture('review')
    await press('checkRing')
    await state('burst')
    await capture('ring')
    if(complete.has(lang)){
      const pos=await page.locator('.scrub input').inputValue()
      await change('en')
      await change(lang)
      assert.equal(await page.locator('.scrub input').inputValue(),pos)
    }
    await page.locator('.side .second').click()
    await state('check')
    await press('checkWrong')
    await page.locator('#words .made button').click()
    await state('check')
    await page.locator('#words .side .main').click()
    await page.waitForFunction(()=>skyjar.now.name==='done'||(skyjar.now.name==='ear'&&skyjar.now.ear.ready))
    if(await page.evaluate(()=>skyjar.now.name==='ear')){
      await capture('sound')
      const delay=await page.evaluate(()=>skyjar.now.ear.delay)
      if(complete.has(lang)){
        await change('en')
        await change(lang)
        assert.equal(await page.evaluate(()=>skyjar.now.ear.delay),delay)
      }
      await page.locator('#fits').click()
    }
    await state('done')
    assert(await page.textContent('#shelf-status'))
    await capture('result')
    if(await page.getByRole('button',{name:words.exact,exact:true}).count()){
      await press('exact')
      await page.waitForSelector('#ground')
      await capture('ground')
      await press('exactDone')
      await state('done')
    }
    await press('fix')
    await capture('kind')
    await press('name')
    await state('name')
    const own='Jade 金 · '+lang
    await page.fill('#jar-name',own)
    await page.fill('#jar-date','2024-01-02')
    if(complete.has(lang)){
      await change('en')
      await change(lang)
      assert.equal(await page.locator('#jar-name').inputValue(),own)
      assert.equal(await page.locator('#jar-date').inputValue(),'2024-01-02')
      await page.locator('[data-switch]').focus()
      assert.equal(await page.locator('[data-switch]').getAttribute('target'),'_blank')
    }
    await capture('name')
    await press('nameKeep')
    await state('done')
    await press('send')
    await state('send')
    await capture('send')
    if(complete.has(lang)){
      const download=async click=>{
        const [file]=await Promise.all([page.waitForEvent('download'),click()])
        return readFile(await file.path())
      }
      const image=await download(()=>press('sendCard'))
      assert(image.length>15000)
      const size=await page.evaluate(async data=>{
        const img=new Image()
        img.src='data:image/jpeg;base64,'+data
        await img.decode()
        return [img.naturalWidth,img.naturalHeight]
      },image.toString('base64'))
      assert.deepEqual(size,[1080,1350])
      const copy=await download(()=>page.locator('#export').click())
      assert(JSON.parse(copy).jars.some(j=>j.own===own))
      const gift=await page.evaluate(async()=>await(await import('/src/share.js')).linkOf(skyjar.now.evening.shown[skyjar.now.chosen]))
      assert.equal(new URL(gift).search,modern?'?look=new':'')
      await page.goto(gift)
      await state('guest')
      await ready(lang)
      assert((await page.innerText('#words')).includes(own))
      await capture('gift')
      await page.waitForFunction(code=>caches.match('/locales/'+code+'.json').then(Boolean),lang)
      await ctx.setOffline(true)
      await page.reload()
      await state('guest')
      await ready(lang)
      await change('en')
      await change(lang)
      assert.equal(new URL(page.url()).hash,new URL(gift).hash)
      const offline=await page.evaluate(async()=>{
        const href=document.querySelector('link[rel=manifest]').href
        return {href,data:await (await fetch(href)).json()}
      })
      assert.equal(offline.href,href)
      checkManifest(offline.data,offline.href,lang,words)
      await ctx.setOffline(false)
    }
    const missing=await page.goto(home+'missing'+query)
    assert.equal(missing.status(),404)
    await page.waitForFunction(title=>document.title===title,words.missingTitle)
    await capture('missing')
    assert.deepEqual(errors,[])
    console.log(lang,design,'film, review, result, dialogs, missing page',complete.has(lang)?'and saved files, gift, offline':'')
  }catch(error){
    console.log(lang,design,errors,await page.evaluate(()=>[location.href,document.body.innerText.slice(0,550)]).catch(()=>null))
    throw error
  }finally{await ctx.close()}
}

try{
  const failed=[]
  try{await priority()}catch(error){failed.push(error)}
  for(const lang of languages)for(const modern of [false,true]){
    try{await journey(lang,modern)}
    catch(error){failed.push(new Error(lang+' '+(modern?'new':'classic')+' '+error.stack))}
  }
  for(const issue of layoutFailures)console.error(issue)
  if(layoutFailures.length)failed.push(new Error(layoutFailures.length+' screenshots failed layout checks'))
  if(failed.length)throw new AggregateError(failed,'Localized SkyJar checks failed')
}finally{await browser.close()}
