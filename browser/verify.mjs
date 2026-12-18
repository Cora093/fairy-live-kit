// Optional developer check. Run with Playwright installed or point PLAYWRIGHT_PATH to its package.
import {createRequire} from 'node:module';
import {once} from 'node:events';
import {mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {create} from './server.mjs';

const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const shots=fileURLToPath(new URL('./evidence/',import.meta.url));
await mkdir(shots,{recursive:true});
const b=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',headless:true});
const server=create().listen(0,'127.0.0.1');
await once(server,'listening');
const origin='http://127.0.0.1:'+server.address().port;
const errors=[];
async function open(url,width=1920,height=1080){
  const p=await b.newPage({viewport:{width,height}});
  p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(6000);
  await p.goto(url);
  return p;
}
async function capture(p,name){
  await p.waitForFunction(()=> !document.querySelector('.message.appearing') || getComputedStyle(document.querySelector('.message')).opacity==='1');
  await p.mouse.move(0,0);
  await p.screenshot({path:shots+name+'.png',omitBackground:true});
}
async function centerClear(p){
  const img=await p.screenshot({omitBackground:true});
  const stats=await p.evaluate(async base64=>{
    const img=await createImageBitmap(new Blob([Uint8Array.from(atob(base64),c=>c.charCodeAt(0))],{type:'image/png'}));
    const canvas=document.createElement('canvas');
    canvas.width=img.width;canvas.height=img.height;
    const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0);
    const {width:w,height:h,data}=ctx.getImageData(0,0,img.width,img.height);
    let center=0,solid=0;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const a=data[(y*w+x)*4+3];if(a>128)solid++;
      if(a&&x>=w/4&&x<3*w/4&&y>=h/4&&y<3*h/4)center++;
    }
    return {w,h,center,solid};
  },img.toString('base64'));
  console.log(stats);
  assert.equal(stats.center,0);assert(stats.solid>0 && stats.solid/(stats.w*stats.h)<0.115);
}
try{
  const file=f=>new URL(f,import.meta.url).href;
  const p=await open(file('demo.html'),1440,940);
  for(let i=0;i<6;i++){
    await p.locator('#scenes button').nth(i).click();
    assert.equal(await p.locator('.live').getAttribute('data-phase'),['ready','ready','running','running','pause','done'][i]);
    assert.equal(await p.locator('.sim').textContent(),'模拟事件');
    assert.equal(await p.locator('.meter .on').count(),[0,0,1,2,2,3][i]);
  }
  await p.locator('#scenes button').nth(3).click();
  await capture(p,'preview');
  await p.click('#expand');await p.setViewportSize({width:1920,height:1080});
  await p.waitForFunction(()=>document.fullscreenElement);
  await capture(p,'scene');
  await p.evaluate(()=>document.exitFullscreen());
  await p.setViewportSize({width:1280,height:850});
  await p.click('#compact');assert(await p.locator('.message').isHidden());
  await p.click('#check');assert(await p.locator('#city').isHidden());
  await capture(p,'compact');
  await p.click('#compact');await p.click('#check');
  await p.locator('#scenes button').nth(5).click();await capture(p,'done');
  await p.close();
  const sim=await open(file('simulation.html'));
  await capture(sim,'alpha');await centerClear(sim);
  await sim.setViewportSize({width:1280,height:720});await sim.waitForTimeout(200);await centerClear(sim);
  await sim.waitForFunction(()=>document.querySelector('.count').textContent==='2 / 3',null,{timeout:10000});
  await sim.close();
  const direct=await open(file('overlay.html'));
  assert.equal(await direct.locator('.topic').textContent(),'等待本地控制台');
  await direct.close();
  const source=await open(origin+'/overlay.html');
  const ctl=await open(origin+'/control.html',1390,820);
  await ctl.waitForFunction(()=>document.querySelector('#feedback').textContent.includes('已连接'));
  await ctl.selectOption('select','running');
  await ctl.fill('[name="title"]','场景检查');
  await ctl.fill('[name="queue"]','0');
  await ctl.fill('[name="done"]','2');
  await ctl.fill('[name="hint"]','这是一条手动输入的预览消息。');
  await ctl.click('form button');
  await source.waitForSelector('.message:not([hidden])');
  assert.equal(await source.locator('.topic').textContent(),'场景检查');
  assert(await source.locator('.sim').isHidden());
  await capture(ctl,'control');
  await centerClear(source);
  await source.reload();await source.waitForSelector('.message:not([hidden])');
  assert.equal(await source.locator('.count').textContent(),'2 / 3');
  await ctl.check('[name="hidden"]');await ctl.click('form button');
  await source.locator('.live').waitFor({state:'hidden'});
  const post=(body,originHeader)=>fetch(origin+'/state',{method:'POST',headers:{origin:originHeader,'content-type':'application/json'},body});
  assert.equal((await post('{}',origin)).status,400);
  assert.equal((await post('{}','https://example.org')).status,403);
  assert.equal((await fetch(origin+'/server.mjs')).status,404);
  assert.equal((await fetch(origin+'/config.local.json')).status,404);
  server.closeAllConnections();
  await ctl.waitForFunction(()=>document.querySelector('#feedback').textContent.includes('断开'));
  assert(await source.locator('.live').isHidden());
  await ctl.waitForFunction(()=>document.querySelector('#feedback').textContent.includes('已隐藏'));
  await ctl.uncheck('[name="hidden"]');await ctl.click('form button');
  await source.locator('.live').waitFor({state:'visible'});
  assert.deepEqual(errors,[]);
  console.log('PASS: scenarios, fullscreen, compact, transparency, SSE updates, reload, hide, reconnect and request validation');
}finally{
  await b.close();server.closeAllConnections();server.close();
}
