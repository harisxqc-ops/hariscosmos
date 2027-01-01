import * as THREE from 'three'
const linearToSRGB = (value:number) => value <= .0031308 ? value * 12.92 : 1.055 * Math.pow(value, 1 / 2.4) - .055
// A bounded set of nine shared textures survives mode switches without CPU regeneration.
const textureCache = new Map<string, THREE.CanvasTexture>()
const hash=(x:number,y:number,z:number)=>{let n=Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(z,2147483647);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295}
function noise(x:number,y:number,z:number){const ix=Math.floor(x),iy=Math.floor(y),iz=Math.floor(z);let fx=x-ix,fy=y-iy,fz=z-iz;fx=fx*fx*(3-2*fx);fy=fy*fy*(3-2*fy);fz=fz*fz*(3-2*fz);let sum=0;for(let a=0;a<2;a++)for(let b=0;b<2;b++)for(let c=0;c<2;c++)sum+=hash(ix+a,iy+b,iz+c)*(a?fx:1-fx)*(b?fy:1-fy)*(c?fz:1-fz);return sum}
function detail(x:number,y:number,z:number){let sum=0,amp=.55;for(let i=0;i<4;i++){sum+=noise(x,y,z)*amp;x=x*2.07+7;y=y*2.07+3;z=z*2.07+11;amp*=.5}return sum}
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
    const nx=Math.sin(v)*Math.cos(u),ny=Math.cos(v),nz=Math.sin(v)*Math.sin(u)
    const terrain=detail(nx*5+11,ny*5+17,nz*5+3),n=(terrain-.5)*3
    let r=color.r,g=color.g,b=color.b
    let shade=.67+terrain*.45+random()*.05
    if(['Jupiter','Saturn','Venus','Uranus','Neptune'].includes(name)) shade=.74+.1*Math.sin(v*38+n*1.4)+.05*Math.sin(v*91+n*2)+terrain*.1
    if(name==='Earth') {
      const land=terrain+Math.sin(u*2+v*3)*.07> .53
      const ice=Math.abs(Math.cos(v))>.965
      const c=ice?earthColors.ice:land?earthColors.land:earthColors.ocean; r=c.r;g=c.g;b=c.b;shade=.65+terrain*.45
    }
    if(name==='Sun') shade=.85+terrain*.1+random()*.08
    const i=(y*width+x)*4
    pixels.data[i]=Math.min(255,linearToSRGB(r*shade)*255)
    pixels.data[i+1]=Math.min(255,linearToSRGB(g*shade)*255)
    pixels.data[i+2]=Math.min(255,linearToSRGB(b*shade)*255);pixels.data[i+3]=255
  }
  ctx.putImageData(pixels,0,0)
  if(['Mercury','Mars','Moon'].includes(name)) for(let i=0;i<(name==='Mars'?180:550);i++) {
    const x=random()*width,y=random()*height,r=1+Math.pow(random(),3)*11
    const gradient=ctx.createRadialGradient(x-r*.2,y-r*.2,r*.1,x,y,r);gradient.addColorStop(0,'rgba(12,12,12,.28)');gradient.addColorStop(.72,'rgba(20,19,18,.2)');gradient.addColorStop(.88,'rgba(222,213,194,.24)');gradient.addColorStop(1,'rgba(100,98,92,0)')
    ctx.fillStyle=gradient;ctx.beginPath();ctx.ellipse(x,y,r,r*.8,0,0,Math.PI*2);ctx.fill()
  }
  if(name==='Jupiter') {ctx.fillStyle='#aa6345';ctx.beginPath();ctx.ellipse(width*.625,height*.6,24,10,.15,0,Math.PI*2);ctx.fill()}
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.wrapS=THREE.RepeatWrapping
  textureCache.set(key, texture)
  return texture
}
export function makeClouds(){const key='clouds';if(textureCache.has(key))return textureCache.get(key)!;const c=document.createElement('canvas');c.width=512;c.height=256;const ctx=c.getContext('2d')!,d=ctx.createImageData(512,256);for(let y=0;y<256;y++)for(let x=0;x<512;x++){const u=x/512*Math.PI*2,v=y/256*Math.PI,n=detail(Math.cos(u)*Math.sin(v)*12+21,Math.cos(v)*12,Math.sin(u)*Math.sin(v)*12),i=(y*512+x)*4;d.data[i]=d.data[i+1]=d.data[i+2]=220;d.data[i+3]=Math.max(0,Math.min(210,(n-.48)*900))}ctx.putImageData(d,0,0);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;textureCache.set(key,t);return t}
