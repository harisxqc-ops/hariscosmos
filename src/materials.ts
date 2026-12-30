import * as THREE from 'three'
const linearToSRGB = (value:number) => value <= .0031308 ? value * 12.92 : 1.055 * Math.pow(value, 1 / 2.4) - .055
// A bounded set of nine shared textures survives mode switches without CPU regeneration.
const textureCache = new Map<string, THREE.CanvasTexture>()
// Deterministic, original procedural artwork; no downloaded textures.
export function makeTexture(name: string, base: string) {
  const key = `${name}:${base}`
  const cached = textureCache.get(key)
  if (cached) return cached
  const width=512, height=256
  const canvas=document.createElement('canvas'); canvas.width=width; canvas.height=height
  const ctx=canvas.getContext('2d')!
  const pixels=ctx.createImageData(width,height)
  const color=new THREE.Color(base)
  const earthColors={ice:new THREE.Color('#dbe9ef'),cloud:new THREE.Color('#c4d6e1'),land:new THREE.Color('#568771'),ocean:new THREE.Color('#174b8b')}
  let seed=42
  const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
  for(let y=0;y<height;y++) for(let x=0;x<width;x++) {
    const u=x/width*Math.PI*2,v=y/height*Math.PI
    const n=Math.sin(u*7+Math.cos(v*11)*2)*Math.sin(v*13)+.5*Math.sin(u*19+v*23)+.25*Math.sin(u*43-v*37)
    let r=color.r,g=color.g,b=color.b
    let shade=.82+n*.1+random()*.12
    if(['Jupiter','Saturn','Venus','Uranus','Neptune'].includes(name)) shade=.78+.13*Math.sin(v*38+Math.sin(u*4)*.5)+.08*Math.sin(v*87+n*.6)+random()*.04
    if(name==='Earth') {
      const land=n+Math.sin(u*3+v*4)*.7> .55
      const ice=Math.abs(Math.cos(v))>.965
      const cloud=Math.sin(u*13+v*23+n*2)+Math.cos(u*7-v*19) > 1.35
      const c=ice?earthColors.ice:cloud?earthColors.cloud:land?earthColors.land:earthColors.ocean; r=c.r;g=c.g;b=c.b;shade=.9+random()*.1
    }
    if(name==='Sun') shade=.85+Math.sin(u*67+v*71)*.06+n*.16
    const i=(y*width+x)*4
    pixels.data[i]=Math.min(255,linearToSRGB(r*shade)*255)
    pixels.data[i+1]=Math.min(255,linearToSRGB(g*shade)*255)
    pixels.data[i+2]=Math.min(255,linearToSRGB(b*shade)*255);pixels.data[i+3]=255
  }
  ctx.putImageData(pixels,0,0)
  if(name==='Mercury'||name==='Mars') for(let i=0;i<140;i++) {
    const x=random()*width,y=random()*height,r=2+random()*9
    ctx.fillStyle='rgba(25,17,15,.18)';ctx.beginPath();ctx.ellipse(x,y,r,r*.7,0,0,Math.PI*2);ctx.fill()
    ctx.strokeStyle='rgba(240,210,180,.13)';ctx.stroke()
  }
  if(name==='Jupiter') {ctx.fillStyle='#aa6345';ctx.beginPath();ctx.ellipse(width*.625,height*.6,24,10,.15,0,Math.PI*2);ctx.fill()}
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.wrapS=THREE.RepeatWrapping
  textureCache.set(key, texture)
  return texture
}
