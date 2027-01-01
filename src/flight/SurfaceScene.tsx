import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html, Stars } from '@react-three/drei'
import * as THREE from 'three'
import type { Quality } from '../Scene'
import { ShipMesh } from './Spacecraft'
import type { FlightModel } from './model'
import { landing, landmark, rocks, terrainHeight, type SurfaceBody } from './terrain'

function surfaceTexture(body:SurfaceBody,quality:Quality){
  const size=quality==='Low'?256:512,c=document.createElement('canvas');c.width=c.height=size
  const ctx=c.getContext('2d')!,data=ctx.createImageData(size,size),base=body==='Mars'?[114,78,56]:[105,105,101]
  const hash=(x:number,y:number)=>{let v=(Math.imul(x,374761393)^Math.imul(y,668265263))>>>0;v=Math.imul(v^(v>>>13),1274126177);return((v^(v>>>16))>>>0)/4294967295}
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=(y*size+x)*4,coarse=hash(x>>5,y>>5),medium=hash(x>>2,y>>2),fine=hash(x,y)
    const ripple=Math.sin((x+y*.42)*.16)*.035,light=.73+coarse*.28+medium*.13+fine*.12+ripple
    for(let channel=0;channel<3;channel++)data.data[i+channel]=Math.min(255,base[channel]*light+(body==='Mars'&&channel===0?medium*7:0))
    data.data[i+3]=255
  }
  ctx.putImageData(data,0,0)
  const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(quality==='Low'?68:84,quality==='Low'?68:84);t.colorSpace=THREE.SRGBColorSpace;return t
}
export default function SurfaceScene({model,quality}:{model:FlightModel;quality:Quality}){
  const body=model.surface!.body,count=rocks.length
  const geometry=useMemo(()=>{const seg=quality==='Low'?80:quality==='High'?192:128,g=new THREE.PlaneGeometry(360,360,seg,seg);g.rotateX(-Math.PI/2);const p=g.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,terrainHeight(p.getX(i),p.getZ(i),body));g.computeVertexNormals();return g},[quality,body])
  const texture=useMemo(()=>surfaceTexture(body,quality),[body,quality]),instances=useRef<THREE.InstancedMesh>(null!),ship=useRef<THREE.Group>(null!)
  useEffect(()=>()=>{geometry.dispose();texture.dispose()},[geometry,texture])
  useEffect(()=>{const dummy=new THREE.Object3D();rocks.slice(0,count).forEach((r,i)=>{dummy.position.set(r.x,terrainHeight(r.x,r.z,body)+r.r*.35,r.z);dummy.scale.set(r.r,r.r*.65,r.r*.8);dummy.rotation.set(i*.7,i*2.3,i*.13);dummy.updateMatrix();instances.current.setMatrixAt(i,dummy.matrix)});instances.current.instanceMatrix.needsUpdate=true;instances.current.computeBoundingSphere()},[body,count])
  useFrame(()=>{const s=model.surface;if(!s)return;const base=terrainHeight(landing.x,32,body)+.9;ship.current.position.set(landing.x,base+(s.phase==='descending'?Math.pow(1-Math.min(1,s.timer/4),2)*70:s.phase==='ascending'?Math.pow(s.timer/4,2)*90:0),32)})
  return <>
    <color attach="background" args={[body==='Mars'?'#352a23':'#020305']}/>
    {body==='Mars'&&<fog attach="fog" args={['#574134',70,230]}/>}
    {body==='Moon'&&<Stars radius={300} depth={80} count={quality==='Low'?300:1000} factor={1} fade speed={0}/>}
    <ambientLight intensity={body==='Mars'?.42:.22}/>
    <directionalLight position={[-40,32,-20]} intensity={2.6} color={body==='Mars'?'#ffdfbf':'#f5f0df'} castShadow shadow-mapSize={[quality==='Low'?512:quality==='High'?2048:1024,quality==='Low'?512:quality==='High'?2048:1024]} shadow-camera-left={-70} shadow-camera-right={70} shadow-camera-top={70} shadow-camera-bottom={-70} shadow-camera-far={180} shadow-bias={-.0008}/>
    <mesh geometry={geometry} receiveShadow castShadow={quality!=='Low'}>{quality==='Low'?<meshLambertMaterial map={texture}/>:<meshStandardMaterial map={texture} roughness={1} bumpMap={texture} bumpScale={.06}/>}</mesh>
    <instancedMesh ref={instances} args={[undefined,undefined,count]} castShadow={quality!=='Low'} receiveShadow><icosahedronGeometry args={[1,quality==='Low'?0:quality==='High'?2:1]}/><meshStandardMaterial color={body==='Mars'?'#6e5543':'#686864'} roughness={1}/></instancedMesh>
    <group ref={ship} scale={3}><ShipMesh quality={quality} power={model.surface?.phase==='walking'?0:.65}/></group>
    {quality==='Low'&&<mesh position={[landing.x+1,terrainHeight(landing.x+1,32,body)+.04,32]} rotation={[-Math.PI/2,0,0]} scale={[1.5,1,1]}><circleGeometry args={[2.4,24]}/><meshBasicMaterial color="#171717" transparent opacity={.35} depthWrite={false}/></mesh>}
    <mesh position={[landing.x,terrainHeight(0,32,body)+.02,landing.z]} rotation={[-Math.PI/2,0,0]}><ringGeometry args={[5,5.08,64]}/><meshBasicMaterial color="#b9b3a0" transparent opacity={.3}/></mesh>
    <group position={[landmark.x,terrainHeight(0,4,body),landmark.z]}>
      <mesh position={[0,.64,0]} castShadow><cylinderGeometry args={[.15,.19,.9,12]}/><meshStandardMaterial color="#6d7777" metalness={.65} roughness={.55}/></mesh>
      {[0,2.094,4.188].map(a=><mesh key={a} position={[Math.cos(a)*.27,.31,Math.sin(a)*.27]} rotation={[Math.sin(a)*.3,0,-Math.cos(a)*.3]} castShadow><cylinderGeometry args={[.022,.03,.78,6]}/><meshStandardMaterial color="#989b96" metalness={.55} roughness={.6}/></mesh>)}
      <mesh position={[0,1.28,0]} castShadow><boxGeometry args={[.55,.27,.4]}/><meshStandardMaterial color="#313d42" metalness={.45} roughness={.45}/></mesh>
      <mesh position={[0,1.43,-.08]} rotation={[-.24,0,0]}><planeGeometry args={[.38,.12]}/><meshBasicMaterial color="#8eaeb3"/></mesh>
      <mesh position={[0,1.18,.28]}><boxGeometry args={[.48,.08,.3]}/><meshStandardMaterial color="#343b40" metalness={.55}/></mesh>
      <Html position={[0,3,0]} center zIndexRange={[8,0]} style={{pointerEvents:'none'}}><span className="destination-marker">{body==='Moon'?'CRATER RIM SURVEY':'BASALT OUTCROP SURVEY'}</span></Html>
    </group>
    {body==='Moon'&&<mesh position={[90,75,-150]}><sphereGeometry args={[7,24,16]}/><meshStandardMaterial color="#6c8091" roughness={.85}/></mesh>}
  </>
}
