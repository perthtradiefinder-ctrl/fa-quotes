import test from 'node:test';
import assert from 'node:assert/strict';
import {paving,concrete,preparation,meshLayout,meshTakeoff} from '../src/domain/takeoff.ts';
const p={areaM2:43.41,borderM2:0,mainWasteBp:500,borderWasteBp:500,mainPackM2:1,borderPackM2:1,beddingMm:30,bedFactor:1,bedIncrementM3:0.001};
test('Tapping net area and bedding',()=>{const r=paving(p);assert.equal(r[0].net,43.41);assert.equal(r[0].order,46);assert.equal(r[1].net,1.3023);assert.equal(r[1].order,1.303);});
test('separate material wastes and pack rounding',()=>{const r=paving({...p,areaM2:50,borderM2:10,mainPackM2:3,borderPackM2:2});assert.deepEqual(r.slice(0,2).map(x=>x.order),[42,12]);});
test('40 mm bedding and explicit factor',()=>{const r=paving({...p,beddingMm:40,bedFactor:1.2,bedIncrementM3:0.1});assert.equal(r[1].net,1.7364);assert.equal(r[1].order,2.1);});
test('all border, no main',()=>assert.equal(paving({...p,borderM2:43.41})[0].label,'Border pavers'));
test('invalid border refused',()=>assert.throws(()=>paving({...p,borderM2:44})));
test('invalid factor and purchase increment refused',()=>{assert.throws(()=>paving({...p,bedFactor:0}));assert.throws(()=>paving({...p,mainPackM2:0}));});
test('50m² at 100mm concrete',()=>assert.deepEqual(concrete([{areaM2:50,depthMm:100}],500,0.1)[0],{label:'Concrete supply',unit:'m³',net:5,order:5.3}));
test('mixed thickness',()=>assert.equal(concrete([{areaM2:20,depthMm:100},{areaM2:30,depthMm:150}],0,0.1)[0].net,6.5));
test('exact supplier increment not rounded twice',()=>assert.equal(concrete([{areaM2:50,depthMm:100}],500,0.05)[0].order,5.25));
test('invalid zone and waste refused',()=>{assert.throws(()=>concrete([],0,0.1));assert.throws(()=>concrete([{areaM2:0,depthMm:100}],0,0.1));assert.throws(()=>concrete([{areaM2:50,depthMm:100}],-1,0.1));});
test('non-finite and excessive precision refused',()=>{assert.throws(()=>paving({...p,areaM2:NaN}));assert.throws(()=>paving({...p,areaM2:1.00001}));});

const prep={areaM2:50,excavationMm:100,baseMm:75,baseFactor:1.2,disposalFactor:1.3,incrementM3:0.1,haunchLengthM:20,haunchWidthMm:100,haunchDepthMm:100};
test('excavation, loose spoil, compacted base and haunch',()=>{
 const rows=preparation(prep);
 assert.deepEqual(rows.map(r=>[r.label,r.order]),[['Excavation',5],['Loose spoil disposal',6.5],['Compacted base supply',4.5],['Base preparation',50],['Haunching mix',0.2],['Haunching labour',20]]);
 assert.equal(rows[2].net,3.75);
});
test('unused preparation omitted; invalid dimensions refused',()=>{
 assert.deepEqual(preparation({...prep,excavationMm:0,baseMm:0,haunchLengthM:0}),[]);
 assert.throws(()=>preparation({...prep,haunchWidthMm:0}));
 assert.throws(()=>preparation({...prep,disposalFactor:0.9}));
});
test('mesh grids compare rotations for three founder examples',()=>{
 assert.equal(meshLayout({lengthMm:8000,widthMm:10000},6000,2400,300).sheets,8);
 assert.equal(meshLayout({lengthMm:1800,widthMm:16000},6000,2400,300).sheets,3);
 assert.equal(meshLayout({lengthMm:6000,widthMm:12000},6000,2400,300).sheets,6);
});
test('mesh exact coverage, lap edge, and area verification',()=>{
 assert.equal(meshLayout({lengthMm:11700,widthMm:2400},6000,2400,300).sheets,2);
 assert.equal(meshLayout({lengthMm:11701,widthMm:2400},6000,2400,300).sheets,3);
 assert.throws(()=>meshLayout({lengthMm:8000,widthMm:10000},6000,2400,2400));
 const result=meshTakeoff([{lengthMm:8000,widthMm:10000},{lengthMm:1800,widthMm:16000}],6000,2400,300,500,108.8);
 assert.equal(result.quantity.net,11);assert.equal(result.quantity.order,12);
 assert.throws(()=>meshTakeoff([{lengthMm:8000,widthMm:10000}],6000,2400,300,0,81));
});
