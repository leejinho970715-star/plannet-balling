export const laneHalf = 2.5;
export const startZ = 13;
export const endZ = -18;
export const throwsPerPlanet = 2;
const separation = .78;
const rowSway = [
  { amplitude:.71, speed:1.75, phase:0 },
  { amplitude:.58, speed:1.91, phase:Math.PI },
  { amplitude:.66, speed:1.62, phase:.52 },
  { amplitude:.73, speed:1.81, phase:Math.PI + .6 },
];

export const planets = [
  ['earth','Earth',1], ['jupiter','Jupiter',1.16], ['moon','Moon',.86], ['mars','Mars',1.03],
  ['mercury','Mercury',.9], ['venus','Venus',1.01], ['neptune','Neptune',1.09], ['pluto','Pluto',.81],
  ['saturn','Saturn',1.12], ['sun','Sun',1.2],
].map(([id,name,mass],index) => ({id,name,mass,drift:[.83,-1.05,.95,-.75,.68,-.58,.80,-.91,1.04,-.81][index]}));
export const totalThrows = planets.length * throwsPerPlanet;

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
  const remaining=Object.fromEntries(planets.map(({id})=>[id,throwsPerPlanet]));
  const match={ frames:[[]], rack:rack(), ball:null, mode:'ready', knocked:0, swayTime:0, remaining, throwsLeft:totalThrows };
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
  if (match.mode !== 'ready' || !Object.hasOwn(match.remaining,planet.id) || match.remaining[planet.id] === 0) return false;
  match.remaining[planet.id] -= 1;
  match.throwsLeft -= 1;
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
  const complete = frame.length === 2;
  if (match.throwsLeft === 0) {
    match.mode = 'finished';
  } else {
    if (complete) match.frames.push([]);
    if (complete || fallen === 10) {
      match.rack = rack();
      match.knocked = 0;
      movePins(match,0);
    }
    match.mode = 'ready';
  }
  match.ball = null;
  return { roll, finished:match.mode === 'finished', strike:roll===10,
    spare:frame.length===2&&frame[0]!==10&&frame[0]+frame[1]===10 };
}

export function scoreFrames(frames) {
  return frames.map(frame=>frame.reduce((sum,roll)=>sum+roll,0));
}
