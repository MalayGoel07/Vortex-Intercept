export function createStormAudio(a,out){
  const load=f=>fetch(`${import.meta.env.BASE_URL}${f}`).then(r=>{
    if(!r.ok||r.headers.get('content-type')?.includes('html'))throw new Error('file missing: public/'+f);return r.arrayBuffer();})
    .then(b=>a.decodeAudioData(b)).then(b=>(console.log('audio loaded:',f),b)),live=[];
  const gain=(to,v=0)=>{const g=a.createGain();g.gain.value=v;g.connect(to);return g;};
  const rainGain=gain(out),bus=a.createDynamicsCompressor();bus.connect(out);
  // limiter only: catches overlapping peaks without squashing the thunder
  bus.threshold.value=-4;bus.knee.value=4;bus.ratio.value=20;bus.attack.value=.003;
  // loudest half second of a clip, used to level quiet recordings
  const level=b=>{const d=b.getChannelData(0),w=b.sampleRate/2|0;let m=1e-4;
    for(let i=0;i<d.length;i+=w){let s=0;for(let j=i;j<i+w&&j<d.length;j++)s+=d[j]*d[j];m=Math.max(m,Math.sqrt(s/w));}return m;};
  // [file, silent lead-in to skip (s)] for close, medium, far
  const clips=[['t1.mp3',1.1],['534023__fission9__thunderclap.wav',.7],['581124__fission9__distant-thunder-3.wav',.45]];
  clips.forEach(c=>load(c[0]).then(b=>{c[2]=b;c[3]=.35/level(b);}).catch(console.warn));
  load('rain.wav').then(b=>{
    const f=b.sampleRate/2|0,len=b.length-f,loop=a.createBuffer(b.numberOfChannels,len,b.sampleRate);
    for(let c=0;c<b.numberOfChannels;c++){const s=b.getChannelData(c),d=loop.getChannelData(c);d.set(s.subarray(0,len));
      for(let i=0;i<f;i++){const k=i/f*Math.PI/2;d[i]=s[i]*Math.sin(k)+s[len+i]*Math.cos(k);}}
    // two detuned, offset copies hide the short loop
    for(const[rate,at]of[[1,0],[.93,.5]]){const s=a.createBufferSource();s.buffer=loop;s.loop=true;s.playbackRate.value=rate;s.connect(rainGain);s.start(0,loop.duration*at);}
  }).catch(console.warn);
  const api={
    rain(amt){rainGain.gain.setTargetAtTime(amt*.7,a.currentTime,.4);},
    thunder(d){const[file,skip,clap,norm]=clips[d<400?0:d<900?1:2];console.log('thunder',Math.round(d),'m',file,clap?a.state:'not loaded');
      if(!clap||a.state!=='running')return;if(live.length>2)live.shift().stop();
      const s=a.createBufferSource(),f=a.createBiquadFilter(),g=gain(bus),t=a.currentTime+d/343;
      s.buffer=clap;s.playbackRate.value=.9+Math.random()*.2;f.frequency.value=Math.max(1200,16000*Math.exp(-d/1200));
      g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(norm/(1+d/1000),t+.03);
      s.connect(f).connect(g);s.start(t,skip);live.push(s);s.onended=()=>{const i=live.indexOf(s);if(i>=0)live.splice(i,1);};}};
  window.testThunder=api.thunder;
  return api;
}