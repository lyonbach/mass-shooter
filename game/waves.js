import { TAU, jetFlightChance, jetFlightTactic, enemyType, earlyJetEncounter, mapForWave, wavePlan, regionalBoss, MAPS, ENEMIES, COMMANDER, JETS, OTRERA, QUARRY_CRAWLER, KARI, BOREALIS, namedBossForWave } from '../core.js';
import { SCREEN_SMOKE_CHANCE } from './constants.js';
import { createVehicle, formJetFlight } from './vehicles.js';
import { corridorSpawnPoint } from './test-range.js';
import { createGun } from './guns.js';
export function createWaves(runtime){
  const {g,settings,renderer,sound,$,pad,t}=runtime;
  const announce=(...args)=>runtime.announce(...args);
function enemySpawnBounds(radius){
  const margin=radius*1.6+48,left=g.camera.x,top=g.camera.y;
  const width=g.viewport.width/g.camera.zoom,height=g.viewport.height/g.camera.zoom;
  return {left:left-margin,top:top-margin,right:left+width+margin,bottom:top+height+margin};
}
function prepareJetWave(random=Math.random){
  let chance=g.jetWave?.appeared?g.jetWave.chance/2:1;
  if(chance<.25)chance=1;
  g.jetWave={chance,allowed:chance===1||random()<chance,appeared:false};
}
function nextWave(){
  if(g.mode==='missions'){runtime.beginMission();return;}
  const firstWave=g.wave===0||(g.practice&&g.wave===runtime.startWave-1);
  const previousTurn=firstWave?undefined:g.map.layoutTurn;
  const seed=Math.floor(Math.random()*4294967296);
  const layoutTurn=previousTurn===undefined?seed%4:(previousTurn+1+seed%3)%4;
  g.wave++;g.map={...mapForWave(g.wave),seed,layoutTurn};
  const reinforcements=g.wave<=MAPS.length?g.map.reinforcements:null;
  g.plan=wavePlan(g.wave,settings.difficulty,reinforcements??{});
  prepareJetWave();
  g.plan.surpriseJet=earlyJetEncounter(g.wave,g.plan.count,Math.random,g.map.tiles?.biome??g.map.layout);
  if(g.plan.surpriseJet)g.plan.count++;
  g.waveCheckpoint=structuredClone({
    map:g.map,plan:g.plan,jetWave:g.jetWave,player:g.player,pickups:g.pickups,
    upgrades:runtime.upgrades,score:g.score,kills:g.kills,time:g.time,jetTraffic:g.jetTraffic
  });
  if(!g.practice)runtime.saveWaveCheckpoint();
  beginWaveAttempt();
}
// The previous wave can end anywhere, including where the sea is now.
function placeOnShore(){
  const p=g.player,{landing}=g.geometry;
  p.x=landing.x;p.y=landing.y;p.vx=p.vy=0;
  Object.assign(g.pointer,{x:p.x,y:p.y-150});
  runtime.updateCamera(0,true);
}
// Helper lines still waiting belong to the previous wave. A first sighting that was never shown may be announced again.
function clearRadioQueue(){
  const p=g.player;
  for(const key of p.radioQueue)delete p.radioSeen[key];
  p.radioQueue=[];
}
function beginWaveAttempt(){
  clearRadioQueue();
  g.spawnRemaining=g.plan.count;g.spawnIndex=0;g.spawnTimer=2.4;g.waveWait=-1;
  runtime.startStatisticsWave();
  g.specialBossPending=g.plan.specialBoss;
  const namedBoss=!g.mission&&g.plan.boss&&!g.plan.specialBoss?namedBossForWave(g.wave):null;
  // Kári fights over one big frozen lake with only a few trees around it.
  if(namedBoss==='kari')g.map={...g.map,environment:{...g.map.environment,...KARI.arena}};
  // The shore keeps its orientation, because the ship needs its berth.
  if(namedBoss==='borealis')g.map={...g.map,layoutTurn:undefined,environment:{...g.map.environment,...BOREALIS.arena}};
  g.decals=[];g.treadMarks=[];g.shellMarks=[];g.wreckSmoke=[];g.particles=g.particles.filter(particle=>!particle.smoke);renderer.setMap(g.map);runtime.buildProps();
  if(namedBoss==='borealis')placeOnShore();
  renderer.mapLabel=t(`map.${g.map.layout}`);$('sector-name').textContent=renderer.mapLabel;
  $('wave').innerHTML=`${t('hud.wave')} <b>${pad(g.wave,2)}</b>`;
  const boss=g.plan.boss&&!g.plan.specialBoss?(namedBoss??regionalBoss(g.map)):null,otrera=boss==='otrera';
  if(otrera)g.plan.otreraArrival=g.kills+Math.ceil(g.plan.count*OTRERA.arrivalFraction);
  const immediateBoss=boss&&!otrera;
  announce(t(immediateBoss?'wave.bossTag':'wave.enemyTag'),t(namedBoss?`wave.${namedBoss}Title`:immediateBoss?'wave.bossTitle':'wave.title',{wave:pad(g.wave,2)}),`${renderer.mapLabel} · ${t(namedBoss?`wave.${namedBoss}Note`:immediateBoss?'wave.bossNote':g.wave===1?'wave.firstNote':'wave.note')}`,3.2);
  sound.play(immediateBoss?'alert':'wave');
  if(immediateBoss)runtime.spawnEnemy(boss);
  sound.setMusicScene(immediateBoss?'boss':'waves',g.map.tiles?.biome??g.map.layout,g.wave);
}
function retryWave(){
  const {map,plan,jetWave,player,pickups,upgrades,score,kills,time,jetTraffic}=structuredClone(g.waveCheckpoint);
  Object.assign(g,{map,plan,jetWave,player,pickups,score,kills,time,jetTraffic,combo:0,comboTimer:0,shake:0,bossDefeated:false});
  runtime.upgrades=upgrades;
  for(const key of ['enemies','bullets','particles','explosions','deathBursts','warnings','floaters'])g[key]=[];
  Object.assign(g.pointer,{x:player.x,y:player.y-150,screenX:null,screenY:null});
  runtime.updateCamera(0,true);
  beginWaveAttempt();
}
function updateOtreraArrival(areaCleared){
  if(!areaCleared&&g.kills<g.plan.otreraArrival)return false;
  if(!runtime.spawnEnemy('otrera'))return true;
  delete g.plan.otreraArrival;
  announce(t('wave.otreraTag'),t('wave.otreraTitle'),`${renderer.mapLabel} · ${t('wave.bossNote')}`,3.2);
  sound.play('alert');sound.setMusicScene('boss',g.map.tiles?.biome??g.map.layout,g.wave);
  return true;
}
function updateWaveSpawns(dt){
  if(g.spawnRemaining<=0)return;
  g.spawnTimer=Math.max(0,g.spawnTimer-dt);
  if(g.spawnTimer>0)return;
  const active=g.enemies.filter(enemy=>enemy.health>0&&!(enemy.muskieDrone||enemy.kariDrone)).length;
  const count=Math.min(g.plan.batchSize,g.spawnRemaining,Math.max(0,g.plan.maxActive-active));
  if(!count)return;
  const side=Math.floor(Math.random()*4);
  for(let i=0;i<count&&g.spawnRemaining>0;i++){
    if(!spawnEnemy(undefined,(side+i)%4))break;
    g.spawnRemaining--;
  }
  g.spawnTimer=g.plan.interval;
}
function createEnemy(type,x,y){
  const stats=ENEMIES[type],health=(stats.health+stats.healthPerWave*g.wave)*g.plan.health;
  return {x,y,type,health,maxHealth:health,speed:(stats.speed+Math.min(g.wave*stats.speedPerWave,stats.speedWaveCap))*stats.speedMultiplier,points:stats.points,radius:stats.radius,angle:Math.atan2(g.player.y-y,g.player.x-x),turret:0,cooldown:stats.initialCooldown+Math.random()*stats.initialRandom,charge:0,hit:0,seed:Math.random()*TAU};
}
function createAirframe(platform){
  const enemy=createEnemy('otrera',platform.x,platform.y);
  enemy.unrestricted=true;enemy.passTime=0;enemy.shieldFlash=0;
  enemy.angle=platform.angle;enemy.points=platform.points;
  enemy.speed*=1.25;enemy.cooldown=.8;
  equipEnemy(enemy,createVehicle('otrera'));
  return enemy;
}
function equipEnemy(enemy,movingVehicle){
  enemy.movingVehicle=movingVehicle;enemy.gun=enemy.jetScout?null:createGun(enemy.type,enemy.specialBoss);
  enemy.movingVehicle.initialize(enemy);
  if(enemy.gun)enemy.gun.initialize(enemy);
  if(g.testRange){enemy.health*=g.testRange.health;enemy.maxHealth=enemy.health;}
}
function spawnMuskieDrone(x,y){
  const drone=createEnemy('kamikaze',x,y);
  drone.muskieDrone=true;
  drone.wingmanFinished=true;
  drone.movingVehicle=createVehicle(drone.type);drone.gun=null;
  drone.movingVehicle.initialize(drone);
  g.enemies.push(drone);
}
function spawnKariDrone(x,y){
  const drone=createEnemy('empDrone',x,y);
  drone.kariDrone=true;
  equipEnemy(drone,createVehicle(drone.type));
  g.enemies.push(drone);
  return drone;
}
function spawnJetWingman(lead){
  const testRange=Boolean(g.testRange);
  const active=g.enemies.filter(enemy=>enemy.health>0&&!enemy.escaped&&!(enemy.muskieDrone||enemy.kariDrone));
  if(testRange?active.length>=g.testRange.maxActive||Math.random()<.5:
    Math.random()>=jetFlightChance(g.wave,settings.difficulty)||g.spawnRemaining<=1)return null;
  // A flight may exceed the type cap by its wingman, but only one flight per type at a time.
  if(active.some(enemy=>enemy.flight&&enemy.type===lead.type))return null;
  if(!testRange&&active.filter(enemy=>enemy.type===lead.type).length>JETS[lead.type].maxActive)return null;
  const p=g.player,angle=Math.atan2(p.y-lead.y,p.x-lead.x),side=Math.random()<.5?-1:1;
  const fx=Math.cos(angle),fy=Math.sin(angle);
  const wing=createEnemy(lead.type,lead.x-fx*170-fy*150*side,lead.y-fy*170+fx*150*side);
  wing.angle=angle;lead.angle=angle;wing.jetScout=false;wing.jetPassLimit=lead.jetPassLimit;
  equipEnemy(wing,createVehicle(lead.type));
  g.enemies.push(wing);
  if(!testRange)g.spawnRemaining--;
  const tactic=testRange?['cover','pair','pincer'][Math.floor(Math.random()*3)]:jetFlightTactic(g.wave,settings.difficulty);
  formJetFlight(lead,wing,tactic,side);
  return wing;
}
function spawnEnemy(forced,entrySide){
  const specialBoss=forced==='commander';
  const biome=!g.testRange?(g.map.tiles?.biome??g.map.layout):undefined;
  const forest=biome==='forest',fallback=forest?'drone':biome==='tundra'?'skiTank':biome==='ocean'?(g.map.site==='coast'?'skiTank':'drone'):'tank';
  const reinforcement=g.mode==='operation'&&!g.testRange&&!forced;
  const surpriseJet=!g.testRange?g.plan.surpriseJet:null;
  const encounter=!forced&&surpriseJet?.index===g.spawnIndex?surpriseJet:null;
  const regularIndex=g.spawnIndex-(surpriseJet&&g.spawnIndex>surpriseJet.index?1:0);
  let type=specialBoss?'boss':forced||encounter?.type||(g.mission?.spawnTypes?g.mission.spawnTypes[regularIndex]:enemyType(g.wave,regularIndex,biome,g.map.site));
  if(forest&&type==='tank')type='drone';
  const regularJet=!forced&&!encounter&&!g.testRange&&!g.mission?.spawnTypes;
  if(regularJet&&JETS[type]&&g.jetWave?.allowed===false)type=fallback;
  if(reinforcement&&['aa','artillery','rocketCarrier','rocketCarrierHeavy'].includes(type)&&g.enemies.filter(enemy=>enemy.health>0&&enemy.type===type).length>=2)type=fallback;
  if(!forced&&type==='empDrone'&&g.enemies.filter(enemy=>enemy.health>0&&enemy.type===type).length>=3)type=fallback;
  if((reinforcement||(forest&&!forced&&!encounter))&&JETS[type]&&g.enemies.filter(enemy=>enemy.health>0&&enemy.type===type).length>=JETS[type].maxActive)type=fallback;
  const stats=ENEMIES[type],movingVehicle=createVehicle(type,specialBoss);
  const radius=specialBoss?COMMANDER.radius:stats.radius;
  const p=g.player,left=g.camera.x,top=g.camera.y;
  const width=g.viewport.width/g.camera.zoom,height=g.viewport.height/g.camera.zoom;let x,y;
  const ship=type==='borealis',corridor=Boolean(g.testRange)&&!movingVehicle.airborne&&!ship;
  if(ship){
    const sea=g.geometry?.sea;
    if(!sea||g.enemies.some(enemy=>enemy.shipParts)||g.decals.some(wreck=>wreck.type===type&&wreck.age<BOREALIS.sinkTime))return null;
    x=g.world.width/2;y=sea.shore-BOREALIS.offshore;
  }else if(corridor){
    const point=corridorSpawnPoint(g,enemySpawnBounds(radius),radius);
    if(!point)return null;
    ({x,y}=point);
  }else if(g.mission&&!JETS[type]){
    const point=runtime.missionSpawnPoint(radius,movingVehicle.airborne,movingVehicle.helicopter);
    if(!point)return null;
    ({x,y}=point);
  }else{
  const bounds=enemySpawnBounds(radius);
  if(JETS[type]){bounds.left-=500;bounds.right+=500;bounds.top-=500;bounds.bottom+=500;}
  const random=g.mission?.random??Math.random;
  // Spawn just beyond the camera rather than at distant map edges to keep wave pacing.
  const onRock=()=>!movingVehicle.airborne&&g.geometry?.rockHit(x,y,x,y,radius);
  const amphibious=movingVehicle.amphibious&&!g.enemies.some(enemy=>enemy.shipParts);
  const spawnClear=()=>Math.hypot(x-p.x,y-p.y)>(g.testRange?.distance??300)&&
    (JETS[type]||movingVehicle.helicopter||(biome==='ocean'&&movingVehicle.airborne)||(!(amphibious?g.geometry?.hoverBlocked(x,y,60):g.geometry?.inWater(x,y,30))&&!g.geometry?.inBuilding(x,y,radius+22)))&&
    (movingVehicle.airborne||!g.geometry?.treeAt(x,y,radius*.5))&&!onRock();
  let valid=false,side;
  for(let attempt=0;attempt<32;attempt++){
    side=entrySide===undefined?Math.floor(random()*4):(entrySide+Math.floor(attempt/8))%4;
    x=side===0?bounds.left:side===1?bounds.right:left+60+random()*Math.max(0,width-120);
    y=side===2?bounds.top:side===3?bounds.bottom:top+110+random()*Math.max(0,height-170);
    if(spawnClear()&&
      (!reinforcement||((JETS[type]||(x>stats.radius+24&&x<g.world.width-stats.radius-24&&y>stats.radius+24&&y<g.world.height-stats.radius-24))&&
        !g.enemies.some(enemy=>enemy.health>0&&Math.hypot(x-enemy.x,y-enemy.y)<stats.radius+enemy.radius+24)))){
      valid=true;break;
    }
  }
  // Nothing solid beyond this edge of the screen: send a flyer instead.
  if(!valid&&biome==='ocean'&&!movingVehicle.airborne){if(!forced)g.spawnIndex++;return spawnEnemy('drone',entrySide);}
  if((reinforcement||(renderer.env.forest&&!movingVehicle.airborne))&&!valid)return null;
  // Forced bosses must still arrive if the sampled camera edges land on sandstone.
  if(!valid&&onRock()){
    do {
      x+=side===0?-64:side===1?64:0;
      y+=side===2?-64:side===3?64:0;
    } while(!spawnClear());
  }
  }
  if(specialBoss&&g.map.environment?.time!=='night'){
    g.map={...g.map,environment:{...g.map.environment,time:'night'}};renderer.setMap(g.map);
  }
  const enemy=createEnemy(type,x,y);
  enemy.inCorridor=corridor;
  if(JETS[type]){
    enemy.jetScout=Boolean(encounter);
    enemy.jetPassLimit=enemy.jetScout?1:Math.max(1,Math.floor(g.wave/5))*JETS[type].stages.length;
  }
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
  equipEnemy(enemy,movingVehicle);
  g.enemies.push(enemy);
  if(JETS[type]&&!enemy.jetScout&&(regularJet||g.testRange))spawnJetWingman(enemy);
  if(regularJet&&JETS[type])g.jetWave.appeared=true;
  if(!forced)g.spawnIndex++;return enemy;
}
  return {nextWave,retryWave,spawnEnemy,spawnMuskieDrone,spawnKariDrone,createAirframe,enemySpawnBounds,updateWaveSpawns,updateOtreraArrival,prepareJetWave};
}
