export type SurfaceBody = 'Moon'|'Mars'
export const landmark={x:0,z:4}
export const landing={x:-6,z:32}
export const craters=Array.from({length:22},(_,i)=>({x:i===0?0:Math.sin(i*7.13)*135,z:i===0?-19:Math.cos(i*4.87)*135,r:i===0?21:5+(i*17%22)}))
export function terrainHeight(x:number,z:number,body:SurfaceBody){
  let h=Math.sin(x*.021)*Math.cos(z*.027)*3+Math.sin(x*.085+z*.03)*.65+Math.sin(x*.31)*Math.sin(z*.28)*.13
  for(const crater of craters){const d=Math.hypot(x-crater.x,z-crater.z)/crater.r;if(d<1.5)h+=-Math.exp(-d*d*3)*crater.r*.23+Math.exp(-Math.pow((d-.93)*9,2))*crater.r*.07}
  if(body==='Mars')h+=Math.sin(x*.045+z*.022)*1.5
  const pad=Math.max(0,1-Math.hypot(x,z-32)/10),site=Math.max(0,1-Math.hypot(x,z-4)/6)
  h*=1-Math.max(pad,site)
  return h
}
export const rocks=Array.from({length:240},(_,i)=>({x:Math.sin(i*19.31)*155,z:Math.cos(i*13.77)*155,r:.25+(i*7%13)*.13})).filter(r=>Math.hypot(r.x,r.z-32)>9&&Math.hypot(r.x,r.z-4)>7&&Math.abs(r.x)>3)
export const scienceKey='cosmos.odyssey.science.v3'
export const scienceRecords={
  lunarSurvey:{title:'Lunar crater survey',text:'Impact cratering breaks and redistributes lunar rock. Dark lunar maria are basaltic plains formed by ancient lava. This training crater is fictional, not a mapped landing site.',url:'https://science.nasa.gov/moon/lunar-craters/'},
  lunarSample:{title:'Lunar regolith sample',text:'Repeated impacts fragment lunar surface material into a layer of debris called regolith. The collected specimen is a fictional mission sample, not a chemical analysis.',url:'https://science.nasa.gov/moon/facts/'},
  marsSurvey:{title:'Martian outcrop survey',text:'Mars has a thin atmosphere dominated by carbon dioxide. Geological evidence records a wetter ancient environment. This outcrop is procedurally generated, not a reconstruction of a real rover site.',url:'https://science.nasa.gov/mars/facts/'},
  marsSample:{title:'Martian surface sample',text:'Oxidized iron minerals contribute to the red appearance of Martian rocks, dust and regolith. The game’s sample collection does not identify a real mineral specimen.',url:'https://science.nasa.gov/mars/facts/'},
  ringGap:{title:'Saturn gap transect',text:'The Cassini Division separates Saturn’s A and B rings. It is not entirely empty. The game widens this gap and omits small particles to make arcade flight possible; real spacecraft navigation is far more complex.',url:'https://science.nasa.gov/saturn/facts/'},
  lunarMission:{title:'Lunar expedition returned',text:'Landing, field survey, sample collection and takeoff completed in the illustrative lunar terrain patch.',url:'https://science.nasa.gov/moon/facts/'},
  marsMission:{title:'Mars expedition returned',text:'Landing, field survey, sample collection and takeoff completed in the illustrative Martian terrain patch.',url:'https://science.nasa.gov/mars/facts/'},
}
export type ScienceLog=Partial<Record<keyof typeof scienceRecords,boolean>>
export function readScience():ScienceLog{try{const raw=JSON.parse(localStorage.getItem(scienceKey)||'{}');return Object.fromEntries(Object.keys(scienceRecords).filter(k=>raw?.[k]===true).map(k=>[k,true]))}catch{return{}}}
