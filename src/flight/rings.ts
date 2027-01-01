import { Vector3 } from 'three'
export const ringTilt = 26.7 * Math.PI / 180
export const ringBands = [[1.4,1.65],[1.69,1.9],[3,3.7]] as const
export const ringOuter = 3.7 * 1.55
export const gapRadius = (1.9+3)/2*1.55
export const shipRadius = .7
const c=Math.cos(ringTilt),s=Math.sin(ringTilt)
export function ringLocal(p:Vector3,center:Vector3){const x=p.x-center.x,y=p.y-center.y;return new Vector3(c*x+s*y,-s*x+c*y,p.z-center.z)}
export function ringWorld(p:Vector3,center:Vector3){return new Vector3(c*p.x-s*p.y,s*p.x+c*p.y,p.z).add(center)}
export function ringDistance(p:Vector3,center:Vector3,margin=shipRadius){
  const q=ringLocal(p,center),r=Math.hypot(q.x,q.z)
  return Math.min(...ringBands.map(([lo,hi])=>Math.hypot(Math.max(lo*1.55-r,0,r-hi*1.55),Math.max(Math.abs(q.y)-.025,0))-margin))
}
export function protectRings(from:Vector3,to:Vector3,center:Vector3,velocity:Vector3,margin=shipRadius){
  let start=from.clone()
  if(ringDistance(start,center,margin)<0){const q=ringLocal(start,center);q.y=(q.y<0?-1:1)*(margin+.03);start=ringWorld(q,center)}
  const delta=to.clone().sub(start),steps=Math.max(1,Math.ceil(delta.length()/.12))
  for(let i=1;i<=steps;i++){
    const t=i/steps,p=start.clone().addScaledVector(delta,t)
    if(ringDistance(p,center,margin)<0){
      let low=(i-1)/steps,high=t
      for(let j=0;j<14;j++){const mid=(low+high)/2;if(ringDistance(start.clone().addScaledVector(delta,mid),center,margin)<0)high=mid;else low=mid}
      velocity.multiplyScalar(.1)
      return {position:start.addScaledVector(delta,Math.max(0,low-.0001)),hit:true}
    }
  }
  return {position:to,hit:false}
}
