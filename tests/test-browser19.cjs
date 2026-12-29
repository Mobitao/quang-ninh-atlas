const {spawn}=require('node:child_process'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'atlas19-chrome-'));
const chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--disable-gpu','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--remote-debugging-port=0','--user-data-dir='+profile,'--no-first-run','--disable-background-networking','about:blank'],{windowsHide:true,stdio:'ignore'});
const pause=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
let ws,port;
try{
 for(let i=0;i<60;i++){try{port=Number(fs.readFileSync(path.join(profile,'DevToolsActivePort'),'utf8').split(/\r?\n/)[0]);if(port)break}catch{}await pause(250)}
 assert(port,'Chrome debugger did not start');
 const tabs=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();
 ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j});
 let id=0;const pending=new Map(),errors=[];
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const p=pending.get(m.id);pending.delete(m.id);m.error?p.reject(m.error):p.resolve(m.result)}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text)};
 const send=(method,params={})=>new Promise((resolve,reject)=>{pending.set(++id,{resolve,reject});ws.send(JSON.stringify({id,method,params}))});
 const ev=async expression=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value};
 await send('Runtime.enable');await send('Page.enable');
 await send('Emulation.setDeviceMetricsOverride',{width:1366,height:768,deviceScaleFactor:1,mobile:false});
 await send('Page.navigate',{url:pathToFileURL(path.join(process.cwd(),'index.html')).href});
 for(let i=0;i<100;i++){try{if(await ev("typeof inspectMode19==='function'&&document.body.dataset.inspect==='yes'&&ready"))break}catch{}await pause(300)}
 console.log('initial',await ev("({ready,mode:document.body.dataset.inspect,details:$('details').textContent,bodyWidth:document.body.scrollWidth,view:innerWidth,status:$('status').textContent})"));
 console.log('errors',errors);
 const shot=async name=>fs.writeFileSync(path.join('QA',name+'.png'),Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64'));
 await shot('v19-map-1366');
 assert.equal(await ev("inspectMode19()"),true);assert.equal(await ev("$('details').textContent"),'');assert.equal(await ev("ready"),true);
 const test=await ev(`(()=>{const results=[];for(const [kind,feature] of [['companies',raw.companies.features[0]],['pois',raw.pois.features[0]],['roads',raw.roads.features[0]],['wards',raw.wards.features[0]]]){const cam=JSON.stringify([map.getCenter(),map.getZoom()]);inspectSelect19(kind,feature);results.push({kind,geometry:inspectSelected19.feature.geometry.type,detail:$('details').textContent.slice(0,140),cameraUnchanged:cam===JSON.stringify([map.getCenter(),map.getZoom()])});}return results})()`);
 console.log('geometry selection',JSON.stringify(test));assert(test.every(x=>x.cameraUnchanged));
 await shot('v19-selected-1366');
 assert.equal(await ev("(()=>{checkboxes.find(x=>x.dataset.layer==='wards').checked=false;syncVisibility();return $('details').textContent})()"),'');
 await ev("checkboxes.find(x=>x.dataset.layer==='wards').checked=true;syncVisibility()");
 // Real click at a visible ward using projected coordinate, after moving explicitly to that feature.
 await ev("fit([{features:[raw.wards.features[0]]}],12)");await pause(1000);
 const target=await ev("(()=>{const p=map.project(map.getCenter());const r=$('map').getBoundingClientRect();return {x:r.left+p.x,y:r.top+p.y}})()");
 await send('Input.dispatchMouseEvent',{type:'mousePressed',x:target.x,y:target.y,button:'left',clickCount:1});await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:target.x,y:target.y,button:'left',clickCount:1});await pause(500);
 console.log('real click',await ev("({selection:inspectSelected19?.kind||null,detail:$('details').textContent.slice(0,180)})"));
 await ev("inspectClear19();setTab('overview')");await pause(300);await shot('v19-overview-1366');
 await ev("setTab('atlas')");await pause(500);await shot('v19-atlas-1366');
 console.log('atlas table',await ev("({visible:visiblePane('atlas'),rows:$('atlas-table-body').rows.length,aligned:$('atlas-table-body').rows[0].cells[3].dataset.align19})"));
 for(const tab of ['rec','market','compare','finance','fieldwork','report','business']){await ev("setTab("+JSON.stringify(tab)+")");await pause(200);console.log('page',tab,await ev("({page:activePage,overflow:document.body.scrollWidth>innerWidth,visibleTables:[...document.querySelectorAll('table')].filter(t=>t.offsetWidth).map(t=>({cols:t.rows[0]?.cells.length,styled:t.classList.contains('table19')}))})"))}
 await send('Emulation.setDeviceMetricsOverride',{width:1920,height:1080,deviceScaleFactor:1,mobile:false});await ev('inspectEnter19();fit([raw.city],10)');await pause(1200);await shot('v19-map-1920');
 await ev("inspectSelect19('companies',raw.companies.features[0])");await shot('v19-company-1920');
 console.log('final errors',errors);assert.equal(errors.length,0);
}finally{ws?.close();chrome.kill()}
})().catch(e=>{console.error(e);process.exitCode=1});
