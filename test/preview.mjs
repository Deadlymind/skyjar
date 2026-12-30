// Compare parsed attributes and visible text, including translations with
// quotation marks, apostrophes, non-breaking spaces or ampersands.
export function checkPage({source,lang,modern,words,missing,languages}) {
  const doc=new DOMParser().parseFromString(source,'text/html')
  const issues=[]
  const check=(a,b)=>{if(a!==b)issues.push([a,b])}
  check(doc.documentElement.lang,lang)
  check(doc.documentElement.dir,['ar','ur'].includes(lang)?'rtl':'ltr')
  check(doc.documentElement.dataset.look==='new',modern)
  for(const [attr,prop] of [['data-say','textContent'],['data-say-label','aria-label'],['data-content','content']]){
    for(const el of doc.querySelectorAll('['+attr+']'))check(prop==='textContent'?el.textContent:el.getAttribute(prop),words[el.getAttribute(attr)])
  }
  const url=code=>{
    const u=new URL('https://skyjar.deadlymind.com/')
    if(modern)u.searchParams.set('look','new')
    if(code!=='en')u.searchParams.set('lang',code)
    return u
  }
  check(doc.title,missing?words.missingTitle:words.title)
  if(missing){
    check(doc.querySelector('a')?.getAttribute('href'),'/'+url(lang).search)
    check(doc.querySelector('h1')?.textContent,words.missingHead)
  }else{
    check(doc.querySelector('h1')?.textContent,modern?words.fieldHead:words.head)
    check(doc.querySelector('meta[name=description]')?.content,words.description)
    check(doc.querySelector('link[rel=canonical]')?.href,url(lang).href)
    check(doc.querySelector('link[rel=manifest]')?.getAttribute('href'),lang==='en'?'/app.webmanifest':'/locales/'+lang+'.webmanifest')
    check(doc.querySelector('meta[property="og:url"]')?.content,url(lang).href)
    check(doc.querySelector('meta[property="og:image"]')?.content,url(lang).origin+(lang==='en'?'/share.jpg':'/social/'+lang+'.jpg'))
    check(doc.querySelectorAll('link[hreflang]').length,21)
    for(const code of [...languages,'x-default']){
      check(doc.querySelector('link[hreflang="'+code+'"]')?.href,url(code==='x-default'?'en':code).href)
    }
    check(doc.querySelector('noscript p')?.textContent,words.noScript)
    check(doc.querySelector('.tips h3')?.textContent,words.how[0][0])
    check(doc.querySelector('#can p')?.textContent,words.can[0])
    if(lang!=='en' && !doc.querySelector('.still img,img.still')?.getAttribute('src').endsWith('-plain.webp'))issues.push('English still')
  }
  return issues
}
