// Server-owned, reward-free private preview class skill fixtures only.
import {createClassCatalogue} from './classCatalogue.js';
const {NODE,CLASSES,ASCEND_LEVEL}=createClassCatalogue();
export const STORY_TEST_CLASSES=Object.freeze(Object.values(NODE).filter(n=>n.kind==='active').map(n=>({id:n.id,name:n.name,icon:n.icon,cls:CLASSES[n.cls].name})));
export const validTestClassSkill=id=>typeof id==='string'&&Object.hasOwn(NODE,id)&&NODE[id].kind==='active';
export function applyTestClassSkill(raw,id){
 if(!validTestClassSkill(id))throw Error('invalid test class skill');
 const n=NODE[id];raw.level=ASCEND_LEVEL;raw.cls=n.cls;raw.tree={[id]:1};
 for(const e of Object.values(NODE))if(e.cls===n.cls&&e.kind==='enhance'&&e.req===id)raw.tree[e.id]=1;
 raw.equip[1]='c_'+id;return raw;
}
