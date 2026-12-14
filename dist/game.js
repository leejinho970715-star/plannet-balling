import { launch, newMatch, planets, recordRoll, scoreFrames, simulate, throwsPerPlanet, totalThrows } from './rules.mjs?v=twenty';
import { createRenderer, createFallback } from './render.js?v=wide-lane';
import { createAudio } from './audio.js';

const get=id=>document.getElementById(id);
const audio=createAudio();
const setup={position:0,aim:0,power:.76,planet:planets[0]};
const naturalArt=new Set(['jupiter','neptune','pluto','saturn']);
const imagePath=id=>`./art/${id}${naturalArt.has(id)?'-natural':''}.png`;
const inputs=['position','aim','power'].map(get);
const choices=new Map();
let match=newMatch();
let renderer;
let mode='intro';
let previous=0;
let accumulator=0;
let muted=false;
let feedbackTimer;
const step=1/120;

function updateSettings(){
  setup.position=Number(get('position').value)/10;
  setup.aim=Number(get('aim').value)/100;
  setup.power=Number(get('power').value)/100;
  get('position-value').textContent=setup.position===0?'중앙':setup.position<0?'왼쪽':'오른쪽';
  get('aim-value').textContent=setup.aim===0?'직진':setup.aim<0?'왼쪽':'오른쪽';
  get('power-value').textContent=`${get('power').value}%`;
}

function setMode(next){
  mode=next;
  document.body.dataset.mode=mode;
  get('intro').hidden=mode!=='intro';
  get('controls').hidden=mode==='intro';
  const disabled=mode==='playing'&&match.mode!=='ready';
  for(const input of inputs)input.disabled=disabled;
  updatePlanetChoices(disabled);
  get('roll').disabled=mode!=='playing'||disabled||match.remaining[setup.planet.id]===0;
  audio.play(mode==='playing');
}

function selectPlanet(planet){
  setup.planet=planet;
  get('selected').textContent=planet.name;
  for(const [id,button] of choices)button.setAttribute('aria-pressed',String(id===planet.id));
  const strip=get('planets');
  const selected=choices.get(planet.id).getBoundingClientRect();
  const visible=strip.getBoundingClientRect();
  if(selected.left<visible.left||selected.right>visible.right){
    strip.scrollLeft+=(selected.left+selected.right-visible.left-visible.right)/2;
  }
}

function updatePlanetChoices(locked){
  get('throws-left').textContent=`${match.throwsLeft} / ${totalThrows}`;
  for(const [id,button] of choices){
    const remaining=match.remaining[id];
    button.disabled=locked||remaining===0;
    button.classList.toggle('used-up',remaining===0);
    button.querySelector('small').textContent=`${remaining} / ${throwsPerPlanet}회`;
  }
}

function symbol(rolls,i){
  const value=rolls[i];
  if(value===undefined)return '·';
  if(value===10)return i===1&&rolls[0]!==10?'/':'X';
  if(i>0&&rolls[i-1]!==10&&rolls[i-1]+value===10&&!(i===2&&rolls[0]!==10))return '/';
  return value?String(value):'–';
}

function updateScore(){
  const scores=scoreFrames(match.frames);
  const current=match.frames.length;
  get('frame').textContent=`${String(current).padStart(2,'0')} / 10`;
  get('attempt').textContent=match.mode==='finished'?'—':match.frames.at(-1).length+1;
  const total=scores.reduce((sum,score)=>sum+score,0);
  get('total').textContent=String(total).padStart(3,'0');
  get('score-card').innerHTML=Array.from({length:10},(_,index)=>{
    const rolls=match.frames[index]??[];
    const shots=Array.from({length:2},(_,i)=>symbol(rolls,i)).join(' ');
    return `<li class="${index===current-1?'active':''}"><span>${index+1}</span><b>${shots}</b><span>${rolls.length?scores[index]:'—'}</span></li>`;
  }).join('');
  return total;
}

function play(){
  if(!renderer)return;
  match=newMatch();
  accumulator=0;
  get('feedback').hidden=true;
  audio.unlock();
  audio.fx('ui');
  setMode('playing');
  updateScore();
}

function roll(){
  if(mode!=='playing'||get('guide').open||!launch(match,setup))return;
  setMode('playing');
  audio.fx('roll');
}

function settle(){
  const result=recordRoll(match);
  if(!result)return;
  const score=updateScore();
  const feedback=get('feedback');
  feedback.textContent=result.strike?'스트라이크!':result.spare?'스페어!':`${result.roll}핀`;
  feedback.hidden=false;
  clearTimeout(feedbackTimer);
  feedbackTimer=setTimeout(()=>{feedback.hidden=true;},1750);
  if(result.strike||result.spare)audio.fx('win');
  if(result.finished){
    setMode('finished');
    get('final-score').textContent=`${totalThrows}회 투구 · 최종 점수 ${score}점`;
    get('results').showModal();
  }else {
    if(match.remaining[setup.planet.id]===0)selectPlanet(planets.find(planet=>match.remaining[planet.id]>0));
    setMode('playing');
  }
}

function loop(now){
  const dt=previous?Math.min(.12,(now-previous)/1000):0;
  previous=now;
  if(mode==='playing'&&!get('guide').open&&!document.hidden){
    accumulator+=dt;
    let knocked=0;
    while(accumulator>=step&&match.mode!=='settled'){
      accumulator-=step;
      knocked+=simulate(match,step);
    }
    if(knocked)audio.fx('hit');
    if(match.mode==='settled'){accumulator=0;settle();}
  }
  renderer?.draw(match,setup);
  requestAnimationFrame(loop);
}

for(const planet of planets){
  const button=document.createElement('button');
  button.type='button';
  button.className='planet';
  button.setAttribute('aria-pressed',String(planet===setup.planet));
  button.innerHTML=`<img src="${imagePath(planet.id)}" alt=""><span>${planet.name}</span><small>${throwsPerPlanet} / ${throwsPerPlanet}회</small>`;
  button.addEventListener('click',()=>{
    selectPlanet(planet);
    audio.fx('ui');
  });
  choices.set(planet.id,button);
  get('planets').append(button);
}
for(const input of inputs)input.addEventListener('input',updateSettings);
get('start').addEventListener('click',play);
get('retry').addEventListener('click',play);
get('roll').addEventListener('click',roll);
get('guide-button').addEventListener('click',()=>get('guide').showModal());
get('sound').addEventListener('click',()=>{
  muted=!muted;
  audio.mute(muted);
  get('sound').textContent=muted?'소리 꺼짐':'소리 켜짐';
  get('sound').setAttribute('aria-pressed',String(muted));
});
document.addEventListener('click',event=>{if(event.isTrusted)audio.unlock();},true);
const keys={ArrowLeft:['position',-1],ArrowRight:['position',1],KeyA:['aim',-1],KeyD:['aim',1],ArrowDown:['power',-2],ArrowUp:['power',2]};
document.addEventListener('keydown',event=>{
  if(event.isTrusted)audio.unlock();
  if(mode!=='playing'||match.mode!=='ready'||get('guide').open||event.altKey||event.ctrlKey||event.metaKey)return;
  if(event.code==='Space'&&!event.repeat&&!event.target.closest('button,input')){
    event.preventDefault();roll();return;
  }
  const setting=keys[event.code];
  if(!setting||event.target.closest('input'))return;
  event.preventDefault();
  const [id,delta]=setting,input=get(id);
  input.value=Math.min(Number(input.max),Math.max(Number(input.min),Number(input.value)+delta));
  updateSettings();
});
updateScore();
requestAnimationFrame(loop);
try{
  const images={};
  await Promise.all(['pin',...planets.map(planet=>planet.id)].map(async id=>{
    const image=new Image();
    image.src=imagePath(id);
    await image.decode();
    images[id]=image;
  }));
  try{renderer=createRenderer(get('scene'),images);}
  catch{renderer=createFallback(get('scene'),images);}
  get('start').disabled=false;
  get('start').textContent='게임 시작';
}catch{
  get('start').textContent='로딩 실패';
  get('boot-error').textContent='게임 파일을 불러오지 못했습니다. 새로고침해 주세요.';
  get('boot-error').hidden=false;
}
