import { TAU, clamp, turn, ENEMIES, WEAPONS, ARTILLERY, COMMANDER, JETS, OTRERA, PENTHESILEA, QUARRY_DOZER, otreraPhase, distance, jetPassStage, predictIntercept } from '../core.js';
import { AA_MUZZLE_TIME, WEAPON_MUZZLE_TIME, LAUNCHER_IGNITION_TIME, PLAYER_CANNON_TURN_RATE } from './constants.js';
import { POWERUPS, basicRocketTubeOffset } from './powerups.js';

export class Gun {
  constructor(stats,{forward=0,side=0,tip=30,muzzleTip=33,recoil=2.5,flashSize=10}={}){
    this.stats=stats;this.forward=forward;this.side=side;this.tip=tip;this.muzzleTip=muzzleTip;this.recoil=recoil;this.flashSize=flashSize;
    this.projectileKind='shell';this.sound='enemy';
  }

  initialize(e){}

  update(e,aim,dt){
    e.turret=turn(e.turret,aim,dt*this.stats.turretRate);
    e.cooldown-=dt;e.charge=clamp(1-e.cooldown/.7,0,1);
    for(const key of ['aaMuzzle','commanderMuzzle'])if(e[key]){e[key].life-=dt;if(e[key].life<=0)delete e[key];}
    for(const key of ['weaponMuzzle','launchIgnition'])if(e[key]>0){e[key]-=dt;if(e[key]<=0)delete e[key];}
  }

  position(e,tip,aim=e.turret,side=0){
    return {x:e.x+Math.cos(e.angle)*this.forward-Math.sin(e.angle)*this.side+Math.cos(aim)*tip-Math.sin(aim)*side,
      y:e.y+Math.sin(e.angle)*this.forward+Math.cos(e.angle)*this.side+Math.sin(aim)*tip+Math.cos(aim)*side};
  }

  startMuzzle(e){e.weaponMuzzle=WEAPON_MUZZLE_TIME;}

  fireShot(e,{g},angle){
    const stats=this.stats,speed=stats.projectileSpeed+Math.min(g.wave*stats.projectileSpeedPerWave,stats.projectileSpeedCap);
    const point=this.position(e,this.tip);
    g.bullets.push({...point,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,life:stats.projectileLife,friendly:false,kind:this.projectileKind,damage:stats.projectileDamage,turn:stats.rocketTurn,acceleration:stats.rocketAcceleration,maxSpeed:stats.rocketMaxSpeed,trail:0,jetProjectile:Boolean(e.movingVehicle?.jet)});
  }

  interval(e,{g}){
    const stats=this.stats;
    return stats.fireInterval-Math.min(g.wave*stats.fireWaveReduction,stats.fireWaveReductionCap)+Math.random()*stats.fireRandom;
  }

  fire(e,runtime,audio){
    if(e.health<=0)return;
    const stats=this.stats,a=e.turret;
    this.startMuzzle(e);
    for(let i=0;i<stats.shotCount;i++){
      this.fireShot(e,runtime,a+(i-(stats.shotCount-1)/2)*stats.spread);
    }
    e.cooldown=this.interval(e,runtime);
    this.playShotEffects(e,runtime,audio);
  }

  playShotEffects(e,runtime,audio){
    const point=this.position(e,this.muzzleTip);
    runtime.burst(point.x,point.y,'#f0c185',4,.3);runtime.sound.play(this.sound,audio.pan,audio.gain);
  }

  drawWeapon(renderer,c,e,char,frame){renderer.tankTurret(c,e,char,this.recoil,this.flashSize);}

  draw(renderer,c,e,char,{heading=e.angle,time=0,reduced=false}={}){
    c.save();c.translate(this.forward,this.side);c.rotate(e.angle-heading);
    this.drawWeapon(renderer,c,e,char,{time,reduced});c.restore();
  }
}

export class GoliathGun extends Gun {
  constructor(stats){
    const speedMultiplier=1.3,rangeMultiplier=2;
    super({...stats,
      projectileSpeed:stats.projectileSpeed*speedMultiplier,
      projectileSpeedPerWave:stats.projectileSpeedPerWave*speedMultiplier,
      projectileSpeedCap:stats.projectileSpeedCap*speedMultiplier,
      projectileLife:stats.projectileLife*rangeMultiplier/speedMultiplier
    },{recoil:4,flashSize:17});
    this.firingRange=stats.projectileSpeed*stats.projectileLife*rangeMultiplier;
  }

  initialize(e){e.burstRemaining=0;e.turret=e.angle;}

  position(e,tip,aim=e.turret){return super.position(e,tip*e.movingVehicle.scale,aim);}

  fire(e,runtime,audio){
    if(e.health<=0)return;
    const stats=this.stats;
    if(!e.burstRemaining){
      const p=runtime.g.player,aim=Math.atan2(p.y-e.y,p.x-e.x);
      if(Math.cos(aim-e.turret)<Math.cos(stats.spread))return;
      e.burstRemaining=stats.shotCount;
    }
    const shot=stats.shotCount-e.burstRemaining;
    this.startMuzzle(e);
    this.fireShot(e,runtime,e.turret+(shot-(stats.shotCount-1)/2)*stats.spread);
    e.burstRemaining--;
    e.cooldown=e.burstRemaining?stats.burstInterval:this.interval(e,runtime);
    this.playShotEffects(e,runtime,audio);
  }
}

export class AAGun extends Gun {
  initialize(e){e.burstRemaining=0;}

  fire(e,runtime,audio){
    if(e.health<=0)return;
    const {g,sound}=runtime,p=g.player,stats=this.stats;
    if(!e.burstRemaining)e.burstRemaining=stats.shotCount;
    e.aaMuzzle={barrel:(stats.shotCount-e.burstRemaining)%2,life:AA_MUZZLE_TIME};
    const angle=Math.random()*TAU,range=e.burstRemaining===stats.shotCount?0:Math.sqrt(Math.random())*stats.warningSpread;
    g.warnings.push({x:clamp(p.x+Math.cos(angle)*range,0,g.world.width),y:clamp(p.y+Math.sin(angle)*range,0,g.world.height),life:stats.warningDelay,radius:stats.explosionRadius,damage:stats.projectileDamage});
    e.burstRemaining--;
    e.cooldown=e.burstRemaining?stats.burstInterval:stats.fireInterval+Math.random()*stats.fireRandom;
    const point=this.position(e,this.muzzleTip);
    runtime.burst(point.x,point.y,'#f0c185',4,.3);
    sound.play('aa',audio.pan,audio.gain);
  }

  drawWeapon(renderer,c,e,char,{time}){renderer.aaGun(c,e,char,time);}
}

export class ArtilleryGun extends Gun {
  constructor(stats){super(stats,{forward:ARTILLERY.turretOffset,tip:ARTILLERY.barrelTip,muzzleTip:ARTILLERY.barrelTip});}
  initialize(e){e.artilleryPhase??='firing';e.volleysFired=0;}

  update(e,aim,dt){
    super.update(e,aim,dt);
    if(e.artilleryPhase==='reloading'&&e.cooldown<=0){e.artilleryPhase='firing';e.volleysFired=0;}
    if(e.artilleryPhase!=='firing')e.charge=0;
  }

  fire(e,runtime,audio){
    if(e.health<=0||e.artilleryPhase!=='firing')return;
    super.fire(e,runtime,audio);
    e.volleysFired++;
    if(e.volleysFired===ARTILLERY.volleyCount){e.artilleryPhase='reloading';e.cooldown*=ARTILLERY.volleyCount;}
  }

  drawWeapon(renderer,c,e,char){renderer.artilleryTurret(c,e,char);}
}

export class RocketGun extends Gun {
  constructor(stats){super(stats);this.projectileKind='enemyRocket';this.sound='missile';}
  startMuzzle(e){e.launchIgnition=LAUNCHER_IGNITION_TIME;}
  interval(e,runtime){return super.interval(e,runtime)*this.stats[`${runtime.settings.difficulty}Interval`];}
  drawWeapon(renderer,c,e,char,{reduced}){renderer.rocketGun(c,e,char,reduced);}
}

export class RocketCarrierGun extends Gun {
  constructor(stats,twin=false){
    super(stats);this.rackSides=twin?[-1,1]:[1];this.rackOffset=twin?15:0;
    this.firingRange=stats.projectileSpeed*stats.projectileLife;
  }

  initialize(e){e.burstRemaining=0;}

  fire(e,runtime,audio){
    if(e.health<=0||!e.movingVehicle.canFire(e))return;
    const {g,sound}=runtime,stats=this.stats,aim=Math.atan2(g.player.y-e.y,g.player.x-e.x);
    if(Math.abs(Math.atan2(Math.sin(aim-e.turret),Math.cos(aim-e.turret)))>.15)return;
    if(!e.burstRemaining)e.burstRemaining=stats.shotCount;
    const rack=POWERUPS.basicRockets,shot=stats.shotCount-e.burstRemaining;
    const rackCount=this.rackSides.length,rackSide=this.rackSides[shot%rackCount];
    const offset=basicRocketTubeOffset(rackSide,Math.floor(shot/rackCount),this.rackOffset);
    const angle=e.turret+(shot-(stats.shotCount-1)/2)*stats.spread;
    const point=this.position(e,rack.forward*e.movingVehicle.scale,e.turret,offset*e.movingVehicle.scale);
    g.bullets.push({...point,vx:Math.cos(angle)*stats.projectileSpeed,vy:Math.sin(angle)*stats.projectileSpeed,
      friendly:false,kind:'enemyUnguidedRocket',life:stats.projectileLife,damage:stats.projectileDamage,trail:0});
    e.launchIgnition=LAUNCHER_IGNITION_TIME;e.rocketTubeOffset=offset;e.rocketTubesFired=shot+1;
    e.burstRemaining--;e.cooldown=e.burstRemaining?stats.burstInterval:this.interval(e,runtime);
    if(!e.burstRemaining)e.rocketReloadDuration=e.cooldown;
    sound.play('rocket',audio.pan,audio.gain);
  }

  drawWeapon(renderer,c,e,char,{reduced}){
    c.save();c.rotate((e.turret??e.angle)-e.angle);
    const openingTime=.45, reloading=!e.burstRemaining&&e.rocketReloadDuration>0&&e.cooldown>0;
    const closing=reloading?clamp((e.rocketReloadDuration-e.cooldown-.12)/.35,0,1):0;
    const cover=reloading?Math.min(closing,e.cooldown/openingTime):0;
    const fired=e.burstRemaining||(reloading&&e.cooldown>openingTime)?e.rocketTubesFired??0:0;
    for(let i=0;i<this.rackSides.length;i++){
      const spent=Math.ceil((fired-i)/this.rackSides.length);
      const loaded=char||e.wreck?0:POWERUPS.basicRockets.ammo/2-spent;
      renderer.basicRocketPod(c,this.rackSides[i],this.rackOffset,loaded,char);
      if(!char&&!e.wreck&&cover>0)renderer.rocketPodCover(c,this.rackSides[i]*this.rackOffset,cover);
    }
    if(!char&&!e.wreck&&e.health>0&&e.launchIgnition>0){
      c.translate(POWERUPS.basicRockets.forward-30,e.rocketTubeOffset);
      renderer.launcherIgnition(c,e.launchIgnition,reduced);
    }
    c.restore();
  }
}

export class DroneGun extends Gun {
  constructor(stats){
    super(stats,{forward:10.4,tip:13,muzzleTip:13,recoil:1,flashSize:3});
    this.projectileKind='enemyRifle';
  }

  initialize(e){e.burstRemaining=0;}

  fire(e,runtime,audio){
    if(e.health<=0)return;
    if(!e.burstRemaining)e.burstRemaining=this.stats.shotCount;
    this.startMuzzle(e);
    this.fireShot(e,runtime,e.turret+(Math.random()-.5)*this.stats.spread);
    e.burstRemaining--;
    e.cooldown=e.burstRemaining?this.stats.burstInterval:this.interval(e,runtime);
    const point=this.position(e,this.muzzleTip);
    runtime.burst(point.x,point.y,'#ffd28b',2,.15);
    runtime.sound.play('shot',audio.pan,audio.gain*.5);
  }

  draw(renderer,c,e,char,{heading=e.angle,reduced=false}={}){
    c.save();c.translate(this.forward,this.side);c.rotate((e.turret??e.angle)-heading);
    renderer.droneGun(c,e,char,reduced);c.restore();
  }
}

class BastionGun extends DroneGun {
  initialize(e){
    super.initialize(e);
    e.turret=e.angle;e.gunSide=1;e.burstsFired=0;
  }
  position(e,tip){
    const {gunX,gunY}=QUARRY_DOZER,scale=e.movingVehicle.scale;
    const cos=Math.cos(e.angle),sin=Math.sin(e.angle);
    return {
      x:e.x+(gunX*cos-e.gunSide*gunY*sin+Math.cos(e.turret)*tip)*scale,
      y:e.y+(gunX*sin+e.gunSide*gunY*cos+Math.sin(e.turret)*tip)*scale
    };
  }
  fire(e,runtime,audio){
    e.gunSide*=-1;
    super.fire(e,runtime,audio);
    if(!e.burstRemaining)e.burstsFired++;
  }
  draw(renderer,c,e,char,{reduced}){
    for(const side of [-1,1]){
      c.save();c.translate(QUARRY_DOZER.gunX,side*QUARRY_DOZER.gunY);
      c.rotate(e.turret-e.angle);
      renderer.droneGun(c,e,char,reduced,side===e.gunSide);
      c.restore();
    }
  }
}

export class CommanderGun extends Gun {
  initialize(e){e.phase??='shells';e.shotsFired=0;e.cannonAngle=e.turret;}

  update(e,aim,dt){
    super.update(e,aim,dt);
    e.cannonAngle=turn(e.cannonAngle??e.turret,aim,dt*PLAYER_CANNON_TURN_RATE);
  }

  fire(e,runtime,audio){
    if(e.health<=0||e.phase==='entry')return;
    const {g,sound}=runtime,stats=this.stats,a=e.turret;
    if(e.phase==='advance'){e.phase='shells';e.shotsFired=0;}
    if(e.phase==='reload'){e.phase='cannon';e.shotsFired=0;}
    const cannon=e.phase==='cannon',barrel=e.shotsFired%2,aim=cannon?(e.cannonAngle??a):a;
    const side=(barrel?1:-1)*(cannon?COMMANDER.cannonOffset:9)*COMMANDER.scale,forward=(cannon?39:COMMANDER.shellBarrelTip)*COMMANDER.scale;
    const angle=aim+(cannon?(Math.random()-.5)*WEAPONS.gun.spread:0);
    const speed=cannon?WEAPONS.gun.speed:(stats.projectileSpeed+Math.min(g.wave*stats.projectileSpeedPerWave,stats.projectileSpeedCap))*COMMANDER.shellSpeedMultiplier;
    const point=this.position(e,forward,aim,side);
    g.bullets.push({...point,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,life:cannon?WEAPONS.gun.life:stats.projectileLife,friendly:false,kind:cannon?'enemyGun':'heavyShell',damage:cannon?WEAPONS.gun.damage:stats.projectileDamage*COMMANDER.shellDamageMultiplier});
    e.commanderMuzzle={barrel,cannon,life:WEAPON_MUZZLE_TIME};e.shotsFired++;
    if(e.shotsFired===(cannon?COMMANDER.cannonCount:COMMANDER.shellCount)){
      e.phase=cannon?'advance':'reload';e.cooldown=cannon?COMMANDER.advanceTime:COMMANDER.reloadTime;
    }else e.cooldown=cannon?WEAPONS.gun.cooldown:COMMANDER.shellInterval;
    runtime.burst(point.x,point.y,'#ffd28b',cannon?6:14,cannon?.35:.65);
    sound.play(cannon?'shot':'enemy',audio.pan,audio.gain);
  }

  drawWeapon(renderer,c,e,char){renderer.commanderTurret(c,e,char);}
}

export class JetGun extends Gun {
  constructor(stats){super(stats,{tip:49,muzzleTip:51});}

  initialize(e){
    e.jetGunPass=e.jetPass;e.jetShots=0;e.jetMissiles=0;e.jetGunClock=0;e.jetMissileClock=0;
    e.jetSpin=0;e.jetFiring=false;
  }

  update(e,aim,dt){
    if(e.jetGunPass!==e.jetPass)this.initialize(e);
    super.update(e,e.angle,dt);
    e.turret=e.angle;e.cooldown=0;e.charge=0;e.jetFiring=false;
    e.jetGunClock=Math.max(-dt,e.jetGunClock-dt);
    e.jetMissileClock=Math.max(0,e.jetMissileClock-dt);
    if(e.type==='warpig')e.jetSpin=clamp(e.jetSpin+(e.jetPhase==='attack'&&jetPassStage(e)==='cannon'?dt/JETS.warpig.spinUp:-dt/.4),0,1);
  }

  launchMissile(e,runtime,audio){
    const config=JETS[e.type],side=e.jetMissiles%2?1:-1,point=this.position(e,3,e.angle,side*27);
    const speed=e.speed+80;
    runtime.g.bullets.push({...point,vx:Math.cos(e.angle)*speed,vy:Math.sin(e.angle)*speed,
      friendly:false,kind:'enemyRocket',life:config.missileLife,damage:config.missileDamage,jetProjectile:true,
      turn:this.stats.rocketTurn,acceleration:this.stats.rocketAcceleration,maxSpeed:this.stats.rocketMaxSpeed,trail:0});
    e.jetMissiles++;e.jetMissileClock=config.missileInterval;e.launchIgnition=LAUNCHER_IGNITION_TIME;
    e.jetLaunchForward=3;e.jetLaunchSide=side*27;
    runtime.sound.play('missile',audio.pan,audio.gain);
  }

  fire(e,runtime,audio){
    if(e.health<=0||e.jetScout||e.jetPhase!=='attack')return;
    const stage=jetPassStage(e);
    if(stage!=='cannon'&&stage!=='missiles')return;
    const config=JETS[e.type],target=runtime.g.player,range=distance(e,target);
    const aim=Math.atan2(target.y-e.y,target.x-e.x),delta=Math.atan2(Math.sin(aim-e.angle),Math.cos(aim-e.angle));
    if(range>config.attackRange||Math.abs(delta)>.3)return;
    if(stage==='cannon'){
      if(e.jetSpin===1){
        e.jetFiring=true;
        while(e.jetGunClock<=0){
          this.projectileKind='enemyGun';
          this.fireShot(e,runtime,e.angle+(Math.random()-.5)*this.stats.spread);
          this.startMuzzle(e);e.jetGunClock+=this.stats.fireInterval;
        }
      }
      return;
    }
    if(e.type==='frmFighter'){
      const count=this.stats.shotCount*config.rocketBursts;
      while(e.jetShots<count&&e.jetGunClock<=0){
        const side=e.jetShots%2?1:-1,point=this.position(e,7,e.angle,side*23);
        const angle=e.angle+(Math.random()-.5)*this.stats.spread,speed=this.stats.projectileSpeed;
        runtime.g.bullets.push({...point,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,
          friendly:false,kind:'enemyUnguidedRocket',life:this.stats.projectileLife,damage:this.stats.projectileDamage,trail:0,jetProjectile:true});
        e.jetShots++;e.launchIgnition=LAUNCHER_IGNITION_TIME;
        e.jetLaunchForward=7;e.jetLaunchSide=side*23;
        e.jetGunClock+=e.jetShots%this.stats.shotCount?this.stats.burstInterval:this.stats.fireInterval;
        runtime.sound.play('rocket',audio.pan,audio.gain*.65);
      }
      if(e.jetShots<count)return;
    }
    if(range<=config.missileRange&&e.jetMissiles<config.missileCount&&e.jetMissileClock<=0)this.launchMissile(e,runtime,audio);
  }

  draw(renderer,c,e,char,{reduced=false}={}){
    if(!char&&e.health>0&&e.weaponMuzzle&&!reduced)renderer.muzzleEffect(c,e.weaponMuzzle,51,9,.075);
    if(!char&&e.health>0&&e.launchIgnition>0){
      c.save();c.translate(e.jetLaunchForward-30,e.jetLaunchSide);
      renderer.launcherIgnition(c,e.launchIgnition,reduced);c.restore();
    }
  }
}

class OtreraGun extends Gun {
  constructor(stats){
    super(stats);this.projectileKind='enemyRifle';this.firingRange=OTRERA.rocketRange;
  }

  initialize(e){
    e.turret=e.angle;e.otreraPhase=0;e.otreraSalvos=0;
    e.cannonHeat=0;e.cannonCoolingDelay=0;e.cannonOverheated=false;
    e.otreraRack=OTRERA.rackSides.map(()=>OTRERA.rackSize);
    this.startCycle(e);
  }

  startCycle(e){
    e.otreraWeapon=e.unrestricted||OTRERA.phases[e.otreraPhase].burstMultiplier?'cannon':'salvo';
    e.otreraShots=0;e.otreraBursts=2+Math.floor(Math.random()*3);e.otreraReloading=true;
  }

  fire(e,runtime,audio){
    const {g,sound}=runtime,p=g.player,stats=this.stats,mode=e.otreraWeapon,scale=e.movingVehicle.scale;
    const cannon=mode==='cannon',homing=mode==='homing',phase=OTRERA.phases[e.unrestricted?0:e.otreraPhase];
    if(cannon&&e.cannonOverheated)return;
    const speed=cannon?stats.projectileSpeed:homing?250:OTRERA.salvoSpeed;
    if(distance(e,p)>(cannon?phase.gunRange:OTRERA.rocketRange)||p.dashTime>0)return;
    const life=cannon?stats.projectileLife:homing?OTRERA.missileLife:OTRERA.salvoLife;
    const rackIndex=homing?e.otreraSalvos%OTRERA.rackSides.length:e.otreraShots%OTRERA.rackSides.length;
    const offset=cannon?0:basicRocketTubeOffset(OTRERA.rackSides[rackIndex],OTRERA.rackSize-e.otreraRack[rackIndex]);
    const point=cannon?this.position(e,41*scale):this.position(e,(POWERUPS.basicRockets.forward+OTRERA.rackShift)*scale,e.turret,offset*scale);
    const lead=cannon?predictIntercept(point,p,speed,Math.min(life,1.7))
      :homing?predictIntercept(point,p,stats.rocketMaxSpeed,OTRERA.missileLead)
      :e.otreraShots>0?e.otreraSalvoAim:predictIntercept(point,p,speed,OTRERA.salvoLead);
    const aim=Math.atan2(lead.y-point.y,lead.x-point.x);
    const delta=Math.atan2(Math.sin(aim-e.turret),Math.cos(aim-e.turret)), continuingSalvo=mode==='salvo'&&e.otreraShots>0;
    if(!continuingSalvo&&Math.abs(delta)>(cannon?.48:.64))return;
    if(mode==='salvo'&&!continuingSalvo)e.otreraSalvoAim=lead;
    const heading=continuingSalvo?e.turret+clamp(delta,-.64,.64):aim;
    const angle=heading+(cannon?(Math.random()-.5)*stats.spread:homing?0:(e.otreraShots-(OTRERA.salvoCount-1)/2)*OTRERA.salvoSpread);
    const kind=cannon?'enemyRifle':homing?'enemyRocket':'enemyUnguidedRocket';
    g.bullets.push({...point,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,kind,life,friendly:false,
      damage:cannon?stats.projectileDamage:homing?OTRERA.missileDamage:OTRERA.salvoDamage,
      acceleration:stats.rocketAcceleration,maxSpeed:stats.rocketMaxSpeed,turn:stats.rocketTurn,leadTime:homing?OTRERA.missileLead:0,
      cannonRoundScale:cannon?.8:undefined,trail:0});
    if(cannon) {
      e.muzzle=WEAPON_MUZZLE_TIME;
      e.cannonHeat=Math.min(1,e.cannonHeat+OTRERA.cannonHeatPerShot);
      e.cannonCoolingDelay=OTRERA.cannonCoolingDelay;
      e.cannonOverheated=e.cannonHeat>=1;
      runtime.burst(point.x,point.y,'#ffd28b',2,.15);
    }else{
      e.otreraRack[rackIndex]--;
      e.launchIgnition=LAUNCHER_IGNITION_TIME;
      e.rocketTubeOffset=offset;
    }
    sound.play(cannon?'shot':homing?'missile':'rocket',audio.pan,audio.gain*(cannon?.55:1));
    if(++e.otreraShots<(cannon?stats.shotCount*phase.burstMultiplier:homing?1:OTRERA.salvoCount)){
      e.cooldown=cannon?stats.burstInterval:.17;return;
    }
    e.otreraShots=0;
    if(cannon){
      if(e.unrestricted){e.otreraWeapon='homing';e.cooldown=.38;}
      else if(--e.otreraBursts>0)e.cooldown=.52;
      else {e.otreraWeapon='salvo';e.cooldown=.72;}
    }else if(!homing&&++e.otreraSalvos%2===0){
      e.otreraWeapon='homing';e.cooldown=.65;
    }else{
      this.startCycle(e);
      if(e.unrestricted)e.otreraSalvos++;
      e.cooldown=e.unrestricted?.65:stats.fireInterval*(phase.burstMultiplier?1:.75);
    }
  }

  update(e,aim,dt){
    super.update(e,aim,dt);
    e.muzzle=Math.max(0,(e.muzzle??0)-dt);
    const coolingDt=e.cannonOverheated?dt:Math.max(0,dt-e.cannonCoolingDelay);
    e.cannonCoolingDelay=Math.max(0,e.cannonCoolingDelay-dt);
    e.cannonHeat=Math.max(0,e.cannonHeat-coolingDt/OTRERA.cannonCoolTime);
    if(e.cannonHeat===0)e.cannonOverheated=false;
    const phase=otreraPhase(e);
    if(phase!==e.otreraPhase){
      e.otreraPhase=phase;
      this.startCycle(e);
      e.cooldown=.65;
    }
    if(e.otreraReloading&&e.cooldown<=0){
      e.otreraRack.fill(OTRERA.rackSize);e.otreraReloading=false;
    }
  }
}

class PenthesileaGun extends Gun {
  initialize(e){
    e.mounts=[-1,1].map(side=>({side,angle:e.angle,flash:0,heat:0,ignition:0}));
    e.round=0;e.bursts=0;e.bay=0;e.defending=0;
  }
  update(e,aim,dt,target){
    e.cooldown-=dt;
    const opening=e.bursts===3;
    e.defending=Math.max(0,e.defending-dt);
    e.bay=clamp(e.bay+(opening?1:-1)*dt*2.5,0,1);
    for(const mount of e.mounts){
      mount.flash=Math.max(0,mount.flash-dt);
      mount.heat=Math.max(0,mount.heat-dt*.48);
      mount.ignition=Math.max(0,mount.ignition-dt);
      const point=e.movingVehicle.point(e,PENTHESILEA.gunX,mount.side*PENTHESILEA.gunY);
      const lead=predictIntercept(point,target,this.stats.projectileSpeed,.65);
      mount.aim=Math.atan2(lead.y-point.y,lead.x-point.x);
      if(!e.defending)mount.angle=turn(mount.angle,mount.aim,dt*this.stats.turretRate);
    }
  }
  fire(e,runtime,audio){
    const {g,sound}=runtime,s=this.stats,cfg=PENTHESILEA;
    if(e.defending)return;
    const critical=e.lostEngines>=3;
    const missile=e.bursts===3,mount=e.mounts[e.round%2];
    const point=e.movingVehicle.point(e,missile?-7:cfg.gunX,mount.side*(missile?13:cfg.gunY));
    if(!missile&&Math.cos(mount.aim-mount.angle)<.98)return;
    const angle=missile?e.angle+mount.side*.55:mount.angle+(Math.random()-.5)*s.spread;
    const speed=missile?195:s.projectileSpeed;
    if(missile){
      mount.ignition=LAUNCHER_IGNITION_TIME;
      mount.tube=Math.floor(e.round/2);
    }else{
      mount.flash=WEAPON_MUZZLE_TIME;
      mount.heat=Math.min(1,mount.heat+.22);
      point.x+=Math.cos(mount.angle)*cfg.barrel*e.movingVehicle.scale;
      point.y+=Math.sin(mount.angle)*cfg.barrel*e.movingVehicle.scale;
    }
    g.bullets.push({...point,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,friendly:false,
      kind:missile?'enemyRocket':'enemyRifle',life:missile?5:s.projectileLife,damage:missile?cfg.missileDamage:s.projectileDamage,
      cannonRoundScale:missile?undefined:1,
      acceleration:s.rocketAcceleration,maxSpeed:s.rocketMaxSpeed,turn:s.rocketTurn,trail:0});
    if(missile)sound.play('missile',audio.pan,audio.gain*.9);
    else sound.play('shot',{pan:audio.pan,gain:audio.gain*.58,pitch:cfg.gunPitch});
    if(++e.round<(missile?cfg.missiles:s.shotCount*(critical?1.5:1))){
      e.cooldown=missile?cfg.missileInterval:s.burstInterval;
    }else{
      e.round=0;e.bursts=missile?0:e.bursts+1;
      e.cooldown=s.fireInterval*(missile?1.8:1)*(critical?.55:1);
    }
  }
  draw(){}
}

export function createGun(type,specialBoss=false){
  const stats=ENEMIES[type];
  if(specialBoss)return new CommanderGun(stats);
  switch(type){
    case 'tank':return new Gun(stats);
    case 'aa':return new AAGun(stats);
    case 'artillery':return new ArtilleryGun(stats);
    case 'boss':return new GoliathGun(stats);
    case 'quarryCrawler':return null;
    case 'quarryDozer':return new BastionGun(stats);
    case 'otrera':return new OtreraGun(stats);
    case 'penthesilea':return new PenthesileaGun(stats);
    case 'rocketSemi':return new RocketGun(stats);
    case 'rocketCarrier':return new RocketCarrierGun(stats);
    case 'rocketCarrierHeavy':return new RocketCarrierGun(stats,true);
    case 'drone':return new DroneGun(stats);
    case 'kamikaze':return null;
    case 'warpig':case 'frmFighter':return new JetGun(stats);
    default:throw new RangeError(`Unknown gun type: ${type}`);
  }
}
