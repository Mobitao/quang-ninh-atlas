/* OSRM adapter: road-network distances only. Configure own OSRM host for production. */
const RoutingProvider = (() => {
  const base = 'https://routing.openstreetmap.de/routed-car';
  let lastRequest = 0;
  const valid = p => p && Number.isFinite(p.lon) && Number.isFinite(p.lat) && Math.abs(p.lon)<=180 && Math.abs(p.lat)<=90;
  const positive = n => Number.isFinite(n) && n>=0;
  function parse(data, count, optimize) {
    if (data.code !== 'Ok') throw new Error(data.code==='NoRoute'||data.code==='NoTrip' ? 'Không có tuyến đường ô tô kết nối các điểm.' : data.code==='NoSegment' ? 'Có điểm quá xa mạng đường ô tô. Hãy chọn điểm sát đường.' : 'OSRM không thể định tuyến ('+data.code+').');
    const route = (optimize ? data.trips : data.routes)?.[0];
    const geometry = route?.geometry;
    if (!route || !positive(route.distance) || !positive(route.duration) || geometry?.type!=='LineString' || !Array.isArray(geometry.coordinates) || geometry.coordinates.length<2 || !geometry.coordinates.every(c=>Array.isArray(c)&&valid({lon:c[0],lat:c[1]})) || route.legs?.length!==count-1 || !route.legs.every(l=>positive(l.distance)&&positive(l.duration))) throw new Error('Phản hồi định tuyến không đầy đủ.');
    let order = Array.from({length:count},(_,i)=>i);
    if(optimize) {
      if(data.waypoints?.length!==count || data.waypoints.some(w=>w.trips_index!==0 || !Number.isInteger(w.waypoint_index))) throw new Error('Không xác định được thứ tự ghé thăm.');
      order.sort((a,b)=>data.waypoints[a].waypoint_index-data.waypoints[b].waypoint_index);
      if(order[0]!==0||order[count-1]!==count-1||new Set(data.waypoints.map(w=>w.waypoint_index)).size!==count||data.waypoints.some(w=>w.waypoint_index<0||w.waypoint_index>=count))throw new Error('Thứ tự tối ưu không hợp lệ.');
    }
    return {geometry, distance:route.distance, duration:route.duration, legs:route.legs.map(l=>({distance:l.distance,duration:l.duration})),order,optimized:optimize};
  }
  // Exact open asymmetric TSP. A zero-cost return to 0 represents a free endpoint.
  // Assignment relaxation (Hungarian algorithm) gives a lower bound. Split on
  // the first excluded arc of a subtour until a single tour is certified.
  function shortest(d){
    const n=d.length, idx=Array.from({length:n},(_,i)=>i);
    const c=d.map((row,i)=>row.map((v,j)=>i===j?Infinity:j===0?0:v===null?Infinity:Math.round(v*10)));
    const cost=a=>a.slice(1).reduce((s,j,i)=>s+c[a[i]][j],0);
    let best=idx.slice(),bound=cost(best);
    function improve(a){
      let value=cost(a);
      if(!Number.isFinite(value))return;
      for(;;){
        let next=a;
        for(let i=1;i<n;i++)for(let j=1;j<n;j++){
          const b=a.slice();b.splice(j,0,b.splice(i,1)[0]);
          const v=cost(b);if(v<value){value=v;next=b}
        }
        if(next===a)break;
        a=next;
      }
      if(value<bound){best=a;bound=value}
    }
    improve(idx);
    for(let k=1;k<n;k++){
      const a=[0,k],left=idx.slice(1).filter(i=>i!==k);
      while(left.length){const i=a[a.length-1];left.sort((x,y)=>c[i][x]-c[i][y]);a.push(left.shift())}
      improve(a);
    }
    function assignment(){
      const u=new Float64Array(n+1),v=u.slice(),p=new Int32Array(n+1),way=p.slice();
      for(let i=1;i<=n;i++){
        p[0]=i;let j=0;
        const used=new Uint8Array(n+1),slack=new Float64Array(n+1).fill(Infinity);
        do{
          used[j]=1;const r=p[j];let delta=Infinity,at=0;
          for(let h=1;h<=n;h++)if(!used[h]){
            const x=c[r-1][h-1]-u[r]-v[h];
            if(x<slack[h]){slack[h]=x;way[h]=j}
            if(slack[h]<delta){delta=slack[h];at=h}
          }
          if(!Number.isFinite(delta))return null;
          for(let h=0;h<=n;h++)if(used[h]){u[p[h]]+=delta;v[h]-=delta}else slack[h]-=delta;
          j=at;
        }while(p[j]);
        do{const prev=way[j];p[j]=p[prev];j=prev}while(j);
      }
      const to=new Int32Array(n);
      for(let j=1;j<=n;j++)to[p[j]-1]=j-1;
      return {to,lower:-v[0]};
    }
    function visit(){
      const m=assignment();if(!m||m.lower>=bound)return;
      const seen=new Set();let cycle=null;
      for(let i=0;i<n;i++)if(!seen.has(i)){
        let j=i;const part=[];
        do{part.push(j);seen.add(j);j=m.to[j]}while(j!==i);
        if(part.length===n){best=part;bound=m.lower;return}
        const free=part.filter(r=>c[r].filter(Number.isFinite).length>1);
        if(!free.length)return;
        if(!cycle||free.length<cycle.length)cycle=free;
      }
      const saved=cycle.map(r=>c[r]);
      for(const r of cycle){
        const row=c[r],j=m.to[r],val=row[j];
        row[j]=Infinity;visit();row[j]=val;
        c[r]=Array(n).fill(Infinity);c[r][j]=val;
      }
      cycle.forEach((r,i)=>{c[r]=saved[i]});
    }
    visit();
    return Number.isFinite(bound)?{order:best,meters:bound/10}:null;
  }
  function solve(d,signal){
    if(typeof Worker==='undefined')return Promise.resolve(shortest(d));
    return new Promise((resolve,reject)=>{
      const url=URL.createObjectURL(new Blob(['onmessage=e=>postMessage(('+shortest.toString()+')(e.data))'],{type:'text/javascript'}));
      let worker;
      try{worker=new Worker(url)}finally{URL.revokeObjectURL(url)}
      const finish=()=>{worker.terminate();signal?.removeEventListener('abort',stop)};
      function stop(){finish();reject(new Error('Đã hủy tối ưu.'))}
      if(signal?.aborted)return stop();
      signal?.addEventListener('abort',stop);
      worker.onmessage=e=>{finish();resolve(e.data)};
      worker.onerror=()=>{finish();reject(new Error('Không chạy được bộ tối ưu trong trình duyệt này.'))};
      worker.postMessage(d);
    });
  }
  async function request(kind,pts,options,signal){
    const wait=1200-(Date.now()-lastRequest);
    if(wait>0)await new Promise(r=>setTimeout(r,wait));
    if(signal?.aborted)throw new Error('Đã hủy yêu cầu.');
    lastRequest=Date.now();
    const coords=pts.map(p=>p.lon+','+p.lat).join(';');
    const url=base+'/'+kind+'/v1/driving/'+coords+'?'+options+'&radiuses='+pts.map(()=>100).join(';');
    const ctrl=new AbortController(),cancel=()=>ctrl.abort();
    signal?.addEventListener('abort',cancel);
    const timer=setTimeout(cancel,20000);
    try{
      const res=await fetch(url,{signal:ctrl.signal});
      const data=await res.json();
      if(data.code!=='Ok')parse(data,pts.length,false);
      return data;
    }catch(e){
      if(ctrl.signal.aborted)throw new Error('OSRM hết thời gian phản hồi hoặc yêu cầu đã hủy.');
      if(e.name==='TypeError'||e.name==='SyntaxError')throw new Error('Không nhận được dữ liệu OSRM. Kiểm tra Internet rồi thử lại.');
      throw e;
    }finally{clearTimeout(timer);signal?.removeEventListener('abort',cancel)}
  }
  async function calculate(points,{optimize=false,signal,progress=()=>{}}={}){
    const n=points.length;
    if(n<2||n>26||!points.every(valid))throw new Error('Cần điểm xuất phát và 1–25 địa điểm có tọa độ hợp lệ.');
    if(typeof navigator!=='undefined'&&navigator.onLine===false)throw new Error('Không có kết nối Internet. Vui lòng kết nối lại.');
    let order=points.map((_,i)=>i),meters=null;
    if(optimize){
      progress('Đang lấy khoảng cách đường bộ giữa các điểm…');
      const data=await request('table',points,'annotations=distance',signal);
      const d=data.distances;
      if(!Array.isArray(d)||d.length!==n||!d.every(row=>Array.isArray(row)&&row.length===n&&row.every(x=>x===null||positive(x))))throw new Error('OSRM chưa trả đủ khoảng cách đường bộ. Thứ tự vẫn giữ nguyên.');
      progress('Đang tìm tổng km nhỏ nhất qua tất cả các điểm. Có thể bấm Hủy tính để dừng.');
      const sol=await solve(d,signal);
      if(!sol)throw new Error('Không có tuyến ô tô đi qua đủ các điểm. Kiểm tra lại vị trí.');
      order=sol.order;meters=sol.meters;
    }
    progress('Đang vẽ lộ trình ô tô…');
    const data=await request('route',order.map(i=>points[i]),'overview=full&geometries=geojson&steps=false&continue_straight=false',signal);
    return {...parse(data,n,false),order,optimized:optimize,meters};
  }
  return {calculate,parse,valid,base,shortest};
})();
