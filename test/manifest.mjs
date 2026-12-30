import assert from 'node:assert/strict'

export function checkManifest(data,href,lang,words){
  const origin=new URL(href).origin
  const root=origin+'/'
  assert.equal(new URL(href).pathname,lang==='en'?'/app.webmanifest':'/locales/'+lang+'.webmanifest')
  assert.equal(data.description,words.manifest)
  assert.equal(data.lang,lang)
  assert.equal(data.dir,['ar','ur'].includes(lang)?'rtl':'ltr')
  assert.equal(data.name,words.nameplate)
  assert.equal(data.short_name,words.nameplate)
  assert.equal(new URL(data.scope,href).href,root)
  assert.equal(new URL(data.id,href).href,root)
  assert.equal(new URL(data.start_url,href).href,root+(lang==='en'?'':'?lang='+lang))
  assert.deepEqual(data.icons.map(icon=>[new URL(icon.src,href).href,icon.sizes,icon.purpose]),[
    [root+'icon.svg','any',undefined],
    [root+'icon-192.png','192x192',undefined],
    [root+'icon-512.png','512x512',undefined],
    [root+'icon-512.png','512x512','maskable']
  ])
}
