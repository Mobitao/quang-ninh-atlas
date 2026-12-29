'use strict';
/* Layout-only state. Existing filters, project, map camera and analysis are never reset here. */
function panelContext(layout, simple, filters, page, view) {
  if(layout!=='geo')return {key:'wide',left:false,right:false};
  if(simple==='yes')return {key:'quick',left:true,right:false};
  return {key:page+':'+view,left:filters==='yes',right:true};
}
function panelInitialState(context) {
  return {left:true,right:context.key!=='map:dashboard',focus:false,restore:null,widths:{}};
}
function panelToggleState(state,side) {
  if(state.focus){state.focus=false;state.restore=null;}
  state[side]=!state[side];
}
function panelFocusState(state,context) {
  if(state.focus){const previous=state.restore;state.focus=false;state.restore=null;
    if(previous){state.left=previous.left;state.right=previous.right;}return;}
  state.restore={left:state.left,right:state.right};state.focus=true;
  if(context.left)state.left=false;if(context.right)state.right=false;
}
function panelSelectionState(state,on) {
  if(!state.focus)state.right=!!on;
}
function atlasPanelController(){
 const ws=$('workspace'),shell=$('map-shell'),simple=$('simple-panel'),filter=$('map-filter-panel'),inspector=$('map-inspector-panel');
 const focus=$('map-focus-mode'), states=new Map();
 let ctx=null, current=null, resizeFrame=0, resizeEnd=0, dragging=false;
 const sides=['left','right'];
 const els=Object.fromEntries(sides.map(side=>[side,{edge:$('panel-edge-'+side),button:$('panel-arrow-'+side),grip:$('panel-grip-'+side),label:$('panel-label-'+side)}]));
 function readContext(){const b=document.body.dataset;return panelContext(b.layout,b.simple,b.mapfilters,b.page,b.view)}
 function getState(c){if(!states.has(c.key))states.set(c.key,panelInitialState(c));return states.get(c.key)}
 function leftPanel(){return ctx.key==='quick'?simple:filter}
 function screenWidth(){return Math.max(0,ws.clientWidth||window.innerWidth||0)}
 function resizeMap(){if(ready&&map&&typeof map.resize==='function'){try{map.resize()}catch(e){console.warn('Không thể cập nhật kích thước bản đồ',e)}}}
 function queueResize(){if(!resizeFrame){resizeFrame=requestAnimationFrame(()=>{resizeFrame=0;resizeMap()})}clearTimeout(resizeEnd);resizeEnd=setTimeout(resizeMap,230)}
 function limits(side){
   const quick=ctx.key==='quick';
   return {min:side==='left'?(quick?270:200):280,max:side==='left'?(quick?500:400):650};
 }
 function budget(){
   return Math.max(0,screenWidth()-(window.innerWidth<=1100?360:460)-36);
 }
 function dimensions(){
   const w=screenWidth(),narrow=window.innerWidth<=1250;
   const standard={left:ctx.key==='quick'?370:narrow?210:235,right:ctx.key==='map:dashboard'?(narrow?300:320):Math.min(580,Math.max(340,w*.42))};
   const result={};
   for(const side of sides){const {min,max}=limits(side);result[side]=Math.max(min,Math.min(max,current.widths[side]||standard[side]));}
   const opened=sides.filter(side=>ctx[side]&&current[side]);
   const minimum=opened.reduce((sum,side)=>sum+limits(side).min,0);
   const desired=opened.reduce((sum,side)=>sum+result[side],0);
   const available=Math.max(minimum,budget());
   if(desired>available&&desired>minimum){
     const scale=(available-minimum)/(desired-minimum);
     for(const side of opened){const min=limits(side).min;result[side]=Math.floor(min+(result[side]-min)*scale);}
   }
   return result;
 }
 function bounds(side){
   const {min,max}=limits(side),other=side==='left'?'right':'left';
   const occupied=ctx[other]&&current[other]?dimensions()[other]:0;
   return {min,max:Math.max(min,Math.min(max,budget()-occupied))};
 }
 function width(side){return dimensions()[side]}
 function render(){
   if(!ctx||!current)return;
   const active=ctx.key!=='wide';
   ws.dataset.panelActive=active?'yes':'no';
   ws.dataset.panelLeft=ctx.left&&current.left?'open':'closed';
   ws.dataset.panelRight=ctx.right&&current.right?'open':'closed';
   ws.dataset.panelKind=ctx.key==='quick'?'quick':ctx.key==='map:dashboard'?'inspect':'analysis';
   // Explicitly deactivate closed panel content; its state and DOM remain intact.
   const closed=(el,on)=>{el.inert=on;if(on)el.setAttribute('aria-hidden','true');else el.removeAttribute('aria-hidden')};
   closed(filter,active&&(!(ctx.left&&ctx.key!=='quick')||!current.left));
   closed(simple,active&&(!(ctx.left&&ctx.key==='quick')||!current.left));
   closed(inspector,active&&(!ctx.right||!current.right));
   if(active){
     // Widths belong to each map view. CSS independently caps them at small desktop widths.
     for(const side of sides){if(ctx[side]){const {min,max}=bounds(side), value=width(side);
       ws.style.setProperty('--panel-'+side+'-size',value+'px');
       els[side].grip.setAttribute('aria-valuemin',String(Math.round(min)));
       els[side].grip.setAttribute('aria-valuemax',String(Math.round(max)));
       els[side].grip.setAttribute('aria-valuenow',String(Math.round(value)));
     }}
   }
   for(const side of sides){
     const e=els[side], available=active&&ctx[side], expanded=available&&current[side];
     e.edge.hidden=!available;
     e.edge.dataset.expanded=expanded?'yes':'no';e.grip.hidden=!expanded;
     const label=side==='left'?(ctx.key==='quick'?'Khảo sát':'Bộ lọc'):(ctx.key==='map:dashboard'?'Thông tin':'Phân tích');
     e.label.textContent=(expanded?'Ẩn ':'Hiện ')+label.toLowerCase();
     e.button.setAttribute('aria-expanded',String(expanded));
     e.button.setAttribute('aria-controls',side==='left'?(ctx.key==='quick'?'simple-panel':'map-filter-panel'):'map-inspector-panel');
     e.button.setAttribute('aria-label',(expanded?'Thu gọn ':'Mở ')+label.toLowerCase());
     e.button.title=(expanded?'Thu gọn ':'Mở ')+label.toLowerCase()+(expanded?' · kéo vạch cạnh để đổi chiều rộng':'');
   }
   $('map-layout-actions').hidden=!active;
   focus.setAttribute('aria-pressed',String(current.focus));
   $('map-focus-label').textContent=current.focus?'Khôi phục bố cục':'Tập trung bản đồ';
   focus.title=current.focus?'Khôi phục trạng thái các bảng trước khi tập trung':'Thu gọn các bảng để tập trung bản đồ';
   $('inspect-empty-state').hidden=!(active&&ctx.key==='map:dashboard'&&!$('pane-details').classList.contains('has-selection19'));
   queueResize();
 }
 function sync(){const next=readContext();ctx=next;current=getState(next);render()}
 function toggle(side){sync();if(!ctx[side])return;panelToggleState(current,side);render()}
 function open(side){sync();if(!ctx[side])return;if(current.focus){current.focus=false;current.restore=null;}current[side]=true;render()}
 function selection(on){sync();if(ctx.key!=='map:dashboard')return;panelSelectionState(current,on);render()}
 function simpleSelection(){sync();if(ctx.key==='quick'&&!current.focus){current.left=true;render()}}
 function setWidth(side,value){const {min,max}=bounds(side);current.widths[side]=Math.max(min,Math.min(max,value));render()}
 for(const side of sides){
   const e=els[side];
   e.button.onclick=()=>toggle(side);
   e.grip.addEventListener('pointerdown',event=>{
     if(event.button!==0||window.innerWidth<=900||!current[side])return;
     event.preventDefault();
     const start=event.clientX,initial=(side==='left'?leftPanel():inspector).getBoundingClientRect().width, key=ctx.key;
     dragging=true;ws.dataset.panelDragging='yes';e.grip.setPointerCapture(event.pointerId);
     const move=ev=>{if(!dragging||ctx.key!==key)return;setWidth(side,initial+(ev.clientX-start)*(side==='left'?1:-1));};
     const end=()=>{dragging=false;delete ws.dataset.panelDragging;e.grip.removeEventListener('pointermove',move);e.grip.removeEventListener('pointerup',end);e.grip.removeEventListener('pointercancel',end);e.grip.removeEventListener('lostpointercapture',end);queueResize();};
     e.grip.addEventListener('pointermove',move);e.grip.addEventListener('pointerup',end);e.grip.addEventListener('pointercancel',end);e.grip.addEventListener('lostpointercapture',end);
   });
   e.grip.addEventListener('keydown',ev=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(ev.key))return;ev.preventDefault();const {min,max}=bounds(side);setWidth(side,ev.key==='Home'?min:ev.key==='End'?max:width(side)+(ev.key==='ArrowRight'?1:-1)*(side==='left'?1:-1)*(ev.shiftKey?40:10));});
   e.grip.addEventListener('dblclick',()=>{delete current.widths[side];render()});
 }
 focus.onclick=()=>{sync();if(ctx.key==='wide')return;panelFocusState(current,ctx);render()};
 // Legacy controls remain for old code/tests, but share the same state and are not duplicated in the visible UI.
 for(const [id,side] of [['toggle-controls','left'],['toggle-insights','right'],['v9-toggle-left','left'],['v9-toggle-right','right']])$(id).onclick=()=>toggle(side);
 window.addEventListener('resize',()=>{sync()});
 if(typeof ResizeObserver!=='undefined')new ResizeObserver(()=>queueResize()).observe(shell);
 ws.addEventListener('transitionend',queueResize);
 return {sync,open,selection,simpleSelection};
}
// Existing logic tests use a minimal DOM with no actual layout engine.
if(document.querySelector&&typeof requestAnimationFrame==='function'){
 window.atlasPanels=atlasPanelController();window.atlasPanels.sync();
}
