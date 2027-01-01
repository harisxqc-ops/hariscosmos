import { Euler, Matrix4, Quaternion, Vector3 } from 'three'
import { bodies } from '../data'
import { gapRadius, protectRings, ringDistance, ringLocal, ringOuter, ringWorld } from './rings'
import { landmark, readScience, rocks, scienceKey, terrainHeight, type ScienceLog, type SurfaceBody } from './terrain'

export const centers = bodies.map(b => new Vector3(Math.cos(b.phase) * b.orbit, 0, Math.sin(b.phase) * b.orbit))
centers[9]=centers[3].clone().add(new Vector3(3.8,0,-2.8))
// Planet hull protection; Saturn's annular bands are checked separately.
export const safetyRadius = (i: number) => bodies[i].radius * 1.08 + .7
export const approachRadius = (i:number) => i===6?ringOuter+.7:safetyRadius(i)
export const scanRadius = (i: number) => approachRadius(i) + 2.8
export type Discovery = { visited: boolean; scanned: boolean }
export type Journal = Record<string, Discovery>
export const storageKey = 'cosmos.odyssey.discoveries.v1'
export function readJournal(): Journal {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(storageKey) || '{}')
    if (!raw || typeof raw !== 'object') return {}
    return Object.fromEntries(bodies.flatMap(b => {
      const entry = (raw as Record<string, unknown>)[b.name]
      if (!entry || typeof entry !== 'object') return []
      const item = entry as Record<string, unknown>
      return item.visited === true ? [[b.name, { visited: true, scanned: item.scanned === true }]] : []
    }))
  } catch { return {} }
}
export type FlightInput = { keys: Set<string>; lookX: number; lookY: number; stickX: number; stickY: number; boost: boolean; brake: boolean; epoch:number }
export const newInput = (): FlightInput => ({ keys: new Set(), lookX: 0, lookY: 0, stickX: 0, stickY: 0, boost: false, brake: false,epoch:0 })
export const clearInput = (input: FlightInput) => { input.keys.clear(); input.lookX = input.lookY = input.stickX = input.stickY = 0; input.boost = input.brake = false;input.epoch++ }
const up = new Vector3(0, 1, 0)
const facing = (from: Vector3, to: Vector3) => new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(from, to, up))

/** Continuous segment/sphere collision, followed by an overlap recovery pass.
 * Used by manual movement, orbit assist AND warp: high speed cannot tunnel.
 */
export function protectedMove(from: Vector3, desired: Vector3, velocity: Vector3) {
  const start = from.clone()
  let contact = -1
  for (let i = 0; i < centers.length; i++) {
    const offset = start.clone().sub(centers[i]), r = safetyRadius(i)
    if (offset.length() < r) {
      if (offset.lengthSq() < 1e-10) offset.set(0, 1, 0)
      start.copy(centers[i]).add(offset.setLength(r + .002)); contact = i
    }
  }
  const delta = desired.clone().sub(start)
  let earliest = 1
  const a = delta.lengthSq()
  if (a > 1e-12) for (let i = 0; i < centers.length; i++) {
    const offset = start.clone().sub(centers[i]), r = safetyRadius(i)
    const b = 2 * offset.dot(delta), c = offset.lengthSq() - r * r
    const discriminant = b * b - 4 * a * c
    if (discriminant >= 0) {
      const t = (-b - Math.sqrt(discriminant)) / (2 * a)
      if (t >= 0 && t < earliest) { earliest = Math.max(0, t - .0001); contact = i }
    }
  }
  const next = start.clone().addScaledVector(delta, earliest)
  if (contact >= 0) {
    const normal = next.clone().sub(centers[contact]).normalize()
    const inward = velocity.dot(normal)
    if (inward < 0) velocity.addScaledVector(normal, -inward)
    next.addScaledVector(normal, .003)
  }
  // Recover even from a degenerate/overlapping starting position.
  for (let pass = 0; pass < 3; pass++) for (let i = 0; i < centers.length; i++) {
    const normal = next.clone().sub(centers[i]), r = safetyRadius(i)
    if (normal.length() < r) {
      if (normal.lengthSq() < 1e-10) normal.set(0, 1, 0)
      next.copy(centers[i]).add(normal.setLength(r + .003)); contact = i
    }
  }
  if (next.length() > 100) { next.setLength(100); velocity.multiplyScalar(.2) }
  const rings=protectRings(start,next,centers[6],velocity)
  return { position: rings.position, contact:rings.hit?6:contact }
}

export type Expedition='saturn'|'lunar'|'mars'|'rings'
export type SurfaceState={body:SurfaceBody;phase:'descending'|'walking'|'ascending';timer:number;position:Vector3;walked:number;scanned:boolean;sampled:boolean;scan:number|null;yaw:number;pitch:number}

export type FlightSnapshot = {
  position: number[]; heading: number; speed: number; throttle: number; destination: number; distance: number;
  clearance: number; nearest: number; warning: string; assist: boolean; warp: number | null;
  scanning: number | null; paused: boolean; camera: 'chase' | 'cockpit'; mission: number;
  journal: Journal; message: string; storageAvailable: boolean; boost: boolean;
  expedition:Expedition;expeditionStage:number;surface:SurfaceState|null;science:ScienceLog;gravity:boolean;fade:number;gapPosition:number[]
}
export class FlightModel {
  position = centers[3].clone().add(new Vector3(0, 1.2, 3.5))
  velocity = new Vector3()
  orientation = facing(this.position, centers[6])
  throttle = 0
  destination = 6
  paused = false
  camera: 'chase' | 'cockpit' = 'chase'
  assist = false
  aligning = false
  scanning: number | null = null
  warp: { elapsed: number; start: Vector3; end: Vector3; destination: number } | null = null
  mission = 0
  journal: Journal
  warning = ''
  message = 'Welcome aboard Wayfarer. Raise throttle to launch, then plot a course to Saturn.'
  storageAvailable = true
  boosted = false
  simulationTime = 0
  expedition:Expedition='saturn'
  expeditionStage=0
  surface:SurfaceState|null=null
  science=readScience()
  gravity=false
  fade=0
  gapCourse:{start:Vector3;timer:number}|null=null
  gapScan:number|null=null
  private gapEntered=false
  private boundInput:FlightInput|null=null
  private actualSpeed = 0
  private orbitAngle = 0
  private yaw = 0
  private pitch = 0
  private ringSurvey = false
  constructor(journal: Journal = {}) { this.journal = journal; this.syncAngles(); this.visit(3) }
  private syncAngles() { const e = new Euler().setFromQuaternion(this.orientation, 'YXZ'); this.yaw = e.y; this.pitch = e.x }
  private persist() { try { localStorage.setItem(storageKey, JSON.stringify(this.journal)) } catch { this.storageAvailable = false } }
  private visit(i: number, scanned = false) {
    const name = bodies[i].name, old = this.journal[name]
    if (!old || (scanned && !old.scanned)) {
      this.journal = { ...this.journal, [name]: { visited: true, scanned: scanned || !!old?.scanned } }; this.persist()
    }
  }
  select(i: number) {
    if (this.surface || this.gapCourse || this.warp || i < 0 || i >= bodies.length) return
    if (i !== this.destination) { this.assist = false; this.scanning = null; this.aligning = false;this.gapScan=null }
    this.destination = i
  }
  setThrottle(value: number) { if (!this.paused && !this.warp) { this.throttle = Math.max(0, Math.min(1, value)); if (value > 0) this.leaveAssist() } }
  leaveAssist() { this.assist = false; this.scanning = null }
  neutralize(){if(this.boundInput)clearInput(this.boundInput);this.throttle=0;this.boosted=false;this.velocity.set(0,0,0);this.actualSpeed=0}
  setPaused(value:boolean){this.neutralize();this.paused=value}
  togglePause() { this.setPaused(!this.paused) }
  toggleCamera() { this.camera = this.camera === 'chase' ? 'cockpit' : 'chase' }
  align() { if (!this.paused && !this.warp) { this.leaveAssist(); this.aligning = true; this.throttle = 0; this.velocity.set(0, 0, 0) } }
  startWarp() {
    if (this.paused || this.warp || this.surface || this.gapCourse) return
    const target = centers[this.destination]
    this.leaveAssist(); this.aligning = false; this.throttle = 0; this.velocity.set(0, 0, 0);this.gapScan=null
    const end = target.clone().add(new Vector3(.3, .3, 1).normalize().multiplyScalar(approachRadius(this.destination) + 1.5))
    this.warp = { elapsed: 0, start: this.position.clone(), end, destination: this.destination }
    this.message = `Warp corridor established. Approaching ${bodies[this.destination].name}.`
    if (this.mission === 0) this.mission = 1
  }
  toggleAssist() {
    if (this.paused || this.warp) return
    if (this.assist) { this.leaveAssist(); this.message = 'Orbit assist released. Manual flight.'; return }
    if (this.position.distanceTo(centers[this.destination]) > scanRadius(this.destination) + .5) { this.message = 'Approach your destination or warp there before entering orbit.'; return }
    const offset = this.position.clone().sub(centers[this.destination])
    this.orbitAngle = Math.atan2(offset.z, offset.x)
    this.assist = true; this.aligning = false; this.throttle = 0; this.velocity.set(0, 0, 0)
    this.message = 'Safe orbit established. Your scanner is ready.'
  }
  startScan() {
    if (this.paused || this.warp || !this.assist || this.scanning !== null) return
    this.scanning = 0; this.message = this.destination === 6 ? 'Surveying Saturn’s icy rings…' : `Scanning ${bodies[this.destination].name}…`
  }
  reset() {
    this.neutralize();this.surface=null;this.gapCourse=null;this.gapScan=null;this.expedition='saturn';this.expeditionStage=0;this.gapEntered=false;this.fade=0
    this.position.copy(centers[3]).add(new Vector3(0, 1.2, 3.5)); this.velocity.set(0, 0, 0)
    this.orientation.copy(facing(this.position, centers[6])); this.syncAngles()
    this.throttle = 0; this.destination = 6; this.paused = false; this.camera = 'chase'
    this.assist = false; this.aligning = false; this.warp = null; this.scanning = null
    this.mission = 0; this.ringSurvey = false; this.warning = ''; this.boosted = false; this.actualSpeed = 0
    this.message = 'Flight reset near Earth. Your discoveries are still in the log.'
  }
  update(dt: number, input: FlightInput) {
    this.boundInput=input
    if (this.paused) { clearInput(input);this.throttle=0;this.boosted=false;return }
    dt = Math.min(dt, .05); this.simulationTime += dt; this.warning = ''
    this.fade=Math.max(0,this.fade-dt*1.5)
    if(this.surface){this.updateSurface(dt,input);return}
    const k = input.keys
    const steering = Math.abs(input.lookX) + Math.abs(input.lookY) + Math.abs(input.stickX) + Math.abs(input.stickY) > .001 || ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].some(x => k.has(x))
    const manual = steering || ['KeyW','KeyS','KeyA','KeyD','KeyQ','KeyE','Space'].some(x => k.has(x)) || input.brake
    if (manual && !this.warp) { this.leaveAssist(); this.aligning = false }
    const before = this.position.clone()
    let next = before.clone()
    this.boosted = (input.boost || k.has('ShiftLeft') || k.has('ShiftRight')) && !this.assist && !this.warp
    if(this.gapCourse){
      this.gapCourse.timer+=dt;const t=Math.min(1,this.gapCourse.timer/4),ease=t*t*(3-2*t)
      next.lerpVectors(this.gapCourse.start,ringWorld(new Vector3(gapRadius,3,0),centers[6]),ease)
      this.orientation.slerp(facing(next,ringWorld(new Vector3(gapRadius,-3,0),centers[6])),1-Math.exp(-dt*4));this.syncAngles()
      if(t>=1){this.gapCourse=null;this.expeditionStage=1;this.message='Gate aligned. Raise throttle gently and fly down through the marked gap.'}
    } else if (this.warp) {
      const warp = this.warp; warp.elapsed += dt
      const t = Math.min(1, warp.elapsed / 4), ease = t*t*(3-2*t)
      next.lerpVectors(warp.start, warp.end, ease)
      next.y += Math.sin(Math.PI * ease) * 16
      this.orientation.slerp(facing(this.position, centers[warp.destination]), 1 - Math.exp(-dt * 4))
      if (t >= 1) {
        this.warp = null; this.velocity.set(0,0,0); this.syncAngles()
        this.message = `Arrived at ${bodies[this.destination].name}. Engage orbit assist to scan.`
      }
    } else if (this.assist) {
      this.orbitAngle += dt * .12
      const r = approachRadius(this.destination) + 1.3
      const orbitPoint = centers[this.destination].clone().add(new Vector3(Math.cos(this.orbitAngle)*r, .55, Math.sin(this.orbitAngle)*r))
      next.lerp(orbitPoint, 1 - Math.exp(-dt * 2))
      this.orientation.slerp(facing(this.position, centers[this.destination]), 1 - Math.exp(-dt * 3)); this.syncAngles()
    } else {
      if (this.aligning) {
        const aim = facing(this.position, centers[this.destination])
        this.orientation.slerp(aim, 1 - Math.exp(-dt * 4)); this.syncAngles()
        if (this.orientation.angleTo(aim) < .005) this.aligning = false
      } else {
        this.yaw -= input.lookX + (input.stickX + Number(k.has('ArrowRight')) - Number(k.has('ArrowLeft'))) * dt * 1.1
        this.pitch -= input.lookY + (input.stickY + Number(k.has('ArrowDown')) - Number(k.has('ArrowUp'))) * dt * .9
        this.pitch = Math.max(-1.4, Math.min(1.4, this.pitch))
        this.orientation.setFromEuler(new Euler(this.pitch, this.yaw, 0, 'YXZ'))
      }
      this.throttle = Math.max(0, Math.min(1, this.throttle + (Number(k.has('KeyW')) - Number(k.has('KeyS'))) * dt * .65))
      const braking = input.brake || k.has('Space')
      if (braking) this.throttle = 0
      const desired = new Vector3(Number(k.has('KeyD'))-Number(k.has('KeyA')), Number(k.has('KeyE'))-Number(k.has('KeyQ')), 0).multiplyScalar(2)
      desired.z = -this.throttle * (this.boosted ? 12 : 4)
      desired.applyQuaternion(this.orientation)
      this.velocity.lerp(desired, 1 - Math.exp(-dt * (braking ? 10 : 2.4)))
      if(this.gravity&&!braking){const to=centers[this.destination].clone().sub(this.position),d=to.length();if(d<scanRadius(this.destination)+6)this.velocity.addScaledVector(to.normalize(),dt*.16)}
      next.addScaledVector(this.velocity, dt)
    }
    input.lookX = input.lookY = 0
    const protectedStep = protectedMove(before, next, this.velocity)
    this.position.copy(protectedStep.position)
    this.actualSpeed = dt > 0 ? this.position.distanceTo(before) / dt : 0
    if (protectedStep.contact >= 0) {
      this.warning = `${bodies[protectedStep.contact].name.toUpperCase()} · COLLISION AVOIDANCE`
      if (!this.warp) this.throttle = Math.min(this.throttle, .15)
    }
    let minClearance = Infinity, nearest = 0
    centers.forEach((c, i) => {
      const distance = this.position.distanceTo(c), clearance = distance - safetyRadius(i)
      if (clearance < minClearance) { minClearance = clearance; nearest = i }
      if (distance < scanRadius(i)) this.visit(i)
    })
    if (minClearance < 1 && !this.warning) this.warning = `${bodies[nearest].name.toUpperCase()} · PROXIMITY CAUTION`
    if (this.position.length() > 99) this.warning = 'FLIGHT BOUNDARY · TURN BACK OR WARP'
    if (this.mission === 0 && this.position.distanceTo(centers[3].clone().add(new Vector3(0,1.2,3.5))) > .5) this.mission = 1
    if (this.mission === 1 && this.position.distanceTo(centers[6]) < scanRadius(6) && !this.warp) this.mission = 2
    if (this.scanning !== null && this.assist && !this.warp) {
      this.scanning += dt / 3
      if (this.scanning >= 1) {
        this.visit(this.destination, true); this.scanning = null
        this.message = `${bodies[this.destination].name} survey complete. Scientific record added to your discovery log.`
        if (this.destination === 6 && this.mission === 2) { this.mission = 3; this.ringSurvey = true; this.message = 'Ring survey complete. Select Earth, then engage warp to return home.' }
      }
    }
    if (this.mission === 3 && this.ringSurvey && !this.warp && this.position.distanceTo(centers[3]) < scanRadius(3)) {
      this.mission = 4; this.message = 'Mission complete. Saturn’s ring survey is home. The rest of the solar system is yours.'
    }
    if(this.expedition==='rings'&&this.expeditionStage===1){const q=ringLocal(this.position,centers[6]),r=Math.hypot(q.x,q.z);if(q.y>1.4)this.gapEntered=true;if(this.gapEntered&&q.y< -1.4&&r>1.9*1.55+.7&&r<3*1.55-.7){this.expeditionStage=2;this.message='Gap traversed. Brake, then scan the gap structure.'}}
    if(this.gapScan!==null){if(this.actualSpeed>.5)this.gapScan=null;else{this.gapScan+=dt;if(this.gapScan>=3){this.gapScan=null;this.recordScience('ringGap');this.expeditionStage=3;this.message='Ring-gap expedition complete: passage and stopped survey recorded.'}}}
  }
  chooseExpedition(value:Expedition){if(this.surface||this.warp||this.gapCourse)return;this.neutralize();this.leaveAssist();this.expedition=value;this.expeditionStage=0;this.gapEntered=false;this.gapScan=null;this.select(value==='lunar'?9:value==='mars'?4:6);this.message=value==='saturn'?'Original Saturn mission selected.':`Expedition selected. Warp to ${bodies[this.destination].name}, then follow the field objectives.`}
  recordScience(key:keyof ScienceLog){this.science={...this.science,[key]:true};try{localStorage.setItem(scienceKey,JSON.stringify(this.science))}catch{this.storageAvailable=false}}
  land(){
    if(this.paused||this.warp||this.surface)return
    if(![4,9].includes(this.destination)){this.message='No solid-surface landing is available here. Saturn is a gas giant.';return}
    if(!this.assist||this.position.distanceTo(centers[this.destination])>scanRadius(this.destination)||this.actualSpeed>.8){this.message='Landing check failed: approach, engage orbit assist and stabilize below 0.8 u/s.';return}
    this.neutralize();this.leaveAssist();const body=this.destination===9?'Moon':'Mars'
    this.surface={body,phase:'descending',timer:0,position:new Vector3(0,terrainHeight(0,32,body)+1.7,32),walked:0,scanned:false,sampled:false,scan:null,yaw:0,pitch:-.035}
    this.camera='cockpit';this.fade=1;this.message='Descent corridor clear. Transitioning into a local terrain patch.'
  }
  takeoff(){if(this.paused||!this.surface||this.surface.phase!=='walking')return;this.neutralize();this.surface.phase='ascending';this.surface.timer=0;this.message='Returning to the ship and ascending to the compressed space scene.'}
  survey(){if(this.paused)return;if(this.surface){const s=this.surface;if(s.phase==='walking'&&s.position.distanceTo(new Vector3(landmark.x,s.position.y,landmark.z))<6&&s.walked>=12&&this.actualSpeed<.5){s.scan=0;this.message='Surveying the landmark…'}else this.message='Walk to the survey beacon, explore at least 12 m, and stop before scanning.'}else if(this.expedition==='rings'&&this.expeditionStage===2&&this.actualSpeed<.5){this.gapScan=0;this.message='Surveying gap structure. Hold position for three seconds.'}}
  collectSample(){const s=this.surface;if(this.paused||!s||s.phase!=='walking'||!s.scanned||Math.hypot(s.position.x,s.position.z-4)>6)return;s.sampled=true;this.recordScience(s.body==='Moon'?'lunarSample':'marsSample');this.expeditionStage=3;this.message='Sample sealed. Take off to complete the expedition.'}
  plotGap(){if(this.paused||this.warp||this.surface||this.position.distanceTo(centers[6])>scanRadius(6))return;this.neutralize();this.leaveAssist();this.select(6);this.gapCourse={start:this.position.clone(),timer:0};this.message='Approaching the widened ring gap. You will fly the crossing manually.'}
  private updateSurface(dt:number,input:FlightInput){
    const s=this.surface!;s.timer+=dt
    if(s.phase==='descending'){this.fade=Math.max(0,1-s.timer/1.2);if(s.timer>=4){s.phase='walking';this.expeditionStage=1;this.message='Landed. Walk toward the survey beacon; W/S or throttle moves forward/back, A/D strafes.'}return}
    if(s.phase==='ascending'){this.fade=Math.max(0,(s.timer-3)/1);if(s.timer>=4){if(s.scanned&&s.sampled){this.recordScience(s.body==='Moon'?'lunarMission':'marsMission');this.expeditionStage=4}this.position.copy(centers[this.destination]).add(new Vector3(.3,.3,1).normalize().multiplyScalar(approachRadius(this.destination)+1.5));this.orientation.copy(facing(this.position,centers[this.destination]));this.syncAngles();this.surface=null;this.camera='chase';this.fade=1;this.message='Takeoff complete. Back in space; discoveries retained.'}return}
    const k=input.keys;s.yaw-=input.lookX+(input.stickX+Number(k.has('ArrowRight'))-Number(k.has('ArrowLeft')))*dt*1.2;s.pitch=Math.max(-1.1,Math.min(1.1,s.pitch-input.lookY-(input.stickY+Number(k.has('ArrowDown'))-Number(k.has('ArrowUp')))*dt*.8));input.lookX=input.lookY=0
    if(k.has('Space')||input.brake)this.throttle=0
    const forward=Number(k.has('KeyW'))-Number(k.has('KeyS'))+this.throttle,strafe=Number(k.has('KeyD'))-Number(k.has('KeyA'))
    const move=new Vector3(strafe,0,-forward).clampLength(0,1).multiplyScalar(dt*4).applyAxisAngle(up,s.yaw)
    const next=s.position.clone().add(move);if(Math.hypot(next.x,next.z)>155){this.warning='SURVEY BOUNDARY · TURN BACK';return}
    for(const r of rocks){const d=Math.hypot(next.x-r.x,next.z-r.z);if(d<r.r+.4){next.x=s.position.x;next.z=s.position.z;break}}
    const ground=terrainHeight(next.x,next.z,s.body);if(Math.abs(ground-(s.position.y-1.7))<.7){const traveled=Math.hypot(next.x-s.position.x,next.z-s.position.z);s.walked+=traveled;this.actualSpeed=traveled/dt;next.y=ground+1.7;s.position.copy(next)}else this.actualSpeed=0
    if(s.scan!==null){if(this.actualSpeed>.2||Math.hypot(s.position.x,s.position.z-4)>6)s.scan=null;else {s.scan+=dt/3;if(s.scan>=1){s.scan=null;s.scanned=true;this.expeditionStage=2;this.recordScience(s.body==='Moon'?'lunarSurvey':'marsSurvey');this.message='Landmark surveyed. Collect a sample at the beacon, then take off.'}}}
  }
  snapshot(): FlightSnapshot {
    const distances = centers.map((c,i) => this.position.distanceTo(c) - safetyRadius(i))
    const clearance = Math.min(...distances,ringDistance(this.position,centers[6]))
    return {position:this.position.toArray(),heading:this.yaw,speed:this.actualSpeed,throttle:this.throttle,destination:this.destination,
      distance:this.position.distanceTo(centers[this.destination]),clearance,nearest:distances.indexOf(clearance),warning:this.warning,assist:this.assist,
      warp:this.warp ? Math.min(1,this.warp.elapsed/4) : null,scanning:this.scanning,paused:this.paused,camera:this.camera,mission:this.mission,
      journal:this.journal,message:this.message,storageAvailable:this.storageAvailable,boost:this.boosted,
      expedition:this.expedition,expeditionStage:this.expeditionStage,surface:this.surface?{...this.surface,position:this.surface.position.clone()}:null,science:this.science,gravity:this.gravity,fade:this.fade,gapPosition:ringLocal(this.position,centers[6]).toArray()}
  }
}
