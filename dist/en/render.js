import * as THREE from '../vendor/three.module.js';
import { curve, laneHalf, planets, startZ } from './rules.mjs?v=twenty';

function predictedX(setup, distance) {
  const time=distance/(7+setup.power*14);
  return setup.position+setup.aim*distance+.5*curve(setup.planet,setup.power)*time**2;
}

export function createRenderer(host, images) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, .1, 115);
  const renderer = new THREE.WebGLRenderer({ alpha:true, antialias:true, powerPreference:'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));
  renderer.domElement.setAttribute('aria-hidden','true');
  host.append(renderer.domElement);
  camera.position.set(0,3.35,18.7);
  camera.lookAt(0,.25,-6);

  function panel(w,h,d,x,y,z,color) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshBasicMaterial({color}));
    mesh.position.set(x,y,z);
    scene.add(mesh);
    return mesh;
  }
  panel(laneHalf*2,.13,35,0,-.1,-.5,0x25264e);
  panel(laneHalf*2,.012,7.7,0,-.026,-12.9,0x30345c);
  for (const side of [-1,1]) {
    panel(.39,.1,35,side*(laneHalf+.13),-.17,-.5,0x151a38);
    panel(.045,.047,35,side*(laneHalf+.34),-.09,-.5,side===1?0x8f8aff:0x6ce5ff);
    for (let i=0;i<13;i+=1) panel(.105,.029,.53,side*(laneHalf-.22),-.02,15-i*2.45,0x445582);
  }
  panel(laneHalf*2,.025,.043,0,-.025,9.15,0xa6cbed);
  for (const x of [-1.4,-.94,-.47,0,.47,.94,1.4]) panel(.055,.009,.28,x,-.018,6,0x9cb9e3);

  function material(image) {
    const map = new THREE.Texture(image);
    map.colorSpace = THREE.SRGBColorSpace;
    map.needsUpdate = true;
    return new THREE.MeshBasicMaterial({map,transparent:true,alphaTest:.08,depthWrite:false,side:THREE.DoubleSide});
  }
  const rock = material(images.pin);
  const pinGeometry = new THREE.PlaneGeometry(.73,1.29);
  const standing = Array.from({length:10},()=>{
    const pivot = new THREE.Group();
    const pin = new THREE.Mesh(pinGeometry,rock);
    pin.position.y = .638;
    pivot.add(pin);
    scene.add(pivot);
    return pivot;
  });
  const tiltAxis=new THREE.Vector3();
  const surfaces = Object.fromEntries(planets.map(({id})=>[id,material(images[id])]));
  const ball = new THREE.Mesh(new THREE.PlaneGeometry(1,1),surfaces.earth);
  scene.add(ball);
  const guide = new THREE.Group();
  for (let i=0;i<18;i+=1) {
    const dot = panel(.069,.012,.19,0,.01,0,0xaeecff);
    guide.add(dot);
  }
  scene.add(guide);
  let w=0,h=0;
  return {
    draw(match, setup) {
      const width=host.clientWidth,height=host.clientHeight;
      if (!width||!height) return;
      if (width!==w||height!==h) {
        w=width;h=height;
        camera.aspect=w/h;
        camera.fov=camera.aspect < 1.2 ? 49 : camera.aspect >= 1.9 ? 39 : 42;
        camera.updateProjectionMatrix();
        renderer.setSize(w,h,false);
      }
      for (const [i,pin] of match.rack.entries()) {
        const mesh=standing[i];
        mesh.position.set(pin.x,.035,pin.z);
        mesh.rotation.set(0,0,0);
        mesh.rotateOnWorldAxis(tiltAxis.set(Math.cos(pin.angle),0,-Math.sin(pin.angle)),pin.tilt);
      }
      const rolling=match.ball;
      const x=rolling?.x??setup.position,z=rolling?.z??startZ;
      ball.material=surfaces[setup.planet.id];
      const scale=setup.planet.id==='saturn'?1.36:1;
      ball.scale.setScalar(scale);
      ball.position.set(x,rolling?.gutter?.22:.39,z);
      ball.rotation.set(0,0,rolling?(rolling.spin*.64):0);
      ball.visible=match.mode!=='finished';
      guide.visible=match.mode==='ready';
      for (const [i,dot] of guide.children.entries()) {
        const delta=i*1.18+.74;
        dot.position.set(predictedX(setup,delta), .012,z-delta);
        dot.visible=Math.abs(dot.position.x)<laneHalf;
      }
      renderer.render(scene,camera);
    },
  };
}

export function createFallback(host, images) {
  const canvas=document.createElement('canvas');
  canvas.setAttribute('aria-hidden','true');
  host.append(canvas);
  const ctx=canvas.getContext('2d');
  function projection(x,z) {
    const depth=(z+18)/35;
    const laneWidth=Math.min(canvas.width,canvas.height*1.55);
    return {x:canvas.width*.5+laneWidth*x*(.033+depth*.104),y:canvas.height*(.40+depth*.53),scale:laneWidth*(.060+depth*.117)};
  }
  function model(image,x,z,size,angle=0) {
    const p=projection(x,z),w=p.scale*size;
    ctx.save();
    ctx.translate(p.x,p.y);
    ctx.rotate(angle);
    ctx.drawImage(image,-w/2,-w,w,w);
    ctx.restore();
  }
  return { draw(match,setup) {
    const w=host.clientWidth,h=host.clientHeight;
    if (!w||!h) return;
    if (canvas.width!==w||canvas.height!==h) {canvas.width=w;canvas.height=h;}
    ctx.clearRect(0,0,w,h);
    ctx.beginPath();
    for (const [i,[x,z]] of [[-laneHalf,-18],[laneHalf,-18],[laneHalf,17],[-laneHalf,17]].entries()) {
      const p=projection(x,z);
      if(i===0)ctx.moveTo(p.x,p.y);else ctx.lineTo(p.x,p.y);
    }
    ctx.closePath();ctx.fillStyle='#28294f';ctx.fill();ctx.strokeStyle='#85dfff';ctx.stroke();
    if (match.mode==='ready') {
      ctx.fillStyle='#9eeeff';
      for(let i=1;i<19;i+=1){
        const distance=i*1.18;
        const x=predictedX(setup,distance);
        const dot=projection(x,startZ-distance);
        if(Math.abs(x)<laneHalf)ctx.fillRect(dot.x-1,dot.y-1,3,3);
      }
    }
    const pins=[...match.rack].sort((a,b)=>a.z-b.z);
    for(const pin of pins) model(images.pin,pin.x,pin.z,1.48,pin.tilt*Math.cos(pin.angle));
    if(match.mode!=='finished') model(images[setup.planet.id],match.ball?.x??setup.position,match.ball?.z??startZ,setup.planet.id==='saturn'?1.04:.77);
  }};
}
