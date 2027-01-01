import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { Quality } from '../Scene'
import type { FlightModel } from './model'

function hullGeometry(){
  const shape=new THREE.Shape();shape.moveTo(0,-.76)
  for(const [x,z] of [[-.17,-.48],[-.25,-.1],[-.28,.36],[-.18,.53],[.18,.53],[.28,.36],[.25,-.1],[.17,-.48],[0,-.76]])shape.lineTo(x,z)
  const g=new THREE.ExtrudeGeometry(shape,{depth:.16,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.025,bevelThickness:.025});g.rotateX(Math.PI/2);g.translate(0,.08,0);return g
}
export function ShipMesh({quality='Balanced',power=0}:{quality?:Quality;power?:number}){
  const hull=useMemo(hullGeometry,[])
  useEffect(()=>()=>hull.dispose(),[hull])
  const vents=quality==='Low'?4:9
  return <group>
    <mesh geometry={hull} castShadow receiveShadow><meshStandardMaterial color="#727b80" metalness={.82} roughness={.34}/></mesh>
    <mesh position={[0,.145,-.22]} scale={[.14,.085,.27]}><sphereGeometry args={[1,20,12]}/><meshPhysicalMaterial color="#152831" metalness={.65} roughness={.14} clearcoat={1}/></mesh>
    <mesh position={[0,.205,-.18]}><boxGeometry args={[.012,.015,.47]}/><meshStandardMaterial color="#a3a7a5" metalness={.8}/></mesh>
    {[-1,1].map(side=><group key={side}>
      <mesh position={[side*.34,-.025,.12]} rotation={[0,side*.18,0]} castShadow><boxGeometry args={[.34,.055,.56]}/><meshStandardMaterial color="#4a5358" metalness={.75} roughness={.48}/></mesh>
      <mesh position={[side*.18,.1,.23]} castShadow><boxGeometry args={[.11,.08,.32]}/><meshStandardMaterial color="#a0a5a4" metalness={.6} roughness={.55}/></mesh>
      <mesh position={[side*.34,.025,.16]} rotation={[Math.PI/2,0,0]} castShadow><cylinderGeometry args={[.105,.12,.52,quality==='Low'?12:24]}/><meshStandardMaterial color="#292e31" metalness={.9} roughness={.38}/></mesh>
      {[.22,.32,.43].map(z=><mesh key={z} position={[side*.34,.025,z]}><torusGeometry args={[.109,.012,6,20]}/><meshStandardMaterial color="#a6aaa6" metalness={.9} roughness={.32}/></mesh>)}
      <mesh position={[side*.34,.025,.44]}><circleGeometry args={[.087,20]}/><meshBasicMaterial color={power>.5?'#d1e5ef':'#5b849c'} toneMapped={false}/></mesh>
      <mesh position={[side*.34,.025,.44+.24*(.2+power)]} rotation={[Math.PI/2,0,0]} scale={[1,.2+power,1]}><coneGeometry args={[.075,.48,12]}/><meshBasicMaterial color="#91c2db" transparent opacity={.32} blending={THREE.AdditiveBlending} depthWrite={false}/></mesh>
      <mesh position={[side*.49,.025,-.02]}><sphereGeometry args={[.018,8,6]}/><meshBasicMaterial color={side<0?'#bb5f4d':'#86b4a7'} toneMapped={false}/></mesh>
      <mesh position={[side*.17,.13,.4]} rotation={[0,0,side*.2]} castShadow><boxGeometry args={[.035,.25,.2]}/><meshStandardMaterial color="#626a70" metalness={.7}/></mesh>
      {Array.from({length:vents},(_,i)=><mesh key={i} position={[side*.17,.146,.11+i*.026]}><boxGeometry args={[.07,.005,.008]}/><meshStandardMaterial color="#141a1e" roughness={.9}/></mesh>)}
      {[-.35,-.1,.3].map(z=><mesh key={z} position={[side*.22,.092,z]} rotation={[0,side*.1,0]}><boxGeometry args={[.018,.005,.15]}/><meshStandardMaterial color="#262f35" metalness={.7}/></mesh>)}
      <mesh position={[side*.22,-.17,.24]} rotation={[0,0,-side*.28]} castShadow><cylinderGeometry args={[.014,.014,.23,6]}/><meshStandardMaterial color="#6c7477" metalness={.8}/></mesh>
      <mesh position={[side*.25,-.28,.24]} castShadow><boxGeometry args={[.12,.025,.12]}/><meshStandardMaterial color="#252b2d" roughness={.8}/></mesh>
    </group>)}
    <mesh position={[0,.08,.48]}><boxGeometry args={[.12,.035,.13]}/><meshStandardMaterial color="#a49c82" metalness={.55} roughness={.6}/></mesh>
  </group>
}
export default function Spacecraft({model,quality}:{model:FlightModel;quality:Quality}){
  const group=useRef<THREE.Group>(null!)
  useFrame(({camera})=>{group.current.position.copy(model.position);group.current.quaternion.copy(model.orientation);group.current.visible=!model.surface&&model.camera==='chase'&&camera.position.distanceTo(model.position)>.9})
  return <group ref={group}><ShipMesh quality={quality} power={model.warp?2:model.boosted?1.6:model.throttle*(1+Math.sin(model.simulationTime*32)*.04)}/></group>
}
