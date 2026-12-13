import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const asset=name=>readFileSync(new URL('../src/assets/'+name,import.meta.url));
for(const name of ['bistro','classroom']){
  const b=asset(name+'.glb');
  assert.equal(b.toString('ascii',0,4),'glTF');
  assert.equal(b.readUInt32LE(4),2);
  assert.equal(b.readUInt32LE(8),b.length);
  const model=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)));
  assert.equal(model.buffers.length,1);
  assert.equal(model.buffers[0].uri,undefined);
  const prim=model.meshes.flatMap(m=>m.primitives);
  const bounds=prim.map(p=>model.accessors[p.attributes.POSITION]);
  const bottom=Math.min(...bounds.map(v=>v.min[1]));
  const height=Math.max(...bounds.map(v=>v.max[1]));
  assert(Math.abs(bottom)<.02 && height>1.8 && height<2.3);
  assert(prim.length<=8);
  console.log(name,prim.length,'material batches, height',height);
}
for(const name of ['oak','brick']){
  for(const suffix of ['','-n','-r']){
    const webp=asset(name+suffix+'.webp');
    assert.equal(webp.toString('ascii',8,12),'WEBP');
    assert.equal(webp.readUInt32LE(4)+8,webp.length);
  }
}
assert.match(asset('city.hdr').toString('ascii',0,256),/-Y 128 \+X 256/);
console.log('Surface maps and light probe OK');
