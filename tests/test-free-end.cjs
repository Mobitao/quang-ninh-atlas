const {shortest}=require('node:vm').runInNewContext(require('node:fs').readFileSync(require('node:path').join(__dirname,'../src/routing-provider.js'),'utf8')+'\nRoutingProvider');
const RoutingProvider={shortest};
const assert=require('node:assert/strict');
let seed=721;function rand(){seed=seed*16807%2147483647;return seed/2147483647}
function brute(d,i,left){return left.length?Math.min(...left.map(j=>(d[i][j]??Infinity)+brute(d,j,left.filter(k=>k!==j)))):0}
for(let n=3;n<=8;n++)for(let t=0;t<40;t++){
 let d=Array.from({length:n},(_,i)=>Array.from({length:n},(_,j)=>i===j?0:rand()<.15?null:Math.floor(rand()*250)));
 let a=RoutingProvider.shortest(d),b=brute(d,0,d.map((_,i)=>i).slice(1));
 assert.equal(a?.meters??Infinity,b);
 if(a){assert.equal(a.order[0],0);assert.equal(new Set(a.order).size,n);assert.equal(a.order.slice(1).reduce((s,j,i)=>s+d[a.order[i]][j],0),b)}
}
console.log('240 matrices verified');
const coords=Array.from({length:26},()=>[rand(),rand()]);
const matrix=coords.map(([x,y])=>coords.map(([u,v])=>Math.round(10000*Math.hypot(x-u,y-v))));
let answer=RoutingProvider.shortest(matrix);assert.equal(new Set(answer.order).size,26);console.log('25 stops',answer.meters);
