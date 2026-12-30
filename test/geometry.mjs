// Use after the document has the requested language, theme, state and width.
export async function inspectLayout() {
  await document.fonts.ready
  await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))
  const root=document.documentElement
  const bounds=el=>el.getBoundingClientRect()
  const issues=new Set()
  if(root.scrollWidth>innerWidth)issues.add('page overflow by '+(root.scrollWidth-innerWidth))
  const seen=el=>el.clientWidth&&getComputedStyle(el).visibility==='visible'
  const visible=selector=>[...document.querySelectorAll(selector)].filter(seen)
  const label=el=>el.id || el.textContent.slice(0,65)
  const candidates=visible('#words :is(h1,h2,p,.link,button,label),header a,header label,#caption,.steps li,.small p,h2,h3,.tips p,.row-button')
  for(const el of candidates) {
    if(el.closest('#line,.hide,.ring,.beside'))continue
    const b=bounds(el)
    if(b.left < -2 || b.right > innerWidth+2)issues.add('outside '+label(el))
    if(el.scrollWidth>el.clientWidth+3)issues.add('overflows '+label(el)+' by '+(el.scrollWidth-el.clientWidth))
    if(el.scrollHeight>el.clientHeight+3 && ['hidden','clip'].includes(getComputedStyle(el).overflowY))issues.add('clipped '+label(el))
    if(['ja','zh'].includes(root.lang)||getComputedStyle(el).hyphens==='auto')continue
    for(const child of el.childNodes){
      if(child.nodeType!==Node.TEXT_NODE)continue
      for(const match of child.data.matchAll(/[\p{Letter}\p{Mark}]{4,}/gu)){
        const r=document.createRange()
        r.setStart(child,match.index);r.setEnd(child,match.index+match[0].length)
        const rects=[...r.getClientRects()]
        if(rects.length>1&&rects.at(-1).top-rects[0].top>5)issues.add('torn word '+match[0])
      }
    }
  }
  for(const area of ['header','#words .go','#words .links','#words .rows','#words .form','#exhibit figcaption']) {
    const items=visible(area+' :is(button,a,input:not([type=radio]),select)').filter(el=>!el.closest('#line'))
    for(const [i,a] of items.entries())for(const b of items.slice(i+1)){
      const x=bounds(a),y=bounds(b)
      if(Math.min(x.right,y.right)-Math.max(x.left,y.left)>2 && Math.min(x.bottom,y.bottom)-Math.max(x.top,y.top)>2)
        issues.add('overlap '+label(a)+' / '+label(b))
    }
  }
  return {issues:[...issues],dir:root.dir,lang:root.lang,screen:document.body.dataset.state}
}
