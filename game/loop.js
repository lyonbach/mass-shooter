import { hullWarningLit } from './constants.js';

export function createLoop(runtime){
  const {g,sound,renderer}=runtime;
  function frame(time){
    const dt=Math.min((time-(runtime.lastTime||time))/1000,.05);runtime.lastTime=time;
    if(!document.hidden){
      sound.setListener?.({x:g.player.x,y:g.player.y,panDistance:g.viewport.width*.35});
      if(g.state==='playing'){g.visualTime+=dt;runtime.update(dt);runtime.updateEffects(dt);}
      else if(g.state==='ready'||g.state==='over'){if(!matchMedia('(prefers-reduced-motion:reduce)').matches)g.visualTime+=dt;runtime.updateEffects(dt);}
      if(g.state==='playing')sound.updateMissileExhaust?.(g.bullets,g.player,g.viewport.width);
      sound.update(g.state==='playing'?Math.hypot(g.player.vx,g.player.vy)/300:0,runtime.upgrades.engine||0);
      renderer.draw(g,dt,runtime.upgrades);
    }else sound.stopMissileExhaust?.();
    sound.updateMuskieGenerator?.(!document.hidden && g.state==='playing' ? g.enemies : []);
    sound.updateHullWarning?.(!document.hidden && g.state==='playing' ? g.player.health/g.player.maxHealth : 0, hullWarningLit(g.time));
    requestAnimationFrame(frame);
  }
  return {frame};
}
