// Short synthesized signals. They bypass the engine bus, which is muted in menus.
const cues={
  notes:{
    count:[[440,0,.16,.5]],go:[[880,0,.5,.6],[1320,0,.5,.25]],
    gate:[[988,0,.07,.2],[1319,.06,.1,.2]],lap:[[784,0,.1,.32],[988,.1,.1,.32],[1319,.2,.22,.32]],
    miss:[[233,0,.2,.35],[196,.17,.28,.35]],
    finish:[[523,0,.16,.4],[659,.14,.16,.4],[784,.28,.16,.4],[1047,.42,.6,.45]],
    end:[[392,0,.18,.35],[330,.17,.4,.35]],bank:[[1047,0,.08,.22],[1568,.07,.2,.22]],
    buy:[[659,0,.09,.3],[988,.09,.26,.3]],tick:[[1750,0,.022,.07]]
  },
  play(name){
    const ctx=sound.ctx,volume=$('volume').value/100*comfort.cues;
    if(!ctx||ctx.state!=='running'||!volume)return;
    for(const [hz,at,length,level] of this.notes[name]){
      const o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime+at+.005;
      o.type='triangle';o.frequency.value=hz;
      g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(level*volume*.5,t+.008);
      g.gain.exponentialRampToValueAtTime(.0004,t+length);
      o.connect(g);g.connect(ctx.destination);o.start(t);o.stop(t+length+.02);
      o.onended=()=>g.disconnect();
    }
  }
};
document.addEventListener('click',e=>{if(e.target.closest?.('button'))cues.play('tick')});
