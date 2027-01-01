import { Component, useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { Canvas } from '@react-three/fiber'
import type { Quality } from '../Scene'
import { bodies, factSource, sunSource } from '../data'
import FlightScene from './FlightScene'
import { centers, clearInput, FlightModel, newInput, readJournal, scanRadius, type FlightInput, type FlightSnapshot } from './model'
import './pilot.css'
import ExplorationHUD, { ScienceArchive } from './ExplorationHUD'
import './phase3.css'
import { FlightAudio } from './audio'
import './phase4.css'

const missionTitles=['Departure clearance','The long way out','A thousand icy worlds','Bring the discovery home','A journey worth taking']
const missionDetails=[
  'Launch near Earth. Raise the throttle with W or the slider. Saturn is already selected.',
  'Reach Saturn. Engage warp for a protected approach, or fly there yourself.',
  'Enter orbit assist, then scan Saturn’s rings. Hold your orbit until the survey completes.',
  'Select Earth and warp home. Your ring survey is safely stored in the discovery log.',
  'Mission complete. You have returned from Saturn. Choose another world and keep exploring.',
]
const ringFact='Saturn’s rings contain countless pieces of ice and rock. Their sizes vary dramatically, from fine grains to enormous fragments. The rings are separated into groups, with the Cassini Division between the A and B rings.'
const ringSource='https://science.nasa.gov/saturn/facts/'
class FlightBoundary extends Component<{children:ReactNode;onFailure:()=>void},{failed:boolean}> {
  state={failed:false}
  static getDerivedStateFromError(){return{failed:true}}
  componentDidCatch(){this.props.onFailure()}
  render(){return this.state.failed?null:this.props.children}
}
function hasWebGL(){try{const c=document.createElement('canvas'),g=c.getContext('webgl2');if(!g)return false;g.getExtension('WEBGL_lose_context')?.loseContext();return true}catch{return false}}
function saved(key:string){try{return localStorage.getItem(key)}catch{return null}}
function save(key:string,value:string){try{localStorage.setItem(key,value)}catch{/* Session controls still work. */}}
function HoldButton({label,field,input,disabled=false}:{label:string;field:'boost'|'brake';input:FlightInput;disabled?:boolean}) {
  const release=()=>{input[field]=false}
  return <button disabled={disabled} className={`hold-control ${field}`} onPointerDown={e=>{e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);input[field]=true}} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release} onKeyDown={e=>{if(e.code==='Space'||e.code==='Enter'){e.preventDefault();input[field]=true}}} onKeyUp={release} onBlur={release}>{label}<small>{field==='boost'?'SHIFT':'SPACE'}</small></button>
}
function FlightStick({input,disabled}:{input:FlightInput;disabled:boolean}) {
  const [offset,setOffset]=useState({x:0,y:0})
  const pointer=useRef<number|null>(null)
  const epoch=useRef(0)
  const update=(e:PointerEvent<HTMLDivElement>)=>{
    if(disabled)return
    const rect=e.currentTarget.getBoundingClientRect(),x=Math.max(-1,Math.min(1,(e.clientX-rect.left-rect.width/2)/(rect.width*.36))),y=Math.max(-1,Math.min(1,(e.clientY-rect.top-rect.height/2)/(rect.height*.36)))
    input.stickX=x;input.stickY=y;setOffset({x:x*24,y:y*24})
  }
  const release=()=>{pointer.current=null;input.stickX=input.stickY=0;setOffset({x:0,y:0})}
  useEffect(()=>{if(disabled){input.stickX=input.stickY=0;pointer.current=null;setOffset({x:0,y:0})}},[disabled,input])
  return <div className="touch-stick" role="group" aria-label="Touch steering pad" onPointerDown={e=>{if(disabled)return;epoch.current=input.epoch;pointer.current=e.pointerId;e.currentTarget.setPointerCapture(e.pointerId);update(e)}} onPointerMove={e=>{if(epoch.current!==input.epoch){release();return}if(pointer.current===e.pointerId)update(e)}} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}><span className="stick-cross"/><span className="stick-thumb" style={{transform:`translate(${offset.x}px,${offset.y}px)`}}/><small>STEER</small></div>
}
function Radar({snapshot,onSelect}:{snapshot:FlightSnapshot;onSelect:(i:number)=>void}) {
  // Fixed top-down x/z projection of the same local coordinate system used by physics.
  const map=(n:number)=>100+n*2.1
  return <div className="radar"><div className="radar-title"><span>SYSTEM MAP</span><span>TOP / XZ</span></div><svg viewBox="0 0 200 200" role="img" aria-label="Solar system radar with ship position">
    {[25,50,75].map(r=><circle key={r} cx="100" cy="100" r={r} className="radar-ring"/>)}
    <path d="M100 8v184M8 100h184" className="radar-grid"/>
    <line x1={map(snapshot.position[0])} y1={map(snapshot.position[2])} x2={map(centers[snapshot.destination].x)} y2={map(centers[snapshot.destination].z)} className="radar-course"/>
    {bodies.map((b,i)=><g key={b.name} onClick={()=>onSelect(i)} className="radar-planet"><circle cx={map(centers[i].x)} cy={map(centers[i].z)} r={i===snapshot.destination?5:3} fill={b.color}/><title>{b.name}</title></g>)}
    <g transform={`translate(${Math.max(5,Math.min(195,map(snapshot.position[0])))} ${Math.max(5,Math.min(195,map(snapshot.position[2])))}) rotate(${-snapshot.heading*180/Math.PI})`}><path d="M0 -7 4 5 0 3 -4 5Z" fill="#d9f8ff"/></g>
  </svg><small>Planet positions fixed for flight · not to scale</small></div>
}
export default function PilotMode({onExit,quality,setQuality}:{onExit:()=>void;quality:Quality;setQuality:(q:Quality)=>void}) {
  const [model]=useState(()=>new FlightModel(readJournal())),[input]=useState(newInput)
  const [audio]=useState(()=>new FlightAudio()),[muted,setMuted]=useState(()=>saved('cosmos.odyssey.muted.v1')==='true'),[volume,setVolume]=useState(()=>Number(saved('cosmos.odyssey.volume.v1')??'35'))
  const [tutorial,setTutorial]=useState(()=>saved('cosmos.odyssey.tutorial.v1')!=='done')
  const priorFlight=useRef({warp:false,assist:false,surface:'space',scan:false,warning:false,position:'',launched:false})
  const [snapshot,setSnapshot]=useState(()=>model.snapshot())
  const [failed,setFailed]=useState(()=>!hasWebGL()),[ready,setReady]=useState(false),[overlay,setOverlay]=useState<'help'|'log'|null>(null)
  const [record,setRecord]=useState('Saturn')
  const priorPause=useRef(false),overlayRef=useRef(overlay);overlayRef.current=overlay
  const sync=()=>setSnapshot(model.snapshot())
  const command=(action:()=>void)=>{audio.unlock();action();sync()}
  const disabled=snapshot.paused||snapshot.warp!==null||failed||!ready||!!model.gapCourse||!!(snapshot.surface&&snapshot.surface.phase!=='walking')
  const near=snapshot.distance<=scanRadius(snapshot.destination)+.5
  const destination=bodies[snapshot.destination]
  const recordBody=bodies.find(b=>b.name===record) || bodies[3]
  const discovered=!!snapshot.journal[recordBody.name]?.scanned
  useEffect(()=>{audio.setMuted(muted);save('cosmos.odyssey.muted.v1',String(muted))},[audio,muted])
  useEffect(()=>{audio.setVolume(volume/100);save('cosmos.odyssey.volume.v1',String(volume))},[audio,volume])
  useEffect(()=>()=>audio.dispose(),[audio])
  useEffect(()=>{
    const old=priorFlight.current,phase=snapshot.surface?.phase||'space'
    if(!old.launched&&snapshot.throttle>.03){audio.cue('launch');old.launched=true}
    if(!old.warp&&snapshot.warp!==null)audio.cue('warp')
    if(!old.assist&&snapshot.assist)audio.cue('orbit')
    if(old.surface==='space'&&phase==='descending')audio.cue('land')
    if(old.surface==='walking'&&phase==='ascending')audio.cue('takeoff')
    if(old.scan&&(snapshot.scanning===null)&&!snapshot.surface)audio.cue('scan')
    if(!old.warning&&!!snapshot.warning)audio.cue('alert')
    if(phase==='walking'&&snapshot.speed>.5)audio.cue('step')
    if(tutorial&&(snapshot.mission>=2||snapshot.expeditionStage>=1)){setTutorial(false);save('cosmos.odyssey.tutorial.v1','done')}
    audio.engine(snapshot.throttle,snapshot.paused||phase==='walking')
    old.warp=snapshot.warp!==null;old.assist=snapshot.assist;old.surface=phase;old.scan=snapshot.scanning!==null;old.warning=!!snapshot.warning;old.position=snapshot.position.join(',')
  },[snapshot,audio,tutorial])
  useEffect(()=>{
    const editable=(target:EventTarget|null)=>target instanceof HTMLElement&&!!target.closest('input,select,textarea,[role="dialog"]')
    const down=(e:KeyboardEvent)=>{
      if(editable(e.target))return
      audio.unlock()
      if(e.repeat&&!input.keys.has(e.code))return
      if(e.target instanceof HTMLElement&&e.target.closest('button,a')&&['Space','Enter'].includes(e.code))return
      if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault()
      if(!e.repeat){
        if(e.code==='KeyP'||e.code==='Escape'){clearInput(input);model.togglePause()}
        if(e.code==='KeyC')model.toggleCamera()
        if(e.code==='KeyO')model.toggleAssist()
        if(e.code==='KeyF')model.startScan()
      }
      if(!model.paused)input.keys.add(e.code)
      setSnapshot(model.snapshot())
    }
    const up=(e:KeyboardEvent)=>input.keys.delete(e.code)
    const blur=()=>{clearInput(input);model.setPaused(true);if(overlayRef.current)priorPause.current=true;setSnapshot(model.snapshot())}
    const cancel=()=>{clearInput(input);model.neutralize();setSnapshot(model.snapshot())}
    const visibility=()=>{if(document.hidden)blur()}
    const unlock=()=>audio.unlock()
    window.addEventListener('pointerdown',unlock);window.addEventListener('keydown',down);window.addEventListener('keyup',up);window.addEventListener('blur',blur);window.addEventListener('pointercancel',cancel);document.addEventListener('visibilitychange',visibility)
    return()=>{clearInput(input);window.removeEventListener('pointerdown',unlock);window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('blur',blur);window.removeEventListener('pointercancel',cancel);document.removeEventListener('visibilitychange',visibility)}
  },[input,model,audio])
  const showOverlay=(value:'help'|'log')=>{priorPause.current=model.paused;clearInput(input);model.setPaused(true);setOverlay(value);sync()}
  const closeOverlay=()=>{clearInput(input);setOverlay(null);model.setPaused(priorPause.current);sync()}
  useEffect(()=>{
    if(!overlay)return
    const dialog=document.querySelector<HTMLElement>('.flight-dialog');dialog?.focus()
    const trap=(e:KeyboardEvent)=>{
      if(e.key==='Escape'){e.stopImmediatePropagation();clearInput(input);setOverlay(null);model.setPaused(priorPause.current);setSnapshot(model.snapshot());return}
      if(e.key!=='Tab'||!dialog)return
      const focusable=[...dialog.querySelectorAll<HTMLElement>('button,a,select,input')]
      const first=focusable[0],last=focusable.at(-1)
      if(e.shiftKey&&(document.activeElement===first||document.activeElement===dialog)){e.preventDefault();last?.focus()}
      else if(!e.shiftKey&&(document.activeElement===last||document.activeElement===dialog)){e.preventDefault();first?.focus()}
    }
    document.addEventListener('keydown',trap,true);return()=>document.removeEventListener('keydown',trap,true)
  },[overlay,model,input])
  return <main className={`pilot-mode ${snapshot.camera==='cockpit'?'cockpit-view':''} ${snapshot.warp!==null?'in-warp':''} ${snapshot.surface?'surface-active':''} ${snapshot.expedition!=='saturn'?'expedition-active':''}`} data-quality={quality} data-testid="flight-state" data-position={snapshot.position.join(',')} data-clearance={snapshot.clearance} data-heading={snapshot.heading} data-mission={snapshot.mission} data-camera={snapshot.camera} data-warp={snapshot.warp!==null} data-paused={snapshot.paused} data-surface-time={snapshot.surface?.timer} data-surface={snapshot.surface?.phase||'space'} data-expedition={snapshot.expedition} data-stage={snapshot.expeditionStage} data-local-position={snapshot.surface?.position.toArray().join(',')} data-gap-position={snapshot.gapPosition.join(',')}>
    <div className="flight-canvas">{!failed&&<FlightBoundary onFailure={()=>setFailed(true)}><Canvas shadows={quality!=="Low"} camera={{fov:64,near:.035,far:550}} dpr={quality==='Low'?Math.min(1,800/innerWidth):quality==='High'?[1,2]:[1,1.5]} gl={{antialias:quality!=='Low'}} onCreated={({gl})=>{setReady(true);gl.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();clearInput(input);model.paused=true;setFailed(true)},{once:true})}}><FlightScene model={model} input={input} quality={quality} onSnapshot={setSnapshot}/></Canvas></FlightBoundary>}</div>
    <div className="flight-vignette"/>
    <header className="flight-header"><button className="odyssey-brand" onClick={onExit} aria-label="Return to Observatory"><span>◈</span><div>COSMOS<small>O D Y S S E Y</small></div></button><div className="mode-switch"><button onClick={onExit}>Observatory</button><span>Pilot mode <i/></span></div><div className="flight-top-actions"><div className="audio-control"><button aria-label={muted?'Unmute effects':'Mute effects'} onClick={()=>{audio.unlock();setMuted(!muted)}}>{muted?'◌':'♪'}</button><input aria-label="Effects volume" type="range" min="0" max="100" value={volume} onChange={e=>setVolume(Number(e.target.value))}/></div><label className="flight-quality">QUALITY<select aria-label="Flight quality" value={quality} onChange={e=>setQuality(e.target.value as Quality)}><option>Low</option><option>Balanced</option><option>High</option></select></label><button aria-label="Flight manual" onClick={()=>showOverlay('help')}>?</button><button className="log-launch" onClick={()=>showOverlay('log')}>Discovery log <span>{Object.values(snapshot.journal).filter(d=>d.scanned).length}/{bodies.length}</span></button></div></header>
    {tutorial&&!snapshot.surface&&<aside className="launch-tutorial flight-glass" aria-label="First launch tutorial"><span className="flight-eyebrow">FLIGHT TRAINING / {snapshot.mission>=1?'02':'01'}</span><strong>{snapshot.mission>=1?'Plot your first course':'Launch the Wayfarer'}</strong><p>{snapshot.mission>=1?'Saturn is selected. Use Engage warp, then Enter orbit when you arrive.':'Raise throttle with W or the slider. Drag the viewport to steer; Space brakes.'}</p><button onClick={()=>{setTutorial(false);save('cosmos.odyssey.tutorial.v1','done')}}>Dismiss tutorial</button></aside>}
    <section className="mission-card"><span className="flight-eyebrow">FIRST EXPEDITION <b>0{Math.min(snapshot.mission+1,4)} / 04</b></span><h1>{missionTitles[snapshot.mission]}</h1><p>{missionDetails[snapshot.mission]}</p><div className="mission-progress">{[0,1,2,3].map(i=><span key={i} className={snapshot.mission>=i?'done':''}/>)}</div></section>
    <section className="navigation-card flight-glass"><span className="flight-eyebrow">NAVIGATION / DESTINATION</span><label className="destination-select"><span className={`mini-planet mini-${destination.name.toLowerCase()}`} style={{'--planet-color':destination.color} as React.CSSProperties}/><select aria-label="Flight destination" disabled={snapshot.warp!==null||failed} value={snapshot.destination} onChange={e=>command(()=>model.select(Number(e.target.value)))}>{bodies.map((b,i)=><option key={b.name} value={i}>{b.name}</option>)}</select></label><div className="distance-readout"><strong>{snapshot.distance.toFixed(1)}</strong><span>u to center<br/>fictional distance</span></div><div className="navigation-buttons"><button disabled={disabled} onClick={()=>command(()=>model.align())}>Align course</button><button className="warp-button" disabled={disabled} onClick={()=>command(()=>model.startWarp())}>Engage warp <span>↗</span></button></div><Radar snapshot={snapshot} onSelect={i=>command(()=>model.select(i))}/></section>
    <div className="flight-reticle" aria-hidden="true"><span/><i/><span/></div>
    {snapshot.camera==='cockpit'&&!snapshot.surface&&<div className="cockpit-frame" ><span className="cockpit-strut left"/><span className="cockpit-strut right"/><div className="cockpit-console"><strong>{snapshot.speed.toFixed(1)} u/s · {Math.round(snapshot.throttle*100)}% thrust</strong><span>{snapshot.assist?"ORBIT":"MANUAL"} / {destination.name.toUpperCase()}</span><button onClick={()=>command(()=>model.neutralize())}>Cockpit brake</button><button disabled={disabled||!near} onClick={()=>command(()=>model.toggleAssist())}>Cockpit orbit</button></div></div>}
    {snapshot.warning&&<div className="proximity-warning" role="status">△ {snapshot.warning}</div>}
    {snapshot.warp!==null&&<div className="warp-status"><span>WARP CORRIDOR</span><strong>{snapshot.paused?'TRANSIT PAUSED':`IN TRANSIT TO ${destination.name.toUpperCase()}`}</strong><progress aria-label="Warp progress" max="1" value={snapshot.warp}/></div>}
    <ExplorationHUD model={model} snapshot={snapshot} command={command} disabled={disabled}/><div className="transition-cover" style={{opacity:snapshot.fade}}/><div className="flight-status" role="status">{snapshot.message}</div>
    <section className="flight-bottom">
      <div className="flight-actions"><div className="flight-state-label"><i/>{snapshot.paused?'FLIGHT PAUSED':snapshot.warp!==null?'WARP TRANSIT':snapshot.assist?'ORBIT ASSIST':'MANUAL FLIGHT'}</div><div className="action-group"><button disabled={failed} onClick={()=>command(()=>{clearInput(input);model.togglePause()})}>{snapshot.paused?'Resume flight':'Pause flight'}</button><button disabled={failed} onClick={()=>command(()=>model.toggleCamera())}>{snapshot.camera==='chase'?'Cockpit view':'Third-person view'}</button><button onClick={()=>command(()=>{clearInput(input);model.reset()})}>Reset flight</button></div></div>
      <div className="flight-instruments flight-glass"><div className="speed-instrument"><span className="flight-eyebrow">VELOCITY</span><strong data-testid="flight-speed">{snapshot.speed.toFixed(1)}<small>{snapshot.surface?"m/s":"u/s"}</small></strong><span>{snapshot.boost?'BOOST ACTIVE':'ARCADE FLIGHT'}</span></div><label className="throttle-instrument"><span>THROTTLE <b>{Math.round(snapshot.throttle*100)}%</b></span><input aria-label="Flight throttle" type="range" min="0" max="100" step="1" value={Math.round(snapshot.throttle*100)} disabled={disabled} onChange={e=>command(()=>model.setThrottle(Number(e.target.value)/100))}/><small>W / S TO ADJUST</small></label><div className="flight-hold-buttons"><HoldButton label="Boost" field="boost" input={input} disabled={disabled}/><HoldButton label="Brake" field="brake" input={input} disabled={disabled}/></div><div className="scan-controls"><button disabled={disabled||!near} className={snapshot.assist?'enabled':''} onClick={()=>command(()=>model.toggleAssist())}>{snapshot.assist?'Leave orbit':'Enter orbit'}</button><button disabled={disabled||!snapshot.assist||snapshot.scanning!==null} className="scan-button" onClick={()=>command(()=>model.startScan())}>{snapshot.scanning!==null?`Scanning ${Math.round(snapshot.scanning*100)}%`:destination.name==='Saturn'?'Scan rings':'Scan planet'}</button></div></div>
      <footer className="flight-footer"><span>WAYFARER / LOCAL FLIGHT <b>PHASE 04</b></span><span>Fictional flight & warp · Compressed sizes / distances · Not to scale</span><span className="desktop-flight-hint">Drag to steer · WASD · Shift boost · Space brake</span></footer>
    </section>
    <FlightStick input={input} disabled={disabled}/>
    {snapshot.paused&&!overlay&&!failed&&<div className="pause-banner">FLIGHT PAUSED <small>Press P or Resume flight to continue</small></div>}
    {failed&&<div className="flight-error flight-glass" role="alert"><h2>Flight systems offline.</h2><p>WebGL 2 is unavailable or the graphics context was lost. Enable hardware acceleration, close GPU-heavy tabs, then reload. Your saved discoveries are retained.</p><button onClick={onExit}>Return to Observatory</button><button onClick={()=>location.reload()}>Reload graphics</button></div>}
    {overlay&&<div className="flight-modal"><section role="dialog" aria-modal="true" tabIndex={-1} aria-label={overlay==='log'?'Discovery log':'Flight manual'} className="flight-dialog flight-glass"><header><span className="flight-eyebrow">WAYFARER / {overlay==='log'?'SCIENTIFIC ARCHIVE':'PILOT HANDBOOK'}</span><button aria-label="Close flight panel" onClick={closeOverlay}>✕</button></header>{overlay==='help'?<><h2>Your ship. Your horizon.</h2><p>Fly freely, follow the original Saturn round trip, or choose a lunar, Mars, or ring-gap expedition. All movement, warp effects, and distances are fictional. Planets stay fixed in Pilot Mode; Observatory Mode animates their orbits.</p><dl className="control-list"><div><dt>W / S</dt><dd>Raise / lower throttle</dd></div><div><dt>A / D</dt><dd>Strafe left / right</dd></div><div><dt>Q / E</dt><dd>Descend / ascend</dd></div><div><dt>Drag / arrows</dt><dd>Steer the ship</dd></div><div><dt>Shift / Space</dt><dd>Hold boost / brake</dd></div><div><dt>C / O / F</dt><dd>Camera / orbit assist / scan</dd></div><div><dt>P / Escape</dt><dd>Pause or resume</dd></div></dl><p>On touch screens, use the steering pad or drag the sky, set throttle with the slider, and hold Boost or Brake. Navigation and scanning use the same buttons on every screen.</p><p>Warp arrives outside the protected zone. Enter orbit to scan. Manual steering or thrust releases orbit assist. Reset flight always returns you safely to Earth and retains your log.</p><p>Land on the Moon or Mars after entering orbit and stabilizing. On the surface, W/S walks forward/back, A/D strafes, and dragging looks around. Touch players use throttle to walk and Brake to stop. Survey the beacon after walking at least 12 local metres, collect a sample, then take off. Ring expeditions require a manual crossing followed by a stopped survey. Closing a panel restores your prior paused state. Changing tabs pauses flight. Reduced-motion preference suppresses warp streaks. Low quality reduces stars and geometry and omits atmospheric glow.</p><button className="primary-flight" onClick={closeOverlay}>Return to flight</button></>:<><h2>Places become discoveries.</h2><p>{Object.values(snapshot.journal).filter(d=>d.visited).length} visited · {Object.values(snapshot.journal).filter(d=>d.scanned).length} scanned. Saved on this browser{snapshot.storageAvailable?'.':' for this session only — local storage is unavailable.'}</p><ScienceArchive science={snapshot.science}/><div className="journal-grid">{bodies.map(b=><button key={b.name} className={record===b.name?'current':''} onClick={()=>setRecord(b.name)}><span>{b.name}</span><small>{snapshot.journal[b.name]?.scanned?'SURVEYED':snapshot.journal[b.name]?.visited?'VISITED':'UNEXPLORED'}</small></button>)}</div><article className="journal-record"><span className="flight-eyebrow">{discovered?'SURVEY COMPLETE':'AWAITING SCAN'}</span><h3>{recordBody.name}</h3>{discovered?<><p>{recordBody.description}</p><dl><div><dt>{recordBody.name==='Sun'?'Diameter':'Equatorial diameter'}</dt><dd>{recordBody.diameter.toLocaleString()} km</dd></div>{recordBody.period>0&&<div><dt>Orbital period</dt><dd>{recordBody.period.toLocaleString()} Earth days</dd></div>}</dl><a href={recordBody.name==='Sun'?sunSource:factSource} target="_blank" rel="noreferrer">NASA fact sheet ↗</a>{recordBody.name==='Saturn'&&<><h4>Ring survey</h4><p>{ringFact}</p><a href={ringSource} target="_blank" rel="noreferrer">NASA · Saturn’s rings ↗</a></>}</>:<p>Approach {recordBody.name}, engage orbit assist, then scan to reveal its scientific record.</p>}</article><button className="primary-flight" onClick={closeOverlay}>Return to flight</button></>}</section></div>}
  </main>
}
