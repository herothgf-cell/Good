/** Push-to-talk recorder for the child talk: one short clip, kept in memory only until it is sent. */
export class TalkRecorder {
 private stream:MediaStream|null=null;private recorder:MediaRecorder|null=null;private chunks:Blob[]=[];private timer:ReturnType<typeof setTimeout>|undefined;private mime='';
 constructor(private readonly changed:()=>void){}
 async start():Promise<boolean>{
  this.cancel();
  if(typeof navigator==='undefined'||!navigator.mediaDevices?.getUserMedia||typeof MediaRecorder==='undefined')return false;
  try{
   const mime=['audio/webm;codecs=opus','audio/mp4','audio/webm','audio/ogg;codecs=opus'].find(type=>MediaRecorder.isTypeSupported(type));if(!mime)return false;
   this.stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true},video:false});
   this.recorder=new MediaRecorder(this.stream,{mimeType:mime,audioBitsPerSecond:64000});this.mime=mime.split(';')[0]!;this.chunks=[];
   this.recorder.ondataavailable=event=>{if(event.data.size)this.chunks.push(event.data);};
   this.recorder.start(250);
   // A child may forget to stop: after ten seconds the button asks them to finish.
   this.timer=setTimeout(()=>{if(this.recorder?.state==='recording')this.recorder.pause();this.changed();},10000);
   return true;
  }catch{this.cancel();return false;}
 }
 async finish():Promise<{mime:string;base64:string}|null>{
  const recorder=this.recorder;if(!recorder)return null;
  clearTimeout(this.timer);
  await new Promise<void>(resolve=>{recorder.onstop=()=>resolve();if(recorder.state==='inactive')resolve();else recorder.stop();});
  const blob=new Blob(this.chunks,{type:this.mime}),mime=this.mime;this.cancel();
  if(!blob.size||blob.size>512000)return null;
  const bytes=new Uint8Array(await blob.arrayBuffer());let binary='';
  for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return {mime,base64:btoa(binary)};
 }
 cancel():void{
  clearTimeout(this.timer);this.timer=undefined;
  if(this.recorder){this.recorder.ondataavailable=null;this.recorder.onstop=null;if(this.recorder.state!=='inactive')try{this.recorder.stop();}catch{/* already closed */}}
  this.stream?.getTracks().forEach(track=>track.stop());this.stream=null;this.recorder=null;this.chunks=[];
 }
}
