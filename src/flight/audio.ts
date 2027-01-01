/** Original synthesized effects. No samples, downloads, or music. */
export type Cue='launch'|'warp'|'orbit'|'land'|'takeoff'|'scan'|'alert'|'step'
export class FlightAudio {
  private context:AudioContext|null=null
  private master:GainNode|null=null
  private hum:OscillatorNode|null=null
  private humGain:GainNode|null=null
  private previous:Cue|null=null
  private stepAt=0
  constructor(public volume=.35,public muted=false){}
  private start(){
    if(this.context)return this.context
    try{
      const ctx=new AudioContext(),master=ctx.createGain();master.gain.value=this.muted?0:this.volume;master.connect(ctx.destination)
      const hum=ctx.createOscillator(),gain=ctx.createGain(),filter=ctx.createBiquadFilter();hum.type='sawtooth';hum.frequency.value=52;filter.type='lowpass';filter.frequency.value=180;gain.gain.value=0;hum.connect(filter).connect(gain).connect(master);hum.start()
      this.context=ctx;this.master=master;this.hum=hum;this.humGain=gain
    }catch{return null}
    return this.context
  }
  unlock(){void this.start()?.resume()}
  setVolume(value:number){this.volume=Math.max(0,Math.min(1,value));this.master?.gain.setTargetAtTime(this.muted?0:this.volume,this.context!.currentTime,.04)}
  setMuted(value:boolean){this.muted=value;this.setVolume(this.volume)}
  engine(throttle:number,paused:boolean){if(!this.context||!this.hum||!this.humGain)return;const t=this.context.currentTime;this.hum.frequency.setTargetAtTime(48+throttle*72,t,.09);this.humGain.gain.setTargetAtTime(paused?0:.006+throttle*.045,t,.12)}
  cue(kind:Cue){
    const ctx=this.start();if(!ctx||this.muted)return
    const now=ctx.currentTime
    if(kind==='step'&&now-this.stepAt<.25)return
    if(kind==='step')this.stepAt=now
    if(kind===this.previous&&kind==='alert')return
    this.previous=kind;setTimeout(()=>{if(this.previous===kind)this.previous=null},600)
    const settings:Record<Cue,[number,number,number,string]>={launch:[95,190,.48,'sawtooth'],warp:[75,650,.8,'sawtooth'],orbit:[360,520,.24,'sine'],land:[220,80,.55,'triangle'],takeoff:[90,280,.65,'sawtooth'],scan:[660,920,.28,'sine'],alert:[520,390,.19,'square'],step:[80,42,.09,'triangle']}
    const [from,to,duration,wave]=settings[kind]
    const osc=ctx.createOscillator(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();osc.type=wave as OscillatorType;osc.frequency.setValueAtTime(from,now);osc.frequency.exponentialRampToValueAtTime(Math.max(20,to),now+duration);filter.type='lowpass';filter.frequency.value=kind==='step'?180:kind==='warp'?850:650;gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(kind==='step'?.035:.11,now+.025);gain.gain.exponentialRampToValueAtTime(.0001,now+duration);osc.connect(filter).connect(gain).connect(this.master!);osc.start(now);osc.stop(now+duration+.02)
  }
  dispose(){if(this.context){void this.context.close();this.context=null}}
}
