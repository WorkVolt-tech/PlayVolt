import {beforeEach,describe,expect,it} from 'vitest';
import {chosenRenderer,DEFAULT_RENDERER} from './fieldRenderer';

// Tests run without a DOM: a minimal per-test localStorage.
beforeEach(()=>{const m=new Map<string,string>();Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>void m.set(k,String(v)),removeItem:(k:string)=>void m.delete(k),clear:()=>m.clear()}});});
describe('field renderer switch (Step 95)',()=>{
 it('uses the default with no choice',()=>expect(chosenRenderer('')).toBe(DEFAULT_RENDERER));
 it('takes ?renderer= and remembers it on this device',()=>{
  expect(chosenRenderer('?renderer=phaser')).toBe('phaser');expect(chosenRenderer('')).toBe('phaser');
  expect(chosenRenderer('?renderer=svg')).toBe('svg');expect(chosenRenderer('')).toBe('svg');
 });
 it('ignores unknown values',()=>{expect(chosenRenderer('?renderer=webgpu')).toBe(DEFAULT_RENDERER);expect(localStorage.getItem('endzone.renderer')).toBeNull();});
});
