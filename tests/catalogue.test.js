import test from 'node:test';
import assert from 'node:assert/strict';
import {quote, BOTTLE_PAIR_KEYS, DISCOVERY_DUO_KEYS,loadCart} from '../catalogue.js';

for (const [label,keys,subtotal,shipping,total] of [
  ['Panier vide',[],0,0,0],
  ['Sagar Ozpina',['vinaigre_500'],1700,950,2650],
  ['Deux bouteilles',BOTTLE_PAIR_KEYS,3400,1300,4700],
  ['Duo',DISCOVERY_DUO_KEYS,3600,1300,4900],
  ['Recharge 1,5 L',['vinaigre_vrac_1_5l'],3900,1300,5200],
  ['Recharge 3 L',['vinaigre_vrac_3l'],6900,2100,9000],
  ['Le Quotidien',['duo_recharge_1_5l'],5600,1900,7500],
  ['La Réserve',['pack_famille'],8600,2130,10730],
  ['Coffret',['pack_prestige'],5880,1900,7780],
  ['Xipister',['xipister'],1900,950,2850]
]) test(label,()=>assert.deepEqual(quote([],keys),{subtotal,shipping,total}));

test('Le port est calculé sur le colis complet',()=>{
  const existing = [{key:'vinaigre_500',qty:2}];
  assert.equal(quote(existing,DISCOVERY_DUO_KEYS).total,9100);
  assert.equal(quote(existing,['vinaigre_500']).total,7000);
  assert.equal(quote(existing).total,4700);
});

test('Restauration du panier et rejet des lignes obsolètes',()=>{
  const before = Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  try {
    let saved = '??';
    Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=>saved}});
    assert.deepEqual(loadCart(),[]);
    saved = JSON.stringify([null,{key:'absent',qty:2},{key:'vinaigre_500',qty:-1},{key:'xipister',qty:'2'}]);
    assert.deepEqual(loadCart(),[{key:'xipister',qty:2}]);
  } finally {
    if(before) Object.defineProperty(globalThis,'localStorage',before);
    else delete globalThis.localStorage;
  }
});
