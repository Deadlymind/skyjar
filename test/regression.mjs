export function turnJar() {
  if (!skyjar.sill) return
  document.querySelector('#sill').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }))
  if (!skyjar.sill.jars[0].push && !skyjar.sill.jars[0].turn) throw new Error('The arrow key did not turn the jar')
}

// Runs unchanged in the short local probe and in hosted browser tests.
export async function shelfJourney() {
  const { linkOf, card } = await import('/src/share.js')
  const { shelf } = await import('/src/shelf.js')
  const item = { id: 'first', own: 'First', kind: 'ring', names: ['red'], colors: ['#ff0011'], seed: 18 }
  const result = {}, $ = q => document.querySelector(q)
  const pause = ms => new Promise(resolve => setTimeout(resolve, ms))
  shelf.put([item])
  shelf.changed()
  $('.look').focus()
  $('.look').click()
  dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
  for (let tries = 0; tries < 30 && skyjar.now.name === 'kept'; tries++) await pause(40)
  result.focus = document.activeElement === $('.look')
  $('.pane .link').click()
  await pause(100)
  result.undo = !!$('.undo button')
  location.hash = new URL(await linkOf(item)).hash
  for (let tries = 0; tries < 50 && skyjar.now.name !== 'guest'; tries++) await pause(40)
  result.guest = skyjar.now.name === 'guest'
  const original = Storage.prototype.setItem
  Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError') }
  try {
    $('#words .links button').click()
    await pause(100)
    result.honest = !skyjar.now.kept && !!$('#words [data-rescue]') && !$('.pane')
  } finally { Storage.prototype.setItem = original }
  if (document.body.hasAttribute('data-flat')) {
    const get = HTMLCanvasElement.prototype.getContext
    let tries = 0
    HTMLCanvasElement.prototype.getContext = function (name, ...args) { if (name.startsWith('webgl')) tries++; return get.call(this, name, ...args) }
    try { await card(item, { name: 'First', far: '', tag: [] }) }
    finally { HTMLCanvasElement.prototype.getContext = get }
    result.flat = tries === 0
  }
  return result
}

export function zoomContrast() {
  const style = getComputedStyle(document.querySelector('.choice input:checked + span'))
  const luminance = color => color.match(/\d+/g).slice(0, 3).reduce((sum, byte, i) => {
    const x = byte / 255
    return sum + [0.2126, 0.7152, 0.0722][i] * (x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4)
  }, 0)
  const a = luminance(style.color), b = luminance(style.backgroundColor)
  return (Math.max(a, b) + .05) / (Math.min(a, b) + .05)
}

export async function brokenTips() {
  await document.fonts.ready
  const broken = []
  for (const el of document.querySelectorAll('.tips :is(h3,p)')) {
    const text = el.firstChild
    for (const m of text.data.matchAll(/[A-Za-z]+[.,!?]?/g)) {
      const range = document.createRange()
      range.setStart(text, m.index)
      range.setEnd(text, m.index + m[0].length)
      if (range.getClientRects().length > 1) broken.push(m[0])
    }
  }
  return broken
}
