// Exercises layout controller with an instrumented DOM and camera spy.
// Not a browser or WebGL rendering test.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const template=fs.readFileSync(path.join(__dirname,'..','src','index.template.html'),'utf8');
const ids=[...template.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
assert.equal(new Set(ids).size,ids.length);
class Element {
 constructor(){this.dataset={};this.hidden=false;this.inert=false;this.attributes={};this.style={values:{},setProperty:(k,v)=>this.style.values[k]=v};this.listeners={};this.classList={contains:()=>this.selected??false};this.clientWidth=1400;}
 setAttribute(k,v){this.attributes[k]=v} removeAttribute(k){delete this.attributes[k]}
 addEventListener(k,f){(this.listeners[k]??=[]).push(f)} removeEventListener(k,f){this.listeners[k]=(this.listeners[k]||[]).filter(x=>x!==f)}
 fire(k,e){for(const f of this.listeners[k]||[])f(e)}
 getBoundingClientRect(){return {width:320}}
 setPointerCapture(){}
}
const nodes=Object.fromEntries(ids.map(id=>[id,new Element()]));
const body={dataset:{layout:'geo',simple:'no',mapfilters:'yes',page:'map',view:'dashboard'}};
let resizes=0, mapFit=0, rafs=[];
const window={innerWidth:1440,addEventListener(){}};
const ctx=vm.createContext({window,document:{querySelector(){},body},$:id=>{assert(nodes[id],id);return nodes[id]},map:{resize(){resizes++},fitBounds(){mapFit++}},ready:true,console,requestAnimationFrame:f=>{rafs.push(f);return rafs.length},setTimeout:()=>1,clearTimeout(){}});
vm.runInContext(fs.readFileSync(path.join(__dirname,'..','src','panels.js'),'utf8'),ctx);
const api=window.atlasPanels,w=nodes.workspace;
const flush=()=>{const r=rafs;rafs=[];r.forEach(f=>f())};
const check=(l,r)=>{assert.equal(w.dataset.panelLeft,l);assert.equal(w.dataset.panelRight,r);};
assert.equal(w.dataset.panelActive,'yes');check('open','closed');assert.equal(nodes['map-inspector-panel'].inert,true);
nodes['panel-arrow-left'].onclick();check('closed','closed');assert.equal(nodes['map-filter-panel'].inert,true);
nodes['panel-arrow-left'].onclick();check('open','closed');
nodes['panel-arrow-right'].onclick();check('open','open');assert.equal(nodes['inspect-empty-state'].hidden,false);
nodes['map-focus-mode'].onclick();check('closed','closed');api.selection(true);check('closed','closed');
nodes['map-focus-mode'].onclick();check('open','open');
api.selection(false);check('open','closed');nodes['pane-details'].selected=true;api.selection(true);check('open','open');assert.equal(nodes['inspect-empty-state'].hidden,true);
assert.equal(nodes['panel-arrow-right'].attributes['aria-expanded'],'true');
const prev=+w.style.values['--panel-left-size'].replace('px','');
nodes['panel-grip-left'].fire('keydown',{key:'ArrowRight',preventDefault(){}});assert.equal(+w.style.values['--panel-left-size'].replace('px',''),prev+10);
for(const [page,view] of [['overview','atlas'],['overview','heritage'],['rec','rec'],['market','ab'],['market','location'],['market','business'],['market','dashboard'],['place','compare'],['fieldwork','fieldwork']]){
 Object.assign(body.dataset,{page,view,mapfilters:'no'});api.sync();assert.equal(nodes['panel-edge-left'].hidden,true,page+view);assert.equal(nodes['panel-edge-right'].hidden,false);check('closed','open');
 nodes['panel-arrow-right'].onclick();check('closed','closed');
 nodes['panel-arrow-right'].onclick();check('closed','open');
}
Object.assign(body.dataset,{page:'finance',view:'finance',layout:'wide',mapfilters:'no'});api.sync();assert.equal(w.dataset.panelActive,'no');assert.equal(nodes['map-inspector-panel'].inert,false);assert(nodes['panel-edge-right'].hidden);
Object.assign(body.dataset,{page:'report',view:'report'});api.sync();assert.equal(w.dataset.panelActive,'no');
Object.assign(body.dataset,{page:'map',view:'dashboard',layout:'geo',mapfilters:'yes',simple:'yes'});api.sync();check('open','closed');assert.equal(nodes['panel-arrow-left'].attributes['aria-controls'],'simple-panel');
nodes['panel-arrow-left'].onclick();check('closed','closed');api.simpleSelection();check('open','closed');nodes['map-focus-mode'].onclick();api.simpleSelection();check('closed','closed');nodes['map-focus-mode'].onclick();check('open','closed');
window.innerWidth=1024;w.clientWidth=1000;Object.assign(body.dataset,{simple:'no'});api.sync();check('open','open');
const left=parseInt(w.style.values['--panel-left-size']),right=parseInt(w.style.values['--panel-right-size']);assert(left+right<=604);
flush();assert(resizes>0);assert.equal(mapFit,0,'layout must never fit camera');
console.log('PASS: shared sidebars, independent collapse, per-view state, focus restore, selection/empty state, keyboard width, constrained map area, camera untouched, map resize; simulated DOM only.');
