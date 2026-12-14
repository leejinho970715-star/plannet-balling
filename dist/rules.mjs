export const laneHalf = 2.5;
export const startZ = 13;
export const endZ = -18;
const separation = .78;
const rowSway = [
  { amplitude:.71, speed:1.75, phase:0 },
  { amplitude:.58, speed:1.91, phase:Math.PI },
  { amplitude:.66, speed:1.62, phase:.52 },
  { amplitude:.73, speed:1.81, phase:Math.PI + .6 },
];

export const planets = [
  ['earth','지구',1], ['jupiter','목성',1.16], ['moon','달',.86], ['mars','화성',1.03],
  ['mercury','수성',.9], ['venus','금성',1.01], ['neptune','해왕성',1.09], ['pluto','명왕성',.81],
  ['saturn','토성',1.12], ['sun','태양',1.2],
].map(([id,name,mass],index) => ({id,name,mass,drift:[.83,-1.05,.95,-.75,.68,-.58,.80,-.91,1.04,-.81][index]}));

export function rack() {
  const pins = [];
  for (let row = 0; row < 4; row += 1) {
    for (let i = 0; i <= row; i += 1) {
      const baseX=(i-row/2)*separation;
      pins.push({ baseX, row, x:baseX, z:-9-row*.73, vx:0, vz:0, fallen:false, tilt:0, angle:0 });
    }
  }
  return pins;
}

export function newMatch() {
  const match={ frames:[[]], rack:rack(), ball:null, mode:'ready', knocked:0, swayTime:0 };
  movePins(match,0);
  return match;
}

function movePins(match,dt) {
  match.swayTime += dt;
  const offsets=rowSway.map(({amplitude,speed,phase})=>amplitude*Math.sin(match.swayTime*speed+phase));
  for (const pin of match.rack) {
    if (!pin.fallen) pin.x=pin.baseX+offsets[pin.row];
  }
}

export function curve(planet,power) {
  return planet.drift * (1.48 - .57 * power) / (1 + .26 * (planet.mass - 1));
}

function knock(pin, vx, vz) {
  pin.fallen = true;
  pin.vx = vx;
  pin.vz = vz;
  pin.angle = Math.atan2(vx, vz);
}

export function launch(match, { position, aim, power, planet }) {
  if (match.mode !== 'ready') return false;
  const speed = 7 + power * 14;
  match.ball = { x:position, z:startZ, vx:aim * speed, vz:-speed, gutter:false, time:0, mass:planet.mass, spin:0, curve:curve(planet,power) };
  match.mode = 'rolling';
  return true;
}

export function simulate(match, dt) {
  if (match.mode === 'ready' || match.mode === 'rolling') movePins(match,dt);
  if (match.mode !== 'rolling') return 0;
  const ball = match.ball;
  const before = match.rack.filter(pin => pin.fallen).length;
  ball.time += dt;
  if(!ball.gutter)ball.vx += ball.curve * dt;
  ball.x += ball.vx * dt;
  ball.z += ball.vz * dt;
  ball.spin += -ball.vz * dt / .37;
  if (!ball.gutter && Math.abs(ball.x) > laneHalf - .28) {
    ball.gutter = true;
    ball.x = Math.sign(ball.x) * (laneHalf + .20);
    ball.vx = 0;
  }
  for (const pin of match.rack) {
    if (pin.fallen || ball.gutter || ball.z < -13.4) continue;
    const dx = pin.x - ball.x;
    const dz = pin.z - ball.z;
    if (Math.hypot(dx,dz) >= .56) continue;
    knock(pin, dx * 8 + ball.vx * .55, ball.vz * .44 * ball.mass);
    ball.vx -= dx * 2.2;
    ball.vz *= .86 + .05 * ball.mass;
  }
  for (const pin of match.rack) {
    if (!pin.fallen) continue;
    pin.tilt = Math.min(Math.PI / 2, pin.tilt + dt * 5);
    const speed = Math.hypot(pin.vx,pin.vz);
    pin.x += pin.vx * dt;
    pin.z += pin.vz * dt;
    pin.vx *= Math.exp(-dt * 2.15);
    pin.vz *= Math.exp(-dt * 2.15);
    if (speed < 1.05) continue;
    for (const neighbor of match.rack) {
      if (neighbor.fallen) continue;
      const dx = neighbor.x - pin.x;
      const dz = neighbor.z - pin.z;
      if (Math.hypot(dx,dz) < .62) knock(neighbor, pin.vx*.42 + dx*2.9, pin.vz*.57 + dz*2.9);
    }
  }
  if (ball.z < endZ || ball.time > 6) match.mode = 'settled';
  return match.rack.filter(pin=>pin.fallen).length - before;
}

export function recordRoll(match) {
  if (match.mode !== 'settled') return null;
  const frame = match.frames.at(-1);
  const fallen = match.rack.filter(pin => pin.fallen).length;
  const roll = fallen - match.knocked;
  match.knocked = fallen;
  frame.push(roll);
  const index = match.frames.length;
  const complete = index < 10
    ? frame[0] === 10 || frame.length === 2
    : frame.length === 3 || (frame.length === 2 && frame[0] + frame[1] < 10);
  let resetRack = false;
  if (complete && index === 10) {
    match.mode = 'finished';
  } else {
    if (complete) {
      match.frames.push([]);
      resetRack = true;
    } else if (index === 10 && fallen === 10) {
      resetRack = true;
    }
    if (resetRack) {
      match.rack = rack();
      match.knocked = 0;
      movePins(match,0);
    }
    match.mode = 'ready';
  }
  match.ball = null;
  return { roll, finished:match.mode === 'finished', strike:frame.length===1&&roll===10,
    spare:frame.length===2&&frame[0]!==10&&frame[0]+frame[1]===10 };
}

export function scoreFrames(frames) {
  return frames.map((frame,index) => {
    if (index===9) return frame.reduce((sum,roll)=>sum+roll,0);
    const ahead=frames.slice(index+1).flat();
    if (frame[0]===10) return 10+(ahead[0]??0)+(ahead[1]??0);
    const sum=(frame[0]??0)+(frame[1]??0);
    return sum===10 ? sum+(ahead[0]??0) : sum;
  });
}
