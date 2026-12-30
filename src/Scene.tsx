import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Html, Line, OrbitControls, Stars } from '@react-three/drei'
import { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import * as THREE from 'three'
import { bodies, type Body } from './data'
import { makeTexture } from './materials'

export type Quality = 'Low' | 'Balanced' | 'High'
type Props = { selected: number | null; onSelect: (index: number) => void; playing: boolean; speed: number; quality: Quality; labels: boolean; orbits: boolean; reset: number }
const position = (body: Body, time: number, out: THREE.Vector3) => {
  // Deliberately compressed periods, circular coplanar paths, arbitrary initial phases.
  const a=body.phase+time*.14/Math.pow(Math.max(body.period,88)/88,.35)
  return out.set(Math.cos(a)*body.orbit,0,Math.sin(a)*body.orbit)
}
function Planet({body,index,time,selected,onSelect,quality,labels,fixed=false}: {body: Body;index:number;time:React.RefObject<number>;selected:boolean;onSelect:()=>void;quality:Quality;labels:boolean;fixed?:boolean}) {
  const group=useRef<THREE.Group>(null!),surface=useRef<THREE.Mesh>(null!)
  const texture=useMemo(()=>makeTexture(body.name,body.color),[body])
  // Shared application-lifetime texture; mode switches must not dispose another scene's map.
  useFrame(()=>{
    position(body,fixed?0:time.current,group.current.position)
    surface.current.rotation.y=time.current*.25*(body.rotation<0?-1:1)/Math.pow(Math.abs(body.rotation)/24,.25)
  })
  const segments=quality==='Low'?24:quality==='High'?64:40
  return <group ref={group}>
    <group rotation={[0,0,THREE.MathUtils.degToRad(body.tilt > 90 ? body.tilt-180 : body.tilt)]}>
      <mesh ref={surface} onClick={e=>{e.stopPropagation();onSelect()}} onPointerOver={()=>document.body.style.cursor='pointer'} onPointerOut={()=>document.body.style.cursor='auto'}>
        <sphereGeometry args={[body.radius,segments,segments]}/>
        {index===0 ? <meshBasicMaterial map={texture} color="#ffcc83"/> : <meshStandardMaterial map={texture} roughness={.94} metalness={0} emissive={body.color} emissiveIntensity={.035}/>}
      </mesh>
      {body.name==='Saturn' && [0,1,2].map((band)=><mesh key={band} rotation={[-Math.PI/2,0,0]} onClick={e=>{e.stopPropagation();onSelect()}}>
        <ringGeometry args={[body.radius*(1.4+band*.29),body.radius*(1.65+band*.29),quality==='Low'?64:160]}/>
        <meshStandardMaterial color={['#8f826c','#d3c4a3','#a7997e'][band]} side={THREE.DoubleSide} transparent opacity={.8} roughness={1}/>
      </mesh>)}
    </group>
    {index===0 && <mesh><sphereGeometry args={[body.radius*1.18,32,32]}/><shaderMaterial transparent depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.BackSide} uniforms={{glowColor:{value:new THREE.Color('#fb9c35')}}} vertexShader={'varying vec3 n; varying vec3 v; void main(){ vec4 p=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); v=normalize(-p.xyz); gl_Position=projectionMatrix*p; }'} fragmentShader={'uniform vec3 glowColor; varying vec3 n; varying vec3 v; void main(){ float a=pow(1.-abs(dot(n,v)),3.); gl_FragColor=vec4(glowColor,a*.55); }'}/></mesh>}
    {fixed && quality!=='Low' && [2,3,7,8].includes(index) && <mesh><sphereGeometry args={[body.radius*1.035,32,24]}/><shaderMaterial transparent depthWrite={false} blending={THREE.AdditiveBlending} uniforms={{tint:{value:new THREE.Color(body.color)}}} vertexShader={'varying vec3 n; varying vec3 v; void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}'} fragmentShader={'uniform vec3 tint;varying vec3 n;varying vec3 v;void main(){float rim=pow(1.-max(0.,dot(n,v)),3.);gl_FragColor=vec4(tint,rim*.5);}'}/></mesh>}
    {labels && <Html position={[0,body.radius+(.65),0]} center zIndexRange={[10,0]} style={{pointerEvents:'none'}}><span className={`world-label ${selected?'chosen':''}`}>{body.name}</span></Html>}
  </group>
}
export function SolarSystem({time,quality,selected,onSelect,labels,orbits,fixed=false}: {time:React.RefObject<number>;quality:Quality;selected:number|null;onSelect:(i:number)=>void;labels:boolean;orbits:boolean;fixed?:boolean}) {
  const paths=useMemo(()=>bodies.slice(1).map(body=>Array.from({length:193},(_,i)=>new THREE.Vector3(Math.cos(i/192*Math.PI*2)*body.orbit,0,Math.sin(i/192*Math.PI*2)*body.orbit))),[])
  return <>
    <color attach="background" args={['#03060c']}/>
    <ambientLight intensity={fixed?.5:.42}/>
    <pointLight position={[0,0,0]} intensity={145} decay={1} color="#fff1d8"/>
    <Stars radius={150} depth={90} count={quality==='Low'?900:quality==='High'?5000:2600} factor={fixed?3.4:2.5} saturation={.12} fade speed={0}/>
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
