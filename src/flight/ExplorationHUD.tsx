import { useState } from 'react'
import { FlightModel, scanRadius, type Expedition, type FlightSnapshot } from './model'
import { scienceRecords, type ScienceLog } from './terrain'

export function ScienceArchive({science}:{science:ScienceLog}){
  const [selected,setSelected]=useState<keyof ScienceLog>('lunarSurvey'),record=scienceRecords[selected]
  return <section className="science-archive"><h3>Field science archive</h3><div className="science-tabs">{Object.entries(scienceRecords).map(([key,r])=><button key={key} aria-pressed={selected===key} onClick={()=>setSelected(key as keyof ScienceLog)}>{r.title}<small>{science[key as keyof ScienceLog]?'RECORDED':'LOCKED'}</small></button>)}</div><article aria-live="polite"><h4>{record.title}</h4>{science[selected]?<><p>{record.text}</p><a href={record.url} target="_blank" rel="noreferrer">NASA scientific source ↗</a></>:<p>Complete the related fieldwork to unlock this scientific record. Samples and landing sites are fictional training assets.</p>}</article></section>
}
const descriptions:Record<Exclude<Expedition,'saturn'>,string[]>={
  lunar:['Warp to the Moon. Enter orbit and stabilize, then request landing.','Landed: walk to the crater beacon (at least 12 local m), stop, and survey.','Survey recorded. Collect a sample at the beacon.','Sample secured. Take off to complete the expedition.','Lunar expedition complete. Field records saved locally.'],
  mars:['Warp to Mars. Enter orbit and stabilize, then request landing.','Landed: walk to the outcrop beacon (at least 12 local m), stop, and survey.','Survey recorded. Collect a sample at the beacon.','Sample secured. Take off to complete the expedition.','Mars expedition complete. Field records saved locally.'],
  rings:['Reach Saturn, then plot the ring-gap approach. Saturn has no landable surface.','Raise throttle gently to fly through the two gap markers. Stay on the plotted heading.','Passage confirmed. Brake to below 0.5 u/s and scan the gap structure.','Ring-gap expedition complete. The passage and survey are recorded.'],
}
export default function ExplorationHUD({model,snapshot,command,disabled}:{model:FlightModel;snapshot:FlightSnapshot;command:(f:()=>void)=>void;disabled:boolean}){
  const s=snapshot.surface,near=snapshot.distance<scanRadius(snapshot.destination),canLand=[4,9].includes(snapshot.destination)&&snapshot.assist&&near&&snapshot.speed<.8
  const siteDistance=s?Math.hypot(s.position.x,s.position.z-4):0
  return <>
    {!s&&<div className="expedition-picker flight-glass"><label>EXPEDITION<select aria-label="Expedition" value={snapshot.expedition} disabled={disabled||!!model.gapCourse} onChange={e=>command(()=>model.chooseExpedition(e.target.value as Expedition))}><option value="saturn">Original Saturn mission</option><option value="lunar">Lunar landing & survey</option><option value="mars">Mars field exploration</option><option value="rings">Saturn ring-gap expedition</option></select></label><label className="gravity-toggle"><input type="checkbox" aria-label="Arcade gravity" checked={snapshot.gravity} disabled={disabled} onChange={e=>command(()=>{model.gravity=e.target.checked})}/>Arcade gravity</label></div>}
    {snapshot.expedition!=='saturn'&&<section className="expedition-mission"><span className="flight-eyebrow">FIELD EXPEDITION · {snapshot.expeditionStage+1}</span><h1>{snapshot.expedition==='lunar'?'The quiet frontier.':snapshot.expedition==='mars'?'Beyond the red horizon.':'Between the rings.'}</h1><p>{descriptions[snapshot.expedition][snapshot.expeditionStage]}</p></section>}
    {s&&<div className="surface-telemetry flight-glass"><strong>{s.body.toUpperCase()} / {s.phase.toUpperCase()}</strong><span>Beacon {siteDistance.toFixed(1)} m · Walked {s.walked.toFixed(1)} m</span><small>Local training terrain · approximate metres · fictional site</small></div>}
    <div className="exploration-actions">
      {!s&&[4,9].includes(snapshot.destination)&&<button disabled={disabled||!canLand} onClick={()=>command(()=>model.land())}>Land on {snapshot.destination===9?'Moon':'Mars'}</button>}
      {s?.phase==='walking'&&<><button disabled={disabled||siteDistance>=6||s.walked<12||snapshot.speed>=.5||s.scan!==null} onClick={()=>command(()=>model.survey())}>{s.scan!==null?`Surveying ${Math.round(s.scan*100)}%`:'Survey landmark'}</button><button disabled={disabled||!s.scanned||siteDistance>=6||s.sampled} onClick={()=>command(()=>model.collectSample())}>{s.sampled?'Sample secured':'Collect sample'}</button><button disabled={disabled} onClick={()=>command(()=>model.takeoff())}>Take off</button></>}
      {!s&&snapshot.expedition==='rings'&&<><button disabled={disabled||!near||!!model.gapCourse} onClick={()=>command(()=>model.plotGap())}>Plot ring-gap course</button><button disabled={disabled||snapshot.expeditionStage!==2||snapshot.speed>=.5||model.gapScan!==null} onClick={()=>command(()=>model.survey())}>{model.gapScan!==null?'Surveying gap…':'Scan gap structure'}</button><span>Gap widened for flight · real rings contain particles</span></>}
    </div>
  </>
}
