function updateHeading(){
 const pair=(typeof visiblePane!=='undefined'?visiblePane('compare'):activeTab==='compare')&&comparisonSnapshot;
 const title=pair?areas19(pair).length+' khu vực':(typeof visiblePane!=='undefined'&&visiblePane('compare'))?'So sánh khu vực':marketCenter?'Bán kính '+$('market-radius').value+' km':scopeText();
 $('scope-caption').textContent=title;
 $('map-scope').textContent=title;
 $('biz-label').textContent=selectedType()?'Cơ sở cùng ngành':'Cơ sở trong mẫu';
 $('sample-note').textContent=activeResults.companies.length?'Mẫu gồm cả cơ sở và chi nhánh.':'Mẫu ghi nhận 0 cơ sở phù hợp.';
 $('advanced').querySelector('summary').textContent='Bộ lọc nâng cao'+([applied.industry,applied.poiGroup,applied.poiType,applied.status].some(Boolean)?' · Đang dùng':'');
 $('fit-sample').hidden=Boolean(pair);
 $('market-results').hidden=!!marketCenter;
 refreshFocus();
}
function showPair(){
 if(!comparisonSnapshot||!ready)return;
 const {a,b}=comparisonSnapshot;
 checkboxes.find(c=>c.dataset.layer==='wards').checked=true;
 syncVisibility();
 fit([marketCollection(areas19(comparisonSnapshot).map(x=>wardMap.get(x.code)))],13);
}
function summaryFor(a,b,industry){
 const box=document.createElement('div');
 box.className='pair';
 const title=document.createElement('h3');
 title.textContent='Chênh lệch giữa hai khu vực';
 box.append(title);
 for(const [key,label] of [['companies','Cơ sở trong mẫu'],['pois','Địa điểm (POI)'],...(industry?[['industryCount',industry]]:[['population','Dân số']])]){
  const diff=a[key]-b[key];
  box.append(row(label,diff===0?'Bằng nhau ('+fmt(a[key])+')':(diff>0?a:b).name.replace(/^(Phường|Xã|Đặc khu) /,'')+' hơn '+fmt(Math.abs(diff))));
 }
 const button=document.createElement('button');
 button.className='btn full';
 button.textContent='Xem hai khu vực trên bản đồ';
 button.disabled=!ready;
 button.onclick=showPair;
 box.append(button);
 return box;
}
if(document.querySelector){
 $('settings').onclick=()=>$('config').showModal();
 $('stats-open').onclick=()=>$('totals').showModal();
 $('local').onclick=()=>{$('config').close();connectWithSdk('')};
 $('survey').onclick=()=>setTab('customers');
 $('market-search').addEventListener('input',()=>{if(!(typeof visiblePane!=='undefined'&&visiblePane('dashboard')))setTab('map')});
 for(const id of ['poi-group','market-poi','market-status','market-industry','biz-group']){
  $(id).addEventListener('change',()=>{
   if(typeof visiblePane!=='undefined'&&visiblePane('compare')&&false)setTab('compare');
  });
 }
 $('compare').onclick=()=>setTab('compare');
 $('market-area-a').onchange=$('market-area-b').onchange=()=>{clearCompare();updateHeading();if(ready)syncMapResults()};
 $('market-compare').onclick=()=>{marketCompare();showPair();updateHeading()};
 $('market-reset').addEventListener('click',()=>{$('advanced').open=false});
 updateHeading();
 connectWithSdk(typeof window.WEMAP_TOKEN==='string'&&window.WEMAP_TOKEN?window.WEMAP_TOKEN:'');
}
