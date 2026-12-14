import assert from 'node:assert/strict';
import test from 'node:test';
import { laneHalf, newMatch, launch, planets, simulate, recordRoll, scoreFrames, totalThrows } from '../dist/rules.mjs';

function bowl(match, position, aim, planet=planets[0]) {
  assert.ok(launch(match,{position,aim,power:.9,planet}));
  for(let i=0;match.mode==='rolling'&&i<750;i+=1)simulate(match,1/120);
  return recordRoll(match);
}

test('a straight throw knocks pins over while a gutter leaves all 10 standing',()=>{
  const match=newMatch();
  const good=bowl(match,.14,0);
  assert.ok(good.roll>0);
  if(good.roll<10)assert.equal(match.rack.filter(pin=>!pin.fallen).length,10-good.roll);
  const gutter=bowl(newMatch(),1.8,.14);
  assert.equal(gutter.roll,0);
});

test('a fixed-length match counts each fallen pin once',()=>{
  assert.deepEqual(scoreFrames([[8,2],[6,3],[10,4],[2,3],[]]),[10,9,14,5,0]);
});

test('ten frames finish after using all twenty planet throws, including gutters',()=>{
  const match=newMatch();
  for(let i=0;i<totalThrows;i+=1){
    const result=bowl(match,1.8,.14,planets[Math.floor(i/2)]);
    assert.equal(result.finished,i===totalThrows-1);
  }
  assert.ok(Object.values(match.remaining).every(count=>count===0));
  assert.equal(match.frames.length,10);
  assert.equal(match.mode,'finished');
});

test('a planet cannot roll a third time, and another planet remains available',()=>{
  const match=newMatch();
  bowl(match,1.8,.14);
  bowl(match,1.8,.14);
  assert.equal(launch(match,{position:0,aim:0,power:.9,planet:planets[0]}),false);
  assert.equal(match.throwsLeft,18);
  assert.equal(match.remaining.earth,0);
  assert.equal(bowl(match,1.8,.14,planets[1]).roll,0);
  assert.equal(match.remaining.jupiter,1);
});

test('a strike starts a fresh rack and keeps the second throw in the same frame',()=>{
  const match=newMatch();
  launch(match,{position:0,aim:0,power:.9,planet:planets[0]});
  for(const pin of match.rack)pin.fallen=true;
  match.mode='settled';
  assert.equal(recordRoll(match).strike,true);
  assert.equal(match.throwsLeft,19);
  assert.deepEqual(match.frames,[[10]]);
  assert.ok(match.rack.every(pin=>!pin.fallen));
  bowl(match,1.8,.14);
  assert.deepEqual(match.frames,[[10,0],[]]);
});

test('pin rows sway before and during a throw and stay inside the lane',()=>{
  const match=newMatch();
  const [front,left]=match.rack;
  const leftStart=left.x;
  simulate(match,.4);
  assert.ok(front.x>front.baseX);
  assert.ok(left.x<leftStart);
  assert.ok(launch(match,{position:0,aim:0,power:.9,planet:planets[0]}));
  const frontX=front.x;
  simulate(match,.25);
  assert.notEqual(front.x,frontX);
  for(let i=0;i<800;i+=1){
    simulate(match,1/120);
    for(const pin of match.rack)if(!pin.fallen)assert.ok(Math.abs(pin.x)<laneHalf);
  }
});

test('collision uses the moving pin position and fallen pins stop swaying',()=>{
  const match=newMatch();
  const front=match.rack[0];
  simulate(match,Math.PI/(2*1.75));
  assert.ok(front.x>.6);
  assert.ok(launch(match,{position:front.x,aim:0,power:.9,planet:planets[0]}));
  match.ball.z=front.z+.04;
  assert.equal(simulate(match,1/120),1);
  assert.equal(front.fallen,true);
  const hitX=front.x;
  match.mode='ready';
  simulate(match,.5);
  assert.equal(front.x,hitX);
  assert.notEqual(match.rack[1].x,match.rack[1].baseX);
});
