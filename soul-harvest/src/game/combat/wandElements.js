export const WAND_ELEMENTS={
  fire:{name:'Fire',col:'#ff8850'},ice:{name:'Ice',col:'#a4e8ff'},lightning:{name:'Lightning',col:'#ffe884'},
  earth:{name:'Earth',col:'#d5b27d'},wind:{name:'Wind',col:'#b6ffe5'}
};
export function wandElement(id){if(!Object.hasOwn(WAND_ELEMENTS,id))throw Error('invalid wand attunement');return {id,...WAND_ELEMENTS[id]};}
