'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { expandAvailability } = require('../src/domain/availability');

function cases(test,assert,expandAvailability) {
  const month='2027-01',eventDates=['2027-01-02','2027-01-03','2027-01-05','2027-01-10'];
  const run=(response)=>expandAvailability({month,eventDates,response});
  const response=(disponibilidade,extras={})=>({month,confirmed:true,disponibilidade,...extras});
  test('explicitly confirmed monthly availability supports all or none',()=>{
    assert.deepEqual(run(response('todos')).availableDates,eventDates);
    assert.deepEqual(run(response('nenhum')).availableDates,[]);
    assert.equal(run(response('nenhum')).status,'confirmed');
  });
  test('preserves legacy weekday rules and negative weekday restrictions',()=>{
    assert.deepEqual(run(response('0')).availableDates,['2027-01-03','2027-01-10']);
    assert.deepEqual(run(response('2')).availableDates,['2027-01-05']);
    assert.deepEqual(run(response('6')).availableDates,['2027-01-02']);
    assert.deepEqual(run(response('nao_domingo')).availableDates,['2027-01-02','2027-01-05']);
    assert.deepEqual(run(response('nao_terca')).availableDates,['2027-01-02','2027-01-03','2027-01-10']);
    assert.deepEqual(run(response('nao_sabado')).availableDates,['2027-01-03','2027-01-05','2027-01-10']);
  });
  test('explicit unavailable dates override weekly rules in array and legacy text',()=>{
    assert.deepEqual(run(response('0',{datasIndisponiveis:['2027-01-03']})).availableDates,['2027-01-10']);
    assert.deepEqual(run(response('todos',{datasIndisponiveis:'2027-01-02, 2027-01-05'})).availableDates,['2027-01-03','2027-01-10']);
  });
  test('missing, unconfirmed or stale availability fails closed',()=>{
    for(const r of [undefined,response('todos',{confirmed:false}),response('todos',{month:'2026-12'})]) assert.deepEqual(run(r),{availableDates:[],status:'pending'});
  });
  test('invalid modes dates and month boundaries are rejected',()=>{
    assert.throws(()=>run(response('unknown')));
    assert.throws(()=>run(response('todos',{datasIndisponiveis:['2027-01-32']})));
    assert.throws(()=>run(response('todos',{datasIndisponiveis:['2027-02-01']})));
    assert.throws(()=>expandAvailability({month,eventDates:['2027-02-01']}));
  });
  test('deduplicates and orders calendar dates without local timezone drift',()=>{
    assert.deepEqual(expandAvailability({month,eventDates:['2027-01-10','2027-01-03','2027-01-10'],response:response('0')}).availableDates,['2027-01-03','2027-01-10']);
  });
}

cases(test, assert, expandAvailability);
