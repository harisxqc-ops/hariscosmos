import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import { SolarSystem, type Quality } from '../Scene'
import { bodies } from '../data'
import { centers, clearInput, type FlightInput, FlightModel, type FlightSnapshot } from './model'
import Spacecraft from './Spacecraft'
import SurfaceScene from './SurfaceScene'
import { gapRadius, protectRings, ringWorld } from './rings'
import { landing, terrainHeight } from './terrain'

function CockpitInterior({model}:{model:FlightModel}){
  const group=useRef<THREE.Group>(null!),screen=useMemo(()=>{const canvas=document.createElement('canvas');canvas.width=512;canvas.height=256;return{canvas,texture:new THREE.CanvasTexture(canvas)}},[])
  const last=useRef(0)
  useEffect(()=>()=>screen.texture.dispose(),[screen])
  useFrame(({camera},dt)=>{
    group.current.visible=model.camera==='cockpit'&&!model.surface;group.current.position.copy(camera.position);group.current.quaternion.copy(camera.quaternion)
    last.current+=dt;if(last.current<.15)return;last.current=0
    const ctx=screen.canvas.getContext('2d')!,s=model.snapshot();ctx.fillStyle='#091218';ctx.fillRect(0,0,512,256);ctx.strokeStyle='#45616b';ctx.strokeRect(8,8,496,240);ctx.fillStyle='#aabfbf';ctx.font='18px monospace';ctx.fillText('WAYFARER  /  FLIGHT SYSTEMS',22,35);ctx.font='38px monospace';ctx.fillText(`${s.speed.toFixed(1)} u/s`,22,93);ctx.font='18px monospace';ctx.fillText(`THRUST ${Math.round(s.throttle*100)}%`,22,135);ctx.fillText(`RANGE ${s.distance.toFixed(1)} u`,22,170);ctx.fillText(s.assist?'ORBIT ASSIST':s.paused?'PAUSED':'MANUAL FLIGHT',22,215);ctx.strokeStyle='#9bb1b3';ctx.beginPath();ctx.arc(385,125,65,0,Math.PI*2);ctx.moveTo(325,125);ctx.lineTo(445,125);ctx.moveTo(385,65);ctx.lineTo(385,185);ctx.stroke();screen.texture.needsUpdate=true
  })
  return <group ref={group}>
    <mesh position={[0,-.31,-.64]} rotation={[-.35,0,0]}><boxGeometry args={[.95,.25,.12]}/><meshStandardMaterial color="#1a2023" metalness={.7} roughness={.55}/></mesh>
    <mesh position={[0,-.245,-.566]} rotation={[-.35,0,0]}><planeGeometry args={[.48,.24]}/><meshBasicMaterial map={screen.texture} toneMapped={false}/></mesh>
    {[-1,1].map(side=><group key={side}><mesh position={[side*.45,.04,-.65]} rotation={[0,0,side*.23]}><boxGeometry args={[.026,.84,.04]}/><meshStandardMaterial color="#343b3f" metalness={.8} roughness={.4}/></mesh><mesh position={[side*.32,-.29,-.51]}><boxGeometry args={[.12,.06,.08]}/><meshStandardMaterial color="#43484a" metalness={.5}/></mesh></group>)}
    <mesh position={[0,.42,-.68]}><boxGeometry args={[1,.04,.06]}/><meshStandardMaterial color="#30383e" metalness={.6}/></mesh>
    <pointLight intensity={.3} distance={1} color="#b7cbd4"/>
  </group>
}

function WarpStreaks({model,quality}:{model:FlightModel;quality:Quality}) {
  const group=useRef<THREE.Group>(null!)
  const lines=useMemo(()=>{
    const points:number[]=[];const count=quality==='Low'?28:100
    for(let i=0;i<count;i++){
      const angle=i*2.39996,r=2+(i%17)*.38,z=-4-(i%11)*2.3
      points.push(Math.cos(angle)*r,Math.sin(angle)*r,z,Math.cos(angle)*r,Math.sin(angle)*r,z+1.5+(i%4))
    }
    return new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(points,3))
  },[quality])
  useEffect(()=>()=>lines.dispose(),[lines])
  const reduced=useMemo(()=>matchMedia('(prefers-reduced-motion: reduce)').matches,[])
  useFrame(({camera})=>{
    group.current.visible=!!model.warp&&!reduced
    group.current.position.copy(camera.position);group.current.quaternion.copy(camera.quaternion)
    group.current.translateZ((model.simulationTime*16)%3)
  })
  return <group ref={group}><lineSegments geometry={lines}><lineBasicMaterial color="#8acfff" transparent opacity={.65} depthTest={false} blending={THREE.AdditiveBlending}/></lineSegments></group>
}
export default function FlightScene({model,input,quality,onSnapshot}:{model:FlightModel;input:FlightInput;quality:Quality;onSnapshot:(s:FlightSnapshot)=>void}) {
  const {camera,gl}=useThree(),time=useRef(0),report=useRef(0)
  const cameraTarget=useRef(new THREE.Vector3()),cameraPosition=useRef(new THREE.Vector3()),lookMatrix=useRef(new THREE.Matrix4()),cameraRotation=useRef(new THREE.Quaternion())
  const marker=useRef<THREE.Group>(null!)
  const wasSurface=useRef(false),metrics=useRef({time:0,frames:0})
  const reducedMotion=useMemo(()=>matchMedia('(prefers-reduced-motion: reduce)').matches,[])
  useEffect(()=>{
    if(camera instanceof THREE.PerspectiveCamera){camera.clearViewOffset();camera.fov=64;camera.updateProjectionMatrix()}
    const offset=new THREE.Vector3(0,.6,2.6).applyQuaternion(model.orientation)
    camera.position.copy(model.position).add(offset);camera.quaternion.copy(model.orientation)
    const element=gl.domElement
    let pointer=-1,lastX=0,lastY=0,epoch=0
    const down=(e:PointerEvent)=>{if(e.button!==0||model.paused)return;pointer=e.pointerId;epoch=input.epoch;lastX=e.clientX;lastY=e.clientY;element.setPointerCapture(pointer);element.focus()}
    const move=(e:PointerEvent)=>{if(e.pointerId!==pointer||epoch!==input.epoch||model.paused){pointer=-1;return}input.lookX+=(e.clientX-lastX)*.003;input.lookY+=(e.clientY-lastY)*.003;lastX=e.clientX;lastY=e.clientY}
    const end=()=>{pointer=-1}
    const cancel=()=>{end();clearInput(input);model.neutralize()}
    element.tabIndex=0; element.setAttribute('aria-label','Flight viewport. Drag to steer; W and S adjust throttle.');element.addEventListener('pointerdown',down);element.addEventListener('pointermove',move);element.addEventListener('pointerup',end);element.addEventListener('pointercancel',cancel);element.addEventListener('lostpointercapture',end)
    return()=>{element.removeEventListener('pointerdown',down);element.removeEventListener('pointermove',move);element.removeEventListener('pointerup',end);element.removeEventListener('pointercancel',cancel);element.removeEventListener('lostpointercapture',end)}
  },[camera,gl,input,model])
  useFrame((_,delta)=>{
    const dt=Math.min(delta,.25)
    for(let elapsed=0;elapsed<dt;elapsed+=.025)model.update(Math.min(.025,dt-elapsed),input)
    time.current=model.simulationTime
    metrics.current.time+=delta;metrics.current.frames++;if(metrics.current.time>=1){gl.domElement.dataset.fps=(metrics.current.frames/metrics.current.time).toFixed(1);gl.domElement.dataset.calls=String(gl.info.render.calls);gl.domElement.dataset.triangles=String(gl.info.render.triangles);metrics.current={time:0,frames:0}}
    const cockpit=model.camera==='cockpit'
    const s=model.surface
    if(camera instanceof THREE.PerspectiveCamera){const targetFov=reducedMotion?64:model.warp?72:model.assist?58:s?.phase==='descending'?68:s?.phase==='ascending'?70:64;camera.fov=THREE.MathUtils.damp(camera.fov,targetFov,3,dt);camera.updateProjectionMatrix()}
    if(s){
      if(s.phase==='walking'){cameraPosition.current.copy(s.position);cameraTarget.current.copy(s.position).add(new THREE.Vector3(-Math.sin(s.yaw)*Math.cos(s.pitch),Math.sin(s.pitch),-Math.cos(s.yaw)*Math.cos(s.pitch)).multiplyScalar(10))}
      else{const height=terrainHeight(landing.x,32,s.body)+.9+(s.phase==='descending'?Math.pow(1-Math.min(1,s.timer/4),2)*70:Math.pow(s.timer/4,2)*90);cameraPosition.current.set(landing.x+7,height+5,42);cameraTarget.current.set(landing.x,height,32)}
    }else{
      const chaseDistance=reducedMotion?2.8:model.warp?3.55:model.assist?2.55:2.8+Math.min(.35,model.throttle*.35)
      cameraPosition.current.set(0,cockpit?.13:.65,cockpit?-.21:chaseDistance).applyQuaternion(model.orientation).add(model.position)
      cameraTarget.current.set(0,cockpit?.13:.12,-5).applyQuaternion(model.orientation).add(model.position)
    }
    if(!!s!==wasSurface.current){camera.position.copy(cameraPosition.current);wasSurface.current=!!s}
    const beforeCamera=camera.position.clone()
    camera.position.lerp(cameraPosition.current,1-Math.exp(-dt*(model.warp?9:7)))
    lookMatrix.current.lookAt(camera.position,cameraTarget.current,new THREE.Vector3(0,1,0))
    cameraRotation.current.setFromRotationMatrix(lookMatrix.current)
    camera.quaternion.slerp(cameraRotation.current,1-Math.exp(-dt*8))
    // The camera has its own smaller collision volume, preventing a chase view from entering a planet.
    if(!s)for(let i=0;i<centers.length;i++){
      const offset=camera.position.clone().sub(centers[i]),radius=bodies[i].radius*1.05+.12
      if(offset.length()<radius){if(offset.lengthSq()<.001)offset.set(0,1,0);camera.position.copy(centers[i]).add(offset.setLength(radius))}
    }
    if(!s)camera.position.copy(protectRings(beforeCamera,camera.position,centers[6],new THREE.Vector3(),.12).position)
    if(s)camera.position.y=Math.max(camera.position.y,terrainHeight(camera.position.x,camera.position.z,s.body)+.35)
    if(marker.current)marker.current.position.copy(centers[model.destination])
    report.current+=delta
    if(report.current>.08){onSnapshot(model.snapshot());report.current=0}
  },-1)
  return <>
    {model.surface?<SurfaceScene model={model} quality={quality}/>:<>
      <SolarSystem time={time} quality={quality} selected={null} onSelect={i=>model.select(i)} labels={false} orbits fixed/>
      <directionalLight position={[15,20,10]} intensity={.45} color="#bdc7cc"/>
      <Spacecraft model={model} quality={quality}/><WarpStreaks model={model} quality={quality}/>
      <group ref={marker}><Html position={[0,bodies[model.destination].radius+.8,0]} center zIndexRange={[8,0]} style={{pointerEvents:'none'}}><span className="destination-marker">◇ {bodies[model.destination].name.toUpperCase()}</span></Html></group>
      {model.expedition==='rings'&&[3,-1.6].map((y,i)=><mesh key={y} position={ringWorld(new THREE.Vector3(gapRadius,y,0),centers[6])} rotation={[-Math.PI/2,0,.466]}><torusGeometry args={[.2,.015,6,24]}/><meshBasicMaterial color={i?'#b8c4a1':'#aec8d3'}/></mesh>)}
    </>}
    <CockpitInterior model={model}/>
  </>
}
