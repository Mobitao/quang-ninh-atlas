// Draw pictograms and Vietnamese labels locally, including on a background without glyphs.
const pointColors = {companies:'#006c65',pois:'#b7520c'};
const categoryPaths = {
 food:'M7 4V10Q7 13 10 13T13 10V4M10 4V21M19 21V4Q15 7 16 13H19',
 bed:'M4 6V21M4 17H21V21M5 11H10V15H5ZM12 15V10H18Q21 10 21 15Z',
 shop:'M5 11V21H20V11M3 11L6 5H19L22 11ZM10 21V15H15V21',
 public:'M3 9L12 4L21 9ZM6 12V18M12 12V18M18 12V18M3 21H21',
 medical:'M10 4H15V10H21V15H15V21H10V15H4V10H10Z',
 transport:'M6 6Q6 4 9 4H16Q19 4 19 6V18H6ZM6 12H19M8 18V21M17 18V21',
 other:'M5 21V5H19V21ZM9 10H10M15 10H16M9 14H10M15 14H16M12 21V18'
};
function categoryIcon(code,group){
 if(/hotel|hostel|guest_house|motel|Lưu trú/.test(code+' '+group))return 'bed';
 if(group==='Ăn uống')return 'food';
 if(/Mua sắm|bán lẻ/.test(group)||code==='amenity:marketplace')return 'shop';
 if(/Y tế/.test(group))return 'medical';
 if(/Giáo dục|Cơ quan|cộng đồng|Tài chính/.test(group))return 'public';
 if(/Giao thông|Vận tải|Ô tô/.test(group))return 'transport';
 return 'other';
}
function drawImage(name,width,height,draw){
 const canvas=document.createElement('canvas');
 canvas.width=width*2;
 canvas.height=height*2;
 const ctx=canvas.getContext('2d');
 ctx.scale(2,2);
 draw(ctx);
 map.addImage(name,ctx.getImageData(0,0,canvas.width,canvas.height),{pixelRatio:2});
}
function equipPoints(kind){
 const isBusiness=kind==='companies';
 const groups=isBusiness?businessGroups:poiGroups;
 const id='qn-'+kind+'-icons';
 const icon=['match',['get',isBusiness?'industry':'category']];
 for(const [code,group] of Object.entries(groups))icon.push(code,kind+categoryIcon(code,group));
 icon.push(kind+'other');
 for(const [key,path] of Object.entries(categoryPaths)){
  drawImage(kind+key,28,28,ctx=>{
   ctx.fillStyle=pointColors[kind];
   ctx.strokeStyle='white';
   ctx.lineWidth=2;
   ctx.beginPath();
   ctx.arc(14,14,13,0,Math.PI*2);
   ctx.fill();ctx.stroke();
   ctx.translate(2,2);
   ctx.lineJoin='round';
   ctx.lineCap='round';
   ctx.stroke(new Path2D(path));
  });
 }
 map.addLayer({id,type:'symbol',source:'qn-'+kind+'-src',minzoom:13,layout:{'icon-image':icon,'icon-padding':1}});
 if(!layers[kind].includes(id)){
  layers[kind].push(id);
  pickOrder.unshift([id,kind]);
 }
}
function decorateMap(){
 equipPoints('pois');
 equipPoints('companies');
 const labels=wardData.features.map(f=>{
  const code=f.properties.ward_code;
  const name=f.properties.ward_name.replace(/^(Phường|Xã|Đặc khu) /,'');
  const key='name-'+code;
  drawImage(key,Math.ceil(name.length*9+12),24,ctx=>{
   ctx.textAlign='center';
   ctx.font='bold 13px Arial';
   ctx.strokeStyle='white';
   ctx.lineWidth=4;
   ctx.fillStyle='#173948';
   ctx.strokeText(name,ctx.canvas.width/4,17);
   ctx.fillText(name,ctx.canvas.width/4,17);
  });
  return {type:'Feature',geometry:{type:'Point',coordinates:anchors[code]},properties:{key,ward_code:code}};
 });
 addSource('ward-labels',marketCollection(labels));
 for(const mode of ['near','far']){
  map.addLayer({id:'names-'+mode,type:'symbol',source:'ward-labels',minzoom:mode==='near'?8:0,maxzoom:mode==='near'?24:8,layout:{'icon-image':['get','key'],'icon-padding':2}});
 }
 addSource('focus',marketCollection([]));
 addLayer('focus-outline','line','focus',{'line-color':['match',['get','slot'],'B','#8741bd','#0066ac'],'line-width':3});
 addLayer('radius-edge','line','market-circle-src',{'line-color':'#095491','line-width':2.6,'line-dasharray':[3,2]});
 addSource('center',marketCollection([]));
 addLayer('center-mark','circle','center',{'circle-color':'#095491','circle-radius':6,'circle-stroke-width':3,'circle-stroke-color':'white'});
}
function refreshFocus(){
 if(!ready||!map.getLayer('focus-outline'))return;
 const pair=(typeof visiblePane!=='undefined'?visiblePane('compare'):activeTab==='compare')&&comparisonSnapshot;
 const codes=pair?areas19(pair).map(x=>x.code):[applied.wardCode].filter(Boolean);
 const boundaries=codes.map((code,i)=>({...wardMap.get(code),properties:{slot:i?'B':'A'}}));
 map.getSource('focus').setData(marketCollection(boundaries));
 map.setFilter('names-far',['in','ward_code',...(codes.length?codes:['-'])]);
 const visible=checkboxes.find(c=>c.dataset.layer==='wards').checked;
 for(const layer of ['names-near','names-far','focus-outline'])map.setLayoutProperty(layer,'visibility',visible?'visible':'none');
 map.getSource('center').setData(marketCollection(!pair&&marketCenter?[{type:'Feature',geometry:{type:'Point',coordinates:marketCenter},properties:{}}]:[]));
 map.setLayoutProperty('radius-edge','visibility',pair?'none':'visible');
 map.setLayoutProperty('market-circle','visibility',pair?'none':'visible');
}
