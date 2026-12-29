// Regression test for the shared table column classifier (no browser needed).
// Actual browser layout was audited separately; see docs/UI_REPAIR_QA.md.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../src/inspect19.js'),'utf8');
const start=src.indexOf('function tableColumnKind(');
const end=src.indexOf('function tableStyle19(',start);
assert(start>=0&&end>start);
const ctx=vm.createContext({});
vm.runInContext(src.slice(start,end),ctx);
const col=(...a)=>ctx.tableColumnKind(...a);
assert.equal(col('Hạng',['1','10'],false,0),'rank');
assert.equal(col('Xã, phường',['Đặc khu Vân Đồn','Phường Hồng Gai'],false,1),'text');
assert.equal(col('Khu vực',['Xã Quảng Hà'],false,0),'text');
assert.equal(col('Dân số (người)',['1.411.579','54','—'],false,2),'number');
assert.equal(col('Điểm tổng hợp',['68,15','100,00'],false,2),'number');
assert.equal(col('Mức xác minh',['A','B'],false,3),'center');
assert.equal(col('A',['Xã Quảng Hà','200','—'],true,1),'mixed');
assert.equal(col('Mật độ dân số (người/km²)',['—','Chưa có'],false,3),'number');
console.log('PASS: rank, Vietnamese place names, numeric values, missing data, verification status and mixed metrics.');
