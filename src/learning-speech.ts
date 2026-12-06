/** Reads fixed Korean lesson text with the device's own voice. Nothing leaves the device and nothing is recorded. */
export interface SpeakerPort {
 /** False when the device clearly has no Korean voice. Unknown (voices not loaded yet) counts as available. */
 available():boolean;
 /** Starts reading; returns false when the device cannot speak Korean. */
 speak(text:string,slow?:boolean):boolean;
 stop():void;
}
type Synth=Pick<SpeechSynthesis,'speak'|'cancel'|'getVoices'>;
const korean=(voice:SpeechSynthesisVoice)=>voice.lang.replace('_','-').toLowerCase().startsWith('ko');
export class KoreanSpeaker implements SpeakerPort {
 constructor(private readonly synth:()=>Synth|undefined=()=>typeof speechSynthesis==='undefined'?undefined:speechSynthesis,
  private readonly make:(text:string)=>SpeechSynthesisUtterance=text=>new SpeechSynthesisUtterance(text)){
  // Some browsers fill the voice list only after the first request.
  try{this.synth()?.getVoices();}catch{/* no voices yet */}
 }
 private voice():SpeechSynthesisVoice|null|undefined{
  const synth=this.synth();if(!synth)return undefined;
  let voices:SpeechSynthesisVoice[]=[];try{voices=synth.getVoices();}catch{return null;}
  if(!voices.length)return null;
  return voices.find(v=>korean(v)&&v.localService)??voices.find(korean);
 }
 available():boolean{return this.voice()!==undefined;}
 speak(text:string,slow=false):boolean{
  const synth=this.synth(),voice=this.voice();if(!synth||voice===undefined||!text.trim())return false;
  try{
   synth.cancel();
   const utterance=this.make(text.slice(0,80));utterance.lang='ko-KR';if(voice)utterance.voice=voice;utterance.rate=slow?.55:.85;utterance.pitch=1;
   synth.speak(utterance);return true;
  }catch{return false;}
 }
 stop():void{try{this.synth()?.cancel();}catch{/* nothing to stop */}}
}
