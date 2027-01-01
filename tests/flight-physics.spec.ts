import { test, expect } from '@playwright/test'
import { Vector3 } from 'three'
import { centers, FlightModel, newInput, protectedMove, safetyRadius, scanRadius } from '../src/flight/model'

test('swept collision blocks tunneling and recovers from inside every protected body',()=>{
  centers.forEach((center,i)=>{
    const radius=safetyRadius(i),start=center.clone().add(new Vector3(0,radius+20,0)),end=center.clone().add(new Vector3(0,-radius-20,0))
    const result=protectedMove(start,end,new Vector3(0,-1000,0))
    expect(result.position.distanceTo(center)).toBeGreaterThanOrEqual(radius)
    expect(result.contact).toBe(i)
    const recovered=protectedMove(center,center,new Vector3())
    expect(recovered.position.distanceTo(center)).toBeGreaterThanOrEqual(radius)
  })
})
test('all 81 warp routes remain collision-safe and arrive in scan range',()=>{
  for(let source=0;source<centers.length;source++)for(let target=0;target<centers.length;target++){
    const model=new FlightModel(),input=newInput()
    model.position.copy(centers[source]).add(new Vector3(0,0,safetyRadius(source)+2))
    model.select(target);model.startWarp()
    let minimumClearance=Infinity
    for(let frame=0;frame<260;frame++){
      model.update(1/60,input)
      centers.forEach((center,i)=>{minimumClearance=Math.min(minimumClearance,model.position.distanceTo(center)-safetyRadius(i))})
    }
    expect(minimumClearance,`route ${source}→${target} clearance`).toBeGreaterThanOrEqual(-.00001)
    expect(model.warp).toBeNull()
    expect(model.position.distanceTo(centers[target]),`arrival ${source}→${target}`).toBeLessThan(scanRadius(target))
  }
})
test('orbit safety, interrupted scans, pause, mission completion and recovery reset',()=>{
  const model=new FlightModel(),input=newInput()
  model.startWarp();for(let i=0;i<260;i++)model.update(1/60,input)
  expect(model.mission).toBe(2)
  model.toggleAssist();model.startScan();for(let i=0;i<60;i++)model.update(1/60,input)
  model.paused=true;const paused=model.position.clone(),progress=model.scanning
  for(let i=0;i<120;i++)model.update(1/60,input)
  expect(model.position.equals(paused)).toBeTruthy();expect(model.scanning).toBe(progress)
  model.paused=false;input.keys.add('KeyD');model.update(1/60,input);input.keys.clear()
  expect(model.assist).toBeFalsy();expect(model.scanning).toBeNull()
  model.toggleAssist();model.startScan()
  for(let i=0;i<220;i++){model.update(1/60,input);expect(model.snapshot().clearance).toBeGreaterThanOrEqual(0)}
  expect(model.journal.Saturn.scanned).toBeTruthy();expect(model.mission).toBe(3)
  model.select(3);model.startWarp();for(let i=0;i<260;i++)model.update(1/60,input)
  expect(model.mission).toBe(4)
  model.reset();expect(model.mission).toBe(0);expect(model.journal.Saturn.scanned).toBeTruthy();expect(model.snapshot().clearance).toBeGreaterThan(0)
})

test('boost reaches arcade cruise speed in clear space and braking stops it',()=>{
  const model=new FlightModel(),input=newInput()
  model.position.set(0,30,0);model.setThrottle(1);input.boost=true
  for(let i=0;i<90;i++)model.update(1/60,input)
  expect(model.snapshot().speed).toBeGreaterThan(8)
  input.boost=false;input.brake=true
  for(let i=0;i<90;i++)model.update(1/60,input)
  expect(model.snapshot().speed).toBeLessThan(.2)
})
