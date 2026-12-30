import assert from 'node:assert/strict';
import {chromium,firefox,webkit} from 'playwright';

const home='https://skyjar.deadlymind.com/';
const other='https://another-app.deadlymind.com/';
for(const engine of [chromium,firefox,webkit]){
  // The short-lived Caddy container issues a local certificate on the runner.
  const browser=await engine.launch(engine===chromium?{args:['--host-resolver-rules=MAP *.deadlymind.com 127.0.0.1:443','--ignore-certificate-errors']}:{});
  try {
    for(const [width,height] of [[390,844],[1440,900]]) {
      const ctx=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width,height},hasTouch:width===390});
      try {
        const page=await ctx.newPage();
        const errors=[];
        page.on('pageerror',e=>errors.push(e.message));
        ctx.on('requestfailed',r=>console.log(engine.name(),width,r.url(),r.failure()?.errorText));
        ctx.on('response',r=>{if(r.status()>=400)console.log(engine.name(),width,r.url(),r.status(),r.statusText());});
        page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,250));});
        await page.addInitScript(()=>{
          navigator.serviceWorker.addEventListener('message',({data})=>{
            if(data?.type==='offline-install')console.error(JSON.stringify(data));
          });
          const original=navigator.serviceWorker.register.bind(navigator.serviceWorker);
          navigator.serviceWorker.register=(...args)=>original(...args).then(reg=>{
            const worker=reg.installing;
            if(worker)worker.addEventListener('statechange',()=>{
              if(worker.state==='redundant'&&!reg.active)window.installFailure='Worker installation failed for '+worker.scriptURL;
            });
            return reg;
          }).catch(error=>{
            if(!navigator.serviceWorker.controller)window.installFailure=String(error);
            console.error(String(error));
            throw error;
          });
        });
        page.on('request',r=>{if(r.url().startsWith('https:')&&![home,other].some(s=>r.url().startsWith(s)))errors.push(r.url());});
        await page.emulateMedia({reducedMotion:'reduce'});
        page.setDefaultTimeout(18000);
        async function ready(mode){
          await page.waitForFunction(mode=>{
            if(window.installFailure)throw Error(window.installFailure);
            return (document.documentElement.dataset.look||'classic')===mode && window.ready && !!window.skyjar && !!navigator.serviceWorker.controller;
          },mode);
          assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
          if(mode==='new')await page.waitForFunction(()=>document.querySelector('#caption')?.textContent.length>0);
        }
        await page.goto(home);
        await ready('classic');
        const gift = await page.evaluate(async()=>{
          const s=skyjar.now;
          return (await import('/src/share.js')).linkOf(s.evening.shown[s.chosen]);
        });
        await page.goto(gift);
        await page.waitForFunction(()=>window.skyjar?.now.name==='guest');
        await page.getByRole('button',{name:'Put it on my shelf'}).click();
        await page.waitForSelector('.pane');
        const original=await page.evaluate(()=>localStorage.getItem('skyjar.shelf'));
        const hash=new URL(page.url()).hash;
        const check=()=>assert.equal(new URL(page.url()).hash,hash);
        const switchTo=async mode=>{
          await page.locator('[data-switch]').click();
          await ready(mode);
          check();
        };
        await switchTo('new');
        const chosen=(await ctx.cookies(other)).find(c=>c.name==='loadout-look');
        assert.equal(chosen.value,'new');
        assert(chosen.expires>Date.now()/1000+360*86400);
        const shared=await page.request.get(other);
        assert.equal(shared.status(),200);
        assert.match(await shared.text(),/data-look="new"/);
        const theme=()=>page.locator('html').getAttribute('data-theme');
        const before=await theme();
        await page.locator('[data-theme-toggle]').click();
        assert.notEqual(await theme(),before);
        await page.waitForFunction(()=>window.skyjar?.now.name==='guest');
        assert.equal(await page.evaluate(()=>localStorage.getItem('skyjar.shelf')),original);
        const share=await page.evaluate(async()=>(await import('/src/share.js')).linkOf(skyjar.now.jar));
        assert(share.startsWith(home+'?look=new#j='));
        await page.locator('.pane .link').click();
        await page.waitForSelector('.undo button');
        const caches=await page.evaluate(async()=>{
          const pages=await Promise.all(['/','/?look=new'].map(async path=>(await window.caches.match(path)).text()));
          return pages.map(page=>page.includes('data-look="new"'));
        });
        assert.deepEqual(caches,[false,true]);
        await ctx.setOffline(true);
        await page.reload();await ready('new');check();
        await switchTo('classic');
        await page.locator('.undo button').click();
        assert.equal(await page.evaluate(()=>localStorage.getItem('skyjar.shelf')),original);
        await switchTo('new');
        await ctx.setOffline(false);
        await switchTo('classic');
        assert(!(await ctx.cookies(other)).some(c=>c.name==='loadout-look'));
        await page.goto(home+'?look=new'+hash);await ready('new');check();
        assert(!(await ctx.cookies(other)).some(c=>c.name==='loadout-look'));
        const missing=await page.goto(home+'missing?look=new');
        assert.equal(missing.status(),404);
        assert.equal(await page.locator('html').getAttribute('data-look'),'new');
        assert.deepEqual(errors,[]);
        console.log(engine.name(),width,'classic, gift, theme, shelf recovery, cookie, offline, switch, 404 passed');
      } catch (error) {
        console.log(engine.name(),width,await ctx.pages()[0]?.evaluate(async()=>({
          url:location.href,body:document.body.innerText.slice(0,260),cookie:document.cookie,
          ready:window.ready,app:!!window.skyjar,controlled:!!navigator.serviceWorker.controller,workerError:window.installFailure,
          sw:(await navigator.serviceWorker.getRegistrations()).map(r=>r.active?.state||r.installing?.state),keys:await caches.keys()
        })).catch(()=>null));
        throw error;
      } finally {await ctx.close();}
    }
  } finally {await browser.close();}
}
