import test from 'node:test';
import assert from 'node:assert/strict';
import {lessons, solved, apply, inverse, build, faceSolved, clone} from './core.mjs';
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const isAtEnd=(c,f)=>same(c.p,f.p)&&same(c.s,f.s);
for(const name of Object.keys(lessons))test(`${name}: physical states, stage invariants and solved finish`,()=>{
  const {states,offsets,moves}=build(name),final=states.at(-1);
  for(const state of states){
    assert.equal(new Set(state.map(c=>c.p.join(','))).size,26);
    assert.equal(state.flatMap(c=>c.s).length,54);
    for(const c of state){assert.ok(c.p.every(n=>[-1,0,1].includes(n)));for(const s of c.s)assert.equal(s.n.reduce((a,v)=>a+Math.abs(v),0),1);}
  }
  assert.ok(faceSolved(final));
  const solvedAt=i=>states[i].filter((c,j)=>isAtEnd(c,final[j]));
  if(name==='CFOP'||name==='Record'){
    const cross=c=>c.p[1]===-1&&Math.abs(c.p[0])+Math.abs(c.p[2])===1;
    for(let s=1;s<offsets.length;s++)assert.equal(solvedAt(offsets[s]).filter(cross).length,4);
  }
  if(name==='Record'){
    assert.equal(moves.length,32);
    for(let s=1;s<=3;s++)assert.equal(solvedAt(offsets[s]).filter(c=>c.p[1]===-1&&Math.abs(c.p[0])+Math.abs(c.p[2])===2).length,s+1);
  }
  if(name==='Roux'){
    const left=c=>c.p[0]===-1&&c.p[1]<=0;
    assert.equal(solvedAt(offsets[1]).filter(left).length,6);
    assert.equal(solvedAt(offsets[2]).filter(c=>Math.abs(c.p[0])===1&&c.p[1]<=0).length,12);
    assert.equal(solvedAt(offsets[3]).filter(c=>c.p[1]===1&&Math.abs(c.p[0])+Math.abs(c.p[2])===2).length,4);
  }
  if(name==='ZZ')assert.equal(solvedAt(offsets[1]).filter(c=>c.p[0]===0&&c.p[1]===-1&&Math.abs(c.p[2])===1).length,2);
});
test('Moves invert exactly; four quarter-turns restore the original cube',()=>{
  for(const face of ['R','L','U','D','F','B','M','r','x','z']){
    for(const suffix of ['',"'",'2']){const a=solved();apply(a,face+suffix);apply(a,inverse(face+suffix));assert.deepEqual(a,solved());}
    const a=solved();for(let i=0;i<4;i++)apply(a,face);assert.deepEqual(a,solved());
  }
});
test('A scramble can be undone without corrupting corners or centres',()=>{
  const a=solved(),sequence=['F',"R'",'D2','B','U2',"L'",'M','r'];
  sequence.forEach(t=>apply(a,t));assert.equal(faceSolved(a),false);
  [...sequence].reverse().forEach(t=>apply(a,inverse(t)));assert.deepEqual(a,solved());
});
