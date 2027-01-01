import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Detailed, Html, Line, OrbitControls, Stars } from '@react-three/drei'
import { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import * as THREE from 'three'
import { bodies, type Body } from './data'
import { makeClouds, makeTexture } from './materials'
import { ringBands } from './flight/rings'

export type Quality = 'Low' | 'Balanced' | 'High'
type Props = { selected: number | null; onSelect: (index: number) => void; playing: boolean; speed: number; quality: Quality; labels: boolean; orbits: boolean; reset: number }
const position = (body: Body, time: number, out: THREE.Vector3) => {
  if(body.name==='Moon'){const earth=bodies[3],a=earth.phase+time*.14/Math.pow(earth.period/88,.35),m=-.635+time*.07;return out.set(Math.cos(a)*earth.orbit+Math.cos(m)*4.72,0,Math.sin(a)*earth.orbit+Math.sin(m)*4.72)}
  // Deliberately compressed periods, circular coplanar paths, arbitrary initial phases.
  const a=body.phase+time*.14/Math.pow(Math.max(body.period,88)/88,.35)
  return out.set(Math.cos(a)*body.orbit,0,Math.sin(a)*body.orbit)
}
function Planet({body,index,time,selected,onSelect,quality,labels,fixed=false}: {body: Body;index:number;time:React.RefObject<number>;selected:boolean;onSelect:()=>void;quality:Quality;labels:boolean;fixed?:boolean}) {
  const group=useRef<THREE.Group>(null!),surface=useRef<THREE.Group>(null!)
  const texture=useMemo(()=>makeTexture(body.name,body.color),[body])
  const clouds=useMemo(()=>body.name==='Earth'?makeClouds():null,[body])
  // Shared application-lifetime texture; mode switches must not dispose another scene's map.
  useFrame(()=>{
    position(body,fixed?0:time.current,group.current.position)
    surface.current.rotation.y=time.current*.25*(body.rotation<0?-1:1)/Math.pow(Math.abs(body.rotation)/24,.25)
  })
  const segments=quality==='Low'?24:quality==='High'?64:40
  return <group ref={group}>
    <group rotation={[0,0,THREE.MathUtils.degToRad(body.tilt > 90 ? body.tilt-180 : body.tilt)]}>
      <group ref={surface} onClick={e=>{e.stopPropagation();onSelect()}} onPointerOver={()=>document.body.style.cursor='pointer'} onPointerOut={()=>document.body.style.cursor='auto'}>
        <Detailed distances={[0,body.radius*12,body.radius*35]}>{[segments,24,12].map((s,i)=><mesh key={i}>
          <sphereGeometry args={[body.radius,s,s]}/>
          {index===0?<meshBasicMaterial map={texture} color="#fff0d0"/>:<meshStandardMaterial map={texture} bumpMap={['Moon','Mars','Mercury'].includes(body.name)?texture:null} bumpScale={body.radius*.008} roughness={.95} metalness={0} emissive={body.color} emissiveIntensity={.012}/>}
        </mesh>)}</Detailed>
        {clouds&&<mesh><sphereGeometry args={[body.radius*1.015,segments,segments]}/><meshStandardMaterial map={clouds} transparent opacity={.72} depthWrite={false} roughness={1}/></mesh>}
      </group>
      {body.name==='Saturn' && ringBands.map(([lo,hi],band)=><mesh key={band} rotation={[-Math.PI/2,0,0]} onClick={e=>{e.stopPropagation();onSelect()}}>
        <ringGeometry args={[body.radius*lo,body.radius*hi,quality==='Low'?96:256]}/>
        <shaderMaterial side={THREE.DoubleSide} vertexShader={'varying float r;varying vec3 p;varying vec3 center;void main(){r=length(position.xy);p=(modelMatrix*vec4(position,1.)).xyz;center=(modelMatrix*vec4(0.,0.,0.,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}'} fragmentShader={'varying float r;varying vec3 p;varying vec3 center;void main(){float grain=.74+.1*sin(r*420.)+.06*sin(r*139.)+.03*sin(r*961.);vec3 l=normalize(-p);float t=max(0.,dot(center-p,l));float shadow=smoothstep(1.45,1.62,length(p+l*t-center));vec3 color=vec3(.57,.54,.47)*grain*(.25+.75*shadow);gl_FragColor=vec4(color,1.);}'} />
      </mesh>)}
    </group>
    {index===0 && <mesh><sphereGeometry args={[body.radius*1.06,32,32]}/><shaderMaterial transparent depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.BackSide} uniforms={{glowColor:{value:new THREE.Color('#fb9c35')}}} vertexShader={'varying vec3 n; varying vec3 v; void main(){ vec4 p=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); v=normalize(-p.xyz); gl_Position=projectionMatrix*p; }'} fragmentShader={'uniform vec3 glowColor; varying vec3 n; varying vec3 v; void main(){ float a=pow(1.-abs(dot(n,v)),3.); gl_FragColor=vec4(glowColor,a*.13); }'}/></mesh>}
    {fixed && quality!=='Low' && [2,3,4,7,8].includes(index) && <mesh><sphereGeometry args={[body.radius*1.03,32,24]}/><shaderMaterial transparent depthWrite={false} blending={THREE.AdditiveBlending} uniforms={{tint:{value:new THREE.Color(body.color)}}} vertexShader={'varying vec3 n; varying vec3 v;varying float day; void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-p.xyz);vec3 w=(modelMatrix*vec4(position,1.)).xyz;day=max(.06,dot(normalize(mat3(modelMatrix)*normal),normalize(-w)));gl_Position=projectionMatrix*p;}'} fragmentShader={'uniform vec3 tint;varying vec3 n;varying vec3 v;varying float day;void main(){float rim=pow(1.-max(0.,dot(n,v)),3.);gl_FragColor=vec4(tint,rim*.28*day);}'}/></mesh>}
    {labels && <Html position={[0,body.radius+(.65),0]} center zIndexRange={[10,0]} style={{pointerEvents:'none'}}><span className={`world-label ${selected?'chosen':''}`}>{body.name}</span></Html>}
  </group>
}
export function SolarSystem({time,quality,selected,onSelect,labels,orbits,fixed=false}: {time:React.RefObject<number>;quality:Quality;selected:number|null;onSelect:(i:number)=>void;labels:boolean;orbits:boolean;fixed?:boolean}) {
  const paths=useMemo(()=>bodies.slice(1,9).map(body=>Array.from({length:193},(_,i)=>new THREE.Vector3(Math.cos(i/192*Math.PI*2)*body.orbit,0,Math.sin(i/192*Math.PI*2)*body.orbit))),[])
  return <>
    <color attach="background" args={['#03060c']}/>
    <ambientLight intensity={fixed?.28:.42}/>
    <pointLight position={[0,0,0]} intensity={145} decay={1} color="#fff1d8"/>
    <Stars radius={150} depth={90} count={quality==='Low'?900:quality==='High'?6000:2800} factor={fixed?2.4:2.5} saturation={0} fade speed={0}/>
    {orbits&&paths.map((points,i)=><Line key={i} points={points} color={selected===i+1?'#5a9dc4':'#273343'} transparent opacity={selected===i+1?.65:.48} lineWidth={selected===i+1?1.3:.7}/>)}
    {bodies.map((body,index)=><Planet key={body.name} body={body} index={index} time={time} selected={selected===index} onSelect={()=>onSelect(index)} quality={quality} labels={labels} fixed={fixed}/>)}
  </>
}
export default function Scene(props:Props) {
  const time=useRef(0), controls=useRef<OrbitControlsImpl>(null!)
  const {camera,size}=useThree()
  const mobile=size.width<650
  const transitioning=useRef(true),last=useRef(new THREE.Vector3()),target=useRef(new THREE.Vector3()),desired=useRef(new THREE.Vector3())
  const previousSelection=useRef<number|null>(null)
  useEffect(()=>{
    if(camera instanceof THREE.PerspectiveCamera){
      if(props.selected!==null)camera.setViewOffset(size.width,size.height,mobile?0:size.width*.07,mobile?size.height*(size.height<740?.26:.17):0,size.width,size.height)
      else camera.clearViewOffset()
    }
    transitioning.current=true
    previousSelection.current=props.selected
    if(props.selected!==null) position(bodies[props.selected],time.current,last.current)
    else last.current.set(0,0,0)
  },[props.selected,props.reset,camera,size.width,size.height,mobile])
  useFrame((_,delta)=>{
    if(props.playing)time.current+=Math.min(delta,.05)*props.speed
    const c=controls.current;if(!c)return
    const body=props.selected===null?null:bodies[props.selected]
    if(body)position(body,time.current,target.current);else target.current.set(0,0,0)
    if(transitioning.current){
      const distance=body?Math.max(body.radius*(mobile?12:7),mobile?8:5):(mobile?180:70)
      desired.current.copy(target.current).add(new THREE.Vector3(distance*.6,distance*.48,distance*.8))
      const alpha=1-Math.exp(-delta*3)
      camera.position.lerp(desired.current,alpha);c.target.lerp(target.current,alpha)
      if(camera.position.distanceTo(desired.current)<.06 && c.target.distanceTo(target.current)<.03)transitioning.current=false
    }else if(body && previousSelection.current===props.selected){
      const displacement=target.current.clone().sub(last.current)
      camera.position.add(displacement);c.target.add(displacement)
    }
    last.current.copy(target.current)
    c.minDistance=body?body.radius*2.8:4
    c.update()
  })
  return <>
    <SolarSystem time={time} quality={props.quality} selected={props.selected} onSelect={props.onSelect} labels={props.labels} orbits={props.orbits}/>
    <OrbitControls ref={controls} makeDefault enablePan={false} enableDamping dampingFactor={.075} maxDistance={240} maxPolarAngle={Math.PI*.94} onStart={()=>{transitioning.current=false}}/>
  </>
}
