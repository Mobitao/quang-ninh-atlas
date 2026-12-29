const {spawn}=require('node:child_process'), fs=require('node:fs'), path=require('node:path'), os=require('node:os'), http=require('node:http');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'atlas-chrome-'));
const server=http.createServer((req,res)=>{
 try{
  const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\/+/, '')||'index.html';
  const file=path.resolve(root,name);
  if(!file.startsWith(root+path.sep)) {res.writeHead(403).end();return;}
  const stat=fs.statSync(file);
  const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.json':'application/json'}[path.extname(file)]||'application/octet-stream';
  res.writeHead(200,{'Content-Type':mime,'Content-Length':stat.size});fs.createReadStream(file).pipe(res);
 }catch{res.writeHead(404).end()}
});
const pause=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 let chrome,ws;
 try{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const url='http://127.0.0.1:'+server.address().port+'/';
  chrome=spawn(process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--no-sandbox','--disable-gpu','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--remote-debugging-port=0','--user-data-dir='+profile,'--no-first-run','--disable-background-networking','about:blank'],{windowsHide:true,stdio:['ignore','ignore','pipe']});
  let startup='';chrome.stderr.on('data',b=>startup+=String(b));chrome.on('error',e=>startup+=e.message); let port;for(let i=0;i<80;i++){try{port=+fs.readFileSync(path.join(profile,'DevToolsActivePort'),'utf8').split(/\r?\n/)[0];if(port)break}catch{}await pause(250)}
  assert(port,'Chrome debugger did not start: '+startup.slice(0,1500));
  const tabs=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();
  ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j});
  let id=0;const pending=new Map(),errors=[],failedLocal=[];
  ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const p=pending.get(m.id);pending.delete(m.id);m.error?p.reject(m.error):p.resolve(m.result)}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);else if(m.method==='Network.responseReceived'&&m.params.response.url.startsWith(url)&&m.params.response.status>=400)failedLocal.push({status:m.params.response.status,path:new URL(m.params.response.url).pathname})};
  const send=(method,params={})=>new Promise((resolve,reject)=>{pending.set(++id,{resolve,reject});ws.send(JSON.stringify({id,method,params}))});
  const ev=async expression=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value};
  const waitFor=async(expr,ms=60000)=>{const end=Date.now()+ms;while(Date.now()<end){try{if(await ev(expr))return true}catch{}await pause(300)}return false};
  const shot=async name=>fs.writeFileSync(path.join(root,'QA',name+'.png'),Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64'));
  await send('Runtime.enable');await send('Page.enable');await send('Network.enable');
  await send('Emulation.setDeviceMetricsOverride',{width:1366,height:768,deviceScaleFactor:1,mobile:false});
  await send('Page.navigate',{url});
  assert(await waitFor("typeof ready!=='undefined' && ready"),'Map SDK not ready');
  console.log('HTTP startup',await ev("({ready,status:$('status').textContent,wards:raw.wards.features.length,roads:raw.roads.features.length,pois:raw.pois.features.length,companies:raw.companies.features.length,missing:$('boot-error').hidden===false})"));
  assert.equal(await ev("raw.companies.features.length"),5038);
  await ev("inspectEnter19()");await pause(800);await shot('current-map-desktop');
  const selected=await ev(`(()=>{const a=[];for(const [kind,f] of [['companies',raw.companies.features[0]],['pois',raw.pois.features[0]],['roads',raw.roads.features[0]],['wards',raw.wards.features[0]]]){const cam=JSON.stringify([map.getCenter(),map.getZoom()]);inspectSelect19(kind,f);a.push({kind,detail:$('details').textContent.slice(0,100),camera:cam===JSON.stringify([map.getCenter(),map.getZoom()])})}return a})()`);
  console.log('Selection',selected);assert(selected.every(x=>x.camera&&x.detail));
  await shot('current-ward-details');
  await ev("checkboxes.find(x=>x.dataset.layer==='wards').checked=false;syncVisibility()");assert.equal(await ev("$('details').textContent"),'');
  await ev("checkboxes.find(x=>x.dataset.layer==='wards').checked=true;syncVisibility();map.jumpTo({center:raw.companies.features[0].geometry.coordinates,zoom:15});true");
  await waitFor("map.queryRenderedFeatures(map.project(raw.companies.features[0].geometry.coordinates),{layers:['qn-companies','qn-companies-icons']}).length>0",15000);
  const target=await ev("(()=>{const p=map.project(raw.companies.features[0].geometry.coordinates);const r=map.getCanvas().getBoundingClientRect();return {x:r.left+p.x,y:r.top+p.y}})()");
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',...target});
  await send('Input.dispatchMouseEvent',{type:'mousePressed',...target,button:'left',clickCount:1});await send('Input.dispatchMouseEvent',{type:'mouseReleased',...target,button:'left',clickCount:1});await pause(500);
  const clicked=await ev("({selection:inspectSelected19?.kind||null,options:inspectCandidates19?.length||0})");console.log('Real map click',clicked);assert(clicked.selection||clicked.options>0,'No rendered object selected by click');
  await ev("inspectClear19();$('panel-arrow-left').click();true");
  assert.equal(await ev("$('workspace').dataset.panelLeft"),'closed');
  await ev("$('panel-arrow-left').click();true");assert.equal(await ev("$('workspace').dataset.panelLeft"),'open');
  await ev("buildingFocus(raw.wards.features.find(f=>f.properties.ward_name==='Phường Hồng Gai').properties.ward_code);true");
  assert(await waitFor("buildingState.byId.size>0",20000),"No actual building tiles loaded");
  await ev("$('building-3d').click();true");await pause(1200);
  const buildings=await ev("({count:buildingState.byId.size,mode:buildingState.mode,pitch:map.getPitch(),visibility:map.getLayoutProperty(BUILDING_3D,'visibility')})");
  console.log('Actual 3D tiles',buildings);assert(buildings.count>0&&buildings.mode==='3d'&&buildings.pitch>0&&buildings.visibility==='visible');await shot('current-buildings-3d');
  await ev("$('building-2d').click();true");
  await ev("inspectClear19();setTab('overview')");await pause(500);await shot('current-overview');
  await ev("setTab('atlas')");await pause(500);assert.equal(await ev("$('atlas-table-body').rows.length"),54);await shot('current-atlas');
  assert.equal(await ev("map.getLayoutProperty('atlas-fill','visibility')"),'visible');await ev("$('atlas-reset').click();true");assert.equal(await ev("map.getLayoutProperty('atlas-fill','visibility')"),'none');await ev("$('atlas-reset').click();true");assert.equal(await ev("map.getLayoutProperty('atlas-fill','visibility')"),'visible');
  const pages=['rec','market','compare','finance','fieldwork','report','business'];
  for(const tab of pages){await ev("setTab("+JSON.stringify(tab)+")");await pause(350);const state=await ev("({page:activePage,overflow:document.body.scrollWidth>innerWidth,visibleTables:[...document.querySelectorAll('table')].filter(t=>t.offsetWidth).length})");console.log('Page',tab,state);assert(!state.overflow,tab+' horizontal overflow');if(['rec','report','finance'].includes(tab))await shot('current-'+tab)}
  await ev("setTab('rec')");await pause(300);
  const sensitivity=await ev("(()=>{const r=recCompute(), p=scoreWsm(recRows('geometry'),projectWeights(),SCORE_CRITERIA);const x=r.ranked.find(x=>x.name==='Phường Hồng Gai'),y=p.ranked.find(x=>x.name==='Phường Hồng Gai');return {rank:x?.rank,polygonRank:y?.rank,detail:$('rec-detail').textContent.includes('Độ nhạy diện tích')}})()");
  console.log('Area sensitivity',sensitivity);assert(sensitivity.rank&&sensitivity.polygonRank&&sensitivity.detail);
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:false});
  for(const tab of ['overview','rec','report','map']){await ev(tab==='map'?"inspectEnter19()":"setTab("+JSON.stringify(tab)+")");await pause(500);const state=await ev("({width:innerWidth,body:document.body.scrollWidth})");console.log('Narrow',tab,state);assert(state.body<=state.width+1,tab+' narrow overflow');await shot('current-mobile-'+tab)}
  await send('Emulation.setDeviceMetricsOverride',{width:1366,height:768,deviceScaleFactor:1,mobile:false});
  await ev("inspectEnter19()");await pause(300);
  // Actual online services: no fake route or mocked response. Never print/store the token.
  const token=process.env.WEMAP_TEST_TOKEN;
  if(token){
   await ev("$('token').value="+JSON.stringify(token)+";$('token-form').dispatchEvent(new Event('submit',{cancelable:true}))");
   await waitFor("ready&&($('status').textContent.includes('Nền trực tuyến')||$('status').textContent.includes('đã tự chuyển'))",45000);
   await pause(3500);
   console.log('WeMap actual',await ev("({ready,status:$('status').textContent})"));
  }else console.log('WeMap actual: not attempted (no test token)');
  const osrm=await ev(`(async()=>{try{const pts=raw.roads.features.filter(f=>f.properties.name&&['primary','secondary','tertiary','residential'].includes(f.properties.highway)).flatMap(f=>f.geometry.type==='LineString'?f.geometry.coordinates:f.geometry.coordinates.flat()).filter(c=>c[0]>106.75&&c[0]<106.82&&c[1]>21.01&&c[1]<21.07);const selected=[];for(const c of pts)if(selected.every(p=>marketDistance(c,[p.lon,p.lat])>.3)){selected.push({lon:c[0],lat:c[1]});if(selected.length===3)break}if(selected.length<3)throw Error('Insufficient test points');const normal=await RoutingProvider.calculate(selected);const opt=await RoutingProvider.calculate(selected,{optimize:true});return {ok:true,routeM:normal.distance,optimizedM:opt.distance,order:opt.order,legs:opt.legs.length};}catch(e){return {ok:false,reason:e.message}}})()`);
  console.log('OSRM actual',osrm);
  assert.equal(errors.length,0,errors.join('\n'));assert.equal(failedLocal.length,0,'Local HTTP errors: '+JSON.stringify(failedLocal));
  console.log('PASS: real Chrome HTTP, WebGL map, selection/camera, six layers data, pages, sensitivity, mobile layout; online outcomes reported separately.');
 }finally{ws?.close();chrome?.kill();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
