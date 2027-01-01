import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html, Stars } from '@react-three/drei'
import * as THREE from 'three'
import type { Quality } from '../Scene'
import { ShipMesh } from './Spacecraft'
import type { FlightModel } from './model'
import { landing, landmark, rocks, terrainHeight, type SurfaceBody } from './terrain'

function surfaceTexture(body:SurfaceBody){const c=document.createElement('canvas');c.width=c.height=256;const ctx=c.getContext('2d')!,data=ctx.createImageData(256,256);let seed=731;for(let i=0;i<data.data.length;i+=4){seed=(seed*1664525+1013904223)>>>0;const n=seed/4294967296,base=body==='Mars'?[120,81,57]:[103,102,98];for(let j=0;j<3;j++)data.data[i+j]=base[j]*(.7+n*.5);data.data[i+3]=255}ctx.putImageData(data,0,0);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(90,90);t.colorSpace=THREE.SRGBColorSpace;return t}
export default function SurfaceScene({model,quality}:{model:FlightModel;quality:Quality}){
  const body=model.surface!.body,count=rocks.length
  const geometry=useMemo(()=>{const seg=quality==='Low'?80:quality==='High'?192:128,g=new THREE.PlaneGeometry(360,360,seg,seg);g.rotateX(-Math.PI/2);const p=g.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,terrainHeight(p.getX(i),p.getZ(i),body));g.computeVertexNormals();return g},[quality,body])
  const texture=useMemo(()=>surfaceTexture(body),[body]),instances=useRef<THREE.InstancedMesh>(null!),ship=useRef<THREE.Group>(null!)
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
      <mesh position={[0,1,0]} castShadow><cylinderGeometry args={[.045,.045,2,8]}/><meshStandardMaterial color="#a5a59e" metalness={.7}/></mesh>
      <mesh position={[0,2,0]}><sphereGeometry args={[.1,8,6]}/><meshBasicMaterial color="#c1d7cb"/></mesh>
      <Html position={[0,3,0]} center zIndexRange={[8,0]} style={{pointerEvents:'none'}}><span className="destination-marker">{body==='Moon'?'CRATER RIM SURVEY':'BASALT OUTCROP SURVEY'}</span></Html>
    </group>
    {body==='Moon'&&<mesh position={[90,75,-150]}><sphereGeometry args={[7,24,16]}/><meshStandardMaterial color="#6c8091" roughness={.85}/></mesh>}
  </>
}
