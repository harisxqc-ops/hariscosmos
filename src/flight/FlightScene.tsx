import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import { SolarSystem, type Quality } from '../Scene'
import { bodies } from '../data'
import { centers, type FlightInput, FlightModel, type FlightSnapshot } from './model'

function Wayfarer({model}:{model:FlightModel}) {
  const ship=useRef<THREE.Group>(null!),hull=useRef<THREE.Group>(null!),exhaust=useRef<THREE.Group>(null!)
  useFrame(({camera})=>{
    ship.current.position.copy(model.position);ship.current.quaternion.copy(model.orientation)
    hull.current.visible=model.camera==='chase'&&camera.position.distanceTo(model.position)>.8
    const power=model.warp?3:model.boosted?2.2:.2+model.throttle
    exhaust.current.scale.z=power*(1+Math.sin(model.simulationTime*40)*.06)
    exhaust.current.visible=model.camera==='chase'
  })
  return <group ref={ship}>
    <group ref={hull}>
      <mesh rotation={[-Math.PI/2,0,Math.PI/4]} scale={[.65,1,.4]}><coneGeometry args={[.38,1,4]}/><meshStandardMaterial color="#a5b7ca" metalness={.7} roughness={.38}/></mesh>
      <mesh position={[0,.11,-.12]} scale={[.13,.09,.24]}><sphereGeometry args={[1,12,8]}/><meshStandardMaterial color="#132a3e" metalness={.85} roughness={.2} emissive="#326586" emissiveIntensity={.4}/></mesh>
      {[-1,1].map(side=><group key={side}>
        <mesh position={[side*.3,-.015,.12]} rotation={[0,0,side*.1]} scale={[.45,.035,.32]}><boxGeometry/><meshStandardMaterial color="#51677d" metalness={.65} roughness={.45}/></mesh>
        <mesh position={[side*.27,0,.27]} rotation={[Math.PI/2,0,0]}><cylinderGeometry args={[.085,.1,.3,12]}/><meshStandardMaterial color="#273344" metalness={.8}/></mesh>
        <mesh position={[side*.27,0,.425]}><circleGeometry args={[.067,12]}/><meshBasicMaterial color="#a9f4ff" side={THREE.DoubleSide}/></mesh>
        <mesh position={[side*.48,0,.1]}><sphereGeometry args={[.025,8,6]}/><meshBasicMaterial color={side===1?'#70e4da':'#f5a382'}/></mesh>
        <mesh position={[side*.14,.13,.26]} rotation={[0,0,side*.3]}><boxGeometry args={[.035,.23,.18]}/><meshStandardMaterial color="#829cb3" metalness={.6}/></mesh>
      </group>)}
    </group>
    <group ref={exhaust} position={[0,0,.43]}>
      {[-1,1].map(side=><group key={side} position={[side*.27,0,0]}>
        <mesh position={[0,0,.24]} rotation={[Math.PI/2,0,0]}><coneGeometry args={[.065,.5,10]}/><meshBasicMaterial color="#9deeff" transparent opacity={.7} blending={THREE.AdditiveBlending} depthWrite={false}/></mesh>
        <mesh position={[0,0,.65]} rotation={[Math.PI/2,0,0]}><coneGeometry args={[.035,1.2,8]}/><meshBasicMaterial color="#3d8fff" transparent opacity={.22} blending={THREE.AdditiveBlending} depthWrite={false}/></mesh>
      </group>)}
    </group>
    <pointLight position={[0,0,.55]} intensity={.8} distance={2} color="#65baff"/>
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
  useEffect(()=>{
    if(camera instanceof THREE.PerspectiveCamera){camera.clearViewOffset();camera.fov=64;camera.updateProjectionMatrix()}
    const offset=new THREE.Vector3(0,.6,2.6).applyQuaternion(model.orientation)
    camera.position.copy(model.position).add(offset);camera.quaternion.copy(model.orientation)
    const element=gl.domElement
    let pointer=-1,lastX=0,lastY=0
    const down=(e:PointerEvent)=>{if(e.button!==0)return;pointer=e.pointerId;lastX=e.clientX;lastY=e.clientY;element.setPointerCapture(pointer);element.focus()}
    const move=(e:PointerEvent)=>{if(e.pointerId!==pointer)return;input.lookX+=(e.clientX-lastX)*.003;input.lookY+=(e.clientY-lastY)*.003;lastX=e.clientX;lastY=e.clientY}
    const end=()=>{pointer=-1}
    element.tabIndex=0; element.setAttribute('aria-label','Flight viewport. Drag to steer; W and S adjust throttle.');element.addEventListener('pointerdown',down);element.addEventListener('pointermove',move);element.addEventListener('pointerup',end);element.addEventListener('pointercancel',end);element.addEventListener('lostpointercapture',end)
    return()=>{element.removeEventListener('pointerdown',down);element.removeEventListener('pointermove',move);element.removeEventListener('pointerup',end);element.removeEventListener('pointercancel',end);element.removeEventListener('lostpointercapture',end)}
  },[camera,gl,input,model])
  useFrame((_,delta)=>{
    const dt=Math.min(delta,.05)
    model.update(dt,input);time.current=model.simulationTime
    const cockpit=model.camera==='cockpit'
    cameraPosition.current.set(0,cockpit?.13:.65,cockpit?-.21:2.8).applyQuaternion(model.orientation).add(model.position)
    cameraTarget.current.set(0,cockpit?.13:.12,-5).applyQuaternion(model.orientation).add(model.position)
    camera.position.lerp(cameraPosition.current,1-Math.exp(-dt*(model.warp?9:7)))
    lookMatrix.current.lookAt(camera.position,cameraTarget.current,new THREE.Vector3(0,1,0))
    cameraRotation.current.setFromRotationMatrix(lookMatrix.current)
    camera.quaternion.slerp(cameraRotation.current,1-Math.exp(-dt*8))
    // The camera has its own smaller collision volume, preventing a chase view from entering a planet.
    for(let i=0;i<centers.length;i++){
      const offset=camera.position.clone().sub(centers[i]),radius=bodies[i].radius*(i===6?2.3:1.05)+.12
      if(offset.length()<radius){if(offset.lengthSq()<.001)offset.set(0,1,0);camera.position.copy(centers[i]).add(offset.setLength(radius))}
    }
    marker.current.position.copy(centers[model.destination])
    report.current+=delta
    if(report.current>.08){onSnapshot(model.snapshot());report.current=0}
  },-1)
  return <>
    <SolarSystem time={time} quality={quality} selected={null} onSelect={i=>model.select(i)} labels={false} orbits fixed/>
    <directionalLight position={[15,20,10]} intensity={.65} color="#9bc6ef"/>
    <Wayfarer model={model}/>
    <WarpStreaks model={model} quality={quality}/>
    <group ref={marker}><Html position={[0,bodies[model.destination].radius+.8,0]} center zIndexRange={[8,0]} style={{pointerEvents:'none'}}><span className="destination-marker">◇ {bodies[model.destination].name.toUpperCase()}</span></Html></group>
  </>
}
