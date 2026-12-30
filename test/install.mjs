import assert from 'node:assert/strict'
import { once } from 'node:events'
import { readFileSync } from 'node:fs'
import { serve } from '../tools/serve.mjs'

// A first visit during a brief outage must still cache both complete designs.
// Fail one file once, using a real browser install and the same server as the app.
export async function interruptedInstall(visit) {
  const server = serve(0)
  const [serveFile] = server.listeners('request')
  const attempts = new Map()
  server.off('request', serveFile)
  server.on('request', (req,res) => {
    if (req.url === '/probe') return res.writeHead(200, {'Content-Type':'text/html'}).end('<title>Install</title><link rel="icon" href="data:,">')
    const count = (attempts.get(req.url) || 0) + 1
    attempts.set(req.url, count)
    if (req.url === '/pictures/ridge.svg' && count === 1) return res.writeHead(503).end()
    return serveFile(req,res)
  })
  try {
    await once(server, 'listening')
    const result = await visit('http://127.0.0.1:' + server.address().port + '/probe', probe)
    console.log('Interrupted install', result)
    assert.equal(result.state, 'activated')
    assert.equal(attempts.get('/pictures/ridge.svg'), 2)
    assert.equal(attempts.get('/example.mp4'), 1)
    const worker = readFileSync(new URL('../sw.js', import.meta.url),'utf8')
    const files = JSON.parse(worker.match(/^const files=(.+);$/m)[1])
    assert.equal(result.assets, files.length + 4) // two designs and both missing-page views
    assert.equal(result.reports[0]?.path, '/pictures/ridge.svg')
    assert.match(result.reports[0].error, /HTTP 503/)
    assert.deepEqual(result.designs, [false,true])
  } finally { server.close() }
}

async function probe() {
  const reports = []
  navigator.serviceWorker.onmessage = e => reports.push(e.data)
  const reg = await navigator.serviceWorker.register('/sw.js')
  const worker = reg.installing || reg.waiting || reg.active
  if (worker) await new Promise(resolve => {
    const done = () => { if (['activated','redundant'].includes(worker.state)) resolve() }
    worker.onstatechange = done
    done()
  })
  const [key] = await caches.keys()
  const cache = key && await caches.open(key)
  const designs = []
  for (const path of ['/','/?look=new']) {
    const page = await cache?.match(path)
    designs.push(page && (await page.text()).includes('data-look="new"'))
  }
  return {state:worker?.state, reports, designs, assets:cache && (await cache.keys()).length}
}
