import { TAU, enemyType, mapForWave, wavePlan, ENEMIES, COMMANDER } from '../core.js';
import { SCREEN_SMOKE_CHANCE } from './constants.js';
import { createVehicle } from './vehicles.js';
import { createGun } from './guns.js';
export function createWaves(runtime){
  const {g,settings,renderer,sound,$,pad,t}=runtime;
  const announce=(...args)=>runtime.announce(...args);
function enemySpawnBounds(radius){
  const margin=radius*1.6+48,left=g.testRange?0:g.camera.x,top=g.testRange?0:g.camera.y;
  const width=g.testRange?g.world.width:g.viewport.width/g.camera.zoom,height=g.testRange?g.world.height:g.viewport.height/g.camera.zoom;
  return {left:left-margin,top:top-margin,right:left+width+margin,bottom:top+height+margin};
}
function nextWave(){
  if(g.mode==='missions'){runtime.beginMission();return;}
  g.wave++;g.plan=wavePlan(g.wave,settings.difficulty);g.spawnRemaining=g.plan.count;g.spawnIndex=0;g.spawnTimer=2.4;g.waveWait=-1;
  runtime.startStatisticsWave();
  g.specialBossPending=g.plan.specialBoss;
  g.map=mapForWave(g.wave);g.decals=[];g.treadMarks=[];g.wreckSmoke=[];g.particles=g.particles.filter(particle=>!particle.smoke);renderer.setMap(g.map);runtime.buildProps();
  renderer.mapLabel=t(`map.${g.map.layout}`);$('sector-name').textContent=renderer.mapLabel;
  $('wave').innerHTML=`${t('hud.wave')} <b>${pad(g.wave,2)}</b>`;
  const boss=g.plan.boss&&!g.plan.specialBoss;
  announce(t(boss?'wave.bossTag':'wave.enemyTag'),t(boss?'wave.bossTitle':'wave.title',{wave:pad(g.wave,2)}),`${renderer.mapLabel} · ${t(boss?'wave.bossNote':g.wave===1?'wave.firstNote':'wave.note')}`,3.2);
  sound.play(boss?'alert':'wave');
  if(boss)runtime.spawnEnemy('boss');
  sound.setMusicScene(boss?'boss':'waves');
}
function spawnEnemy(forced){
  const specialBoss=forced==='commander';
  const type=specialBoss?'boss':forced||(g.mission?.spawnTypes?g.mission.spawnTypes[g.spawnIndex]:enemyType(g.wave,g.spawnIndex));
  const stats=ENEMIES[type],health=(stats.health+stats.healthPerWave*g.wave)*g.plan.health;
  const p=g.player,left=g.testRange?0:g.camera.x,top=g.testRange?0:g.camera.y;
  const width=g.testRange?g.world.width:g.viewport.width/g.camera.zoom,height=g.testRange?g.world.height:g.viewport.height/g.camera.zoom;let x,y;
  if(g.mission){
    const point=runtime.missionSpawnPoint(specialBoss?COMMANDER.radius:stats.radius);
    if(!point)return null;
    ({x,y}=point);
  }else{
  const bounds=enemySpawnBounds(specialBoss?COMMANDER.radius:stats.radius);
  // Spawn just beyond the camera rather than at distant map edges to keep wave pacing.
  for(let attempt=0;attempt<32;attempt++){
    const side=Math.floor(Math.random()*4);
    x=side===0?bounds.left:side===1?bounds.right:left+60+Math.random()*Math.max(0,width-120);
    y=side===2?bounds.top:side===3?bounds.bottom:top+110+Math.random()*Math.max(0,height-170);
    if(Math.hypot(x-p.x,y-p.y)>(g.testRange?.distance??300)&&!g.geometry?.inWater(x,y,30)&&!g.geometry?.inBuilding(x,y,(specialBoss?COMMANDER.radius:stats.radius)+22))break;
  }
  }
  if(specialBoss&&g.map.environment?.time!=='night'){
    g.map={...g.map,environment:{...g.map.environment,time:'night'}};renderer.setMap(g.map);
  }
  const enemy={x,y,type,health,maxHealth:health,speed:(stats.speed+Math.min(g.wave*stats.speedPerWave,stats.speedWaveCap))*stats.speedMultiplier,points:stats.points,radius:stats.radius,angle:Math.atan2(p.y-y,p.x-x),turret:0,cooldown:stats.initialCooldown+Math.random()*stats.initialRandom,charge:0,hit:0,seed:Math.random()*TAU};
  if(specialBoss){
    enemy.specialBoss=true;enemy.health*=COMMANDER.healthMultiplier;enemy.maxHealth=enemy.health;
    enemy.speed=COMMANDER.speed;enemy.radius=COMMANDER.radius;enemy.points*=COMMANDER.healthMultiplier;
    enemy.turret=enemy.angle;enemy.cannonAngle=enemy.angle;enemy.phase='entry';enemy.shotsFired=0;
    enemy.damageStage=0;enemy.damageFires=[];
  }
  if(type==='tank'){
    enemy.smokeScreen=Math.random()<SCREEN_SMOKE_CHANCE;
    if(enemy.smokeScreen){enemy.screenSmokeTimer=0;runtime.emitScreenSmoke(enemy);}
  }
  enemy.movingVehicle=createVehicle(type,specialBoss);enemy.gun=createGun(type,specialBoss);
  enemy.movingVehicle.initialize(enemy);
  if(enemy.gun)enemy.gun.initialize(enemy);
  if(g.testRange){enemy.health*=g.testRange.health;enemy.maxHealth=enemy.health;}
  g.enemies.push(enemy);if(!forced)g.spawnIndex++;return enemy;
}
  return {nextWave,spawnEnemy,enemySpawnBounds};
}
