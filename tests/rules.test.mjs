import assert from 'node:assert/strict';
import test from 'node:test';
import { laneHalf, newMatch, launch, planets, simulate, recordRoll, scoreFrames } from '../dist/rules.mjs';

function bowl(match, position, aim) {
  assert.ok(launch(match,{position,aim,power:.9,planet:planets[0]}));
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

test('standard bowling scores support bonuses and a perfect 300',()=>{
  assert.equal(scoreFrames([...Array.from({length:9},()=>[10]),[10,10,10]]).reduce((a,b)=>a+b),300);
  assert.deepEqual(scoreFrames([[8,2],[6,3],[10],[2,3]]),[16,9,15,5]);
});

test('ten open frames finish after twenty throws',()=>{
  const match=newMatch();
  for(let i=0;i<20;i+=1)assert.equal(bowl(match,1.8,.14).finished,i===19);
  assert.equal(match.frames.length,10);
  assert.equal(match.mode,'finished');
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
