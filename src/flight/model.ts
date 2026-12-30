import { Euler, Matrix4, Quaternion, Vector3 } from 'three'
import { bodies } from '../data'

export const centers = bodies.map(b => new Vector3(Math.cos(b.phase) * b.orbit, 0, Math.sin(b.phase) * b.orbit))
// Includes the complete spacecraft and, for Saturn, every ring band.
export const safetyRadius = (i: number) => bodies[i].radius * (i === 6 ? 2.3 : 1.08) + .7
export const scanRadius = (i: number) => safetyRadius(i) + 2.8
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
export type FlightInput = { keys: Set<string>; lookX: number; lookY: number; stickX: number; stickY: number; boost: boolean; brake: boolean }
export const newInput = (): FlightInput => ({ keys: new Set(), lookX: 0, lookY: 0, stickX: 0, stickY: 0, boost: false, brake: false })
export const clearInput = (input: FlightInput) => { input.keys.clear(); input.lookX = input.lookY = input.stickX = input.stickY = 0; input.boost = input.brake = false }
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
  const next = start.addScaledVector(delta, earliest)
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
  return { position: next, contact }
}

export type FlightSnapshot = {
  position: number[]; heading: number; speed: number; throttle: number; destination: number; distance: number;
  clearance: number; nearest: number; warning: string; assist: boolean; warp: number | null;
  scanning: number | null; paused: boolean; camera: 'chase' | 'cockpit'; mission: number;
  journal: Journal; message: string; storageAvailable: boolean; boost: boolean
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
    if (this.warp || i < 0 || i >= bodies.length) return
    if (i !== this.destination) { this.assist = false; this.scanning = null; this.aligning = false }
    this.destination = i
  }
  setThrottle(value: number) { if (!this.paused && !this.warp) { this.throttle = Math.max(0, Math.min(1, value)); if (value > 0) this.leaveAssist() } }
  leaveAssist() { this.assist = false; this.scanning = null }
  togglePause() { this.paused = !this.paused }
  toggleCamera() { this.camera = this.camera === 'chase' ? 'cockpit' : 'chase' }
  align() { if (!this.paused && !this.warp) { this.leaveAssist(); this.aligning = true; this.throttle = 0; this.velocity.set(0, 0, 0) } }
  startWarp() {
    if (this.paused || this.warp) return
    const target = centers[this.destination]
    this.leaveAssist(); this.aligning = false; this.throttle = 0; this.velocity.set(0, 0, 0)
    const end = target.clone().add(new Vector3(.3, .3, 1).normalize().multiplyScalar(safetyRadius(this.destination) + 1.5))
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
    this.position.copy(centers[3]).add(new Vector3(0, 1.2, 3.5)); this.velocity.set(0, 0, 0)
    this.orientation.copy(facing(this.position, centers[6])); this.syncAngles()
    this.throttle = 0; this.destination = 6; this.paused = false; this.camera = 'chase'
    this.assist = false; this.aligning = false; this.warp = null; this.scanning = null
    this.mission = 0; this.ringSurvey = false; this.warning = ''; this.boosted = false; this.actualSpeed = 0
    this.message = 'Flight reset near Earth. Your discoveries are still in the log.'
  }
  update(dt: number, input: FlightInput) {
    if (this.paused) { input.lookX = input.lookY = 0; return }
    dt = Math.min(dt, .05); this.simulationTime += dt; this.warning = ''
    const k = input.keys
    const steering = Math.abs(input.lookX) + Math.abs(input.lookY) + Math.abs(input.stickX) + Math.abs(input.stickY) > .001 || ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].some(x => k.has(x))
    const manual = steering || ['KeyW','KeyS','KeyA','KeyD','KeyQ','KeyE','Space'].some(x => k.has(x)) || input.brake
    if (manual && !this.warp) { this.leaveAssist(); this.aligning = false }
    const before = this.position.clone()
    let next = before.clone()
    this.boosted = (input.boost || k.has('ShiftLeft') || k.has('ShiftRight')) && !this.assist && !this.warp
    if (this.warp) {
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
      const r = safetyRadius(this.destination) + 1.3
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
  }
  snapshot(): FlightSnapshot {
    const distances = centers.map((c,i) => this.position.distanceTo(c) - safetyRadius(i))
    const clearance = Math.min(...distances)
    return {position:this.position.toArray(),heading:this.yaw,speed:this.actualSpeed,throttle:this.throttle,destination:this.destination,
      distance:this.position.distanceTo(centers[this.destination]),clearance,nearest:distances.indexOf(clearance),warning:this.warning,assist:this.assist,
      warp:this.warp ? Math.min(1,this.warp.elapsed/4) : null,scanning:this.scanning,paused:this.paused,camera:this.camera,mission:this.mission,
      journal:this.journal,message:this.message,storageAvailable:this.storageAvailable,boost:this.boosted}
  }
}
