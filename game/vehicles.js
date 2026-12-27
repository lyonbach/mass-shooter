import { clamp, distance, turn, jetPassStage, ENEMIES, TUNDRA_UNITS, JET_FLIGHTS, ARTILLERY, COMMANDER, JETS, OTRERA, PENTHESILEA, QUARRY_CRAWLER, QUARRY_DOZER, KARI, BOREALIS, kariStage, bastionSkidDistance, otreraPhase } from '../core.js';
import { TANK_TRACK_HALF_WIDTH, GOLIATH_TRACK_HALF_WIDTH, TREAD_MARK_SPACING, TREAD_MARK_LIFETIME, TREAD_MARK_LIMIT, JET_ATTACK_REST, JET_FLYBY_OFFSET, WINGMAN_ATTACK_DELAY } from './constants.js';

function insideField(e,{world,field={left:0,top:60,right:world.width,bottom:world.height}}){
  return e.x>field.left&&e.x<field.right&&e.y>field.top&&e.y<field.bottom;
}

export function updateDroneVisual(e,dt,reduced=false){
  const vx=Number.isFinite(e.vx)?e.vx:0,vy=Number.isFinite(e.vy)?e.vy:0,speed=Math.hypot(vx,vy);
  const fast=e.movingVehicle?.contactDetonation??(e.type==='kamikaze'),rate=fast?6:3.5,response=1-Math.exp(-rate*Math.max(0,dt));
  const heading=Number.isFinite(e.visualHeading)?e.visualHeading:(Number.isFinite(e.angle)?e.angle:0);
  const delta=speed>3?Math.atan2(Math.sin(Math.atan2(vy,vx)-heading),Math.cos(Math.atan2(vy,vx)-heading)):0;
  e.visualHeading=heading+delta*response;
  const bank=reduced?0:clamp(delta,-1,1)*(fast?.18:.14);
  const pitch=reduced?0:clamp(speed/(e.speed||1),0,1)*(fast?.12:.09);
  e.visualBank=(Number.isFinite(e.visualBank)?e.visualBank:0)+(bank-(Number.isFinite(e.visualBank)?e.visualBank:0))*response;
  e.visualPitch=(Number.isFinite(e.visualPitch)?e.visualPitch:0)+(pitch-(Number.isFinite(e.visualPitch)?e.visualPitch:0))*response;
}

export function updateAirWingmen(enemies,target,time){
  const aircraft=enemies.filter(e=>e.health>0&&!e.escaped&&e.movingVehicle.airborne&&!e.movingVehicle.helicopter&&!e.movingVehicle.solo&&!e.turbines&&!e.jetScout&&!e.flight);
  const active=new Set(aircraft),pairs=new Set();
  const finish=(pair,stagger=false)=>{
    for(const member of [pair.leader,pair.wingman]){
      delete member.wingmanPair;delete member.wingmanGoal;delete member.wingmanSpeed;
      member.wingmanFinished=true;
    }
    if(stagger)pair.wingman.wingmanHold={leader:pair.leader,until:time+WINGMAN_ATTACK_DELAY,forwardX:pair.forwardX,forwardY:pair.forwardY};
  };
  for(const e of aircraft){
    delete e.wingmanGoal;delete e.wingmanSpeed;
    if(e.wingmanPair)pairs.add(e.wingmanPair);
  }
  for(const pair of pairs){
    if([pair.leader,pair.wingman].some(e=>!active.has(e)||(e.movingVehicle.jet&&e.jetPhase!=='attack'))||
      distance(pair.leader,pair.wingman)>1600){
      finish(pair);pairs.delete(pair);
    }
  }
  for(const e of aircraft){
    const jet=Boolean(e.movingVehicle.jet),range=jet?1050:360;
    if(e.wingmanPair||e.wingmanFinished||(jet&&(e.jetPass!==1||e.jetPhase!=='attack'))||distance(e,target)<range)continue;
    let partner=null,nearest=jet?1000:450;
    for(const other of aircraft){
      if(other===e||other.wingmanPair||other.wingmanFinished||Boolean(other.movingVehicle.jet)!==jet||
        (jet&&(other.jetPass!==1||other.jetPhase!=='attack'))||distance(other,target)<range||
        Math.max(e.speed,other.speed)>Math.min(e.speed,other.speed)*1.3)continue;
      const separation=distance(e,other);
      const alignment=((e.x-target.x)*(other.x-target.x)+(e.y-target.y)*(other.y-target.y))/(distance(e,target)*distance(other,target));
      if(separation<nearest&&alignment>.5){partner=other;nearest=separation;}
    }
    if(!partner)continue;
    const pair={leader:e,wingman:partner,startedAt:time,splitAt:null,speed:Math.min(e.speed,partner.speed),jet};
    e.wingmanPair=pair;partner.wingmanPair=pair;pairs.add(pair);
  }
  for(const pair of pairs){
    const {leader,wingman,jet,speed}=pair,dx=target.x-leader.x,dy=target.y-leader.y,length=Math.max(1,Math.hypot(dx,dy));
    const fx=dx/length,fy=dy/length;
    if(pair.splitAt===null&&(Math.min(distance(leader,target),distance(wingman,target))<(jet?1000:330)||time-pair.startedAt>=5)){
      pair.splitAt=time;pair.forwardX=fx;pair.forwardY=fy;
    }
    if(pair.splitAt===null){
      const behind=jet?170:85,aside=jet?150:85;
      leader.wingmanGoal=target;leader.wingmanSpeed=speed*.75;
      wingman.wingmanGoal={x:leader.x-fx*behind-fy*aside,y:leader.y-fy*behind+fx*aside};
      wingman.wingmanSpeed=clamp(distance(wingman,wingman.wingmanGoal)*2,jet?speed*.7:0,speed);
    }else{
      if(time-pair.splitAt>(jet?2.4:3.6)){finish(pair,true);continue;}
      const sideDistance=jet?420:230,forwardDistance=jet?280:90;
      for(const [member,side] of [[leader,-1],[wingman,1]]){
        member.wingmanGoal={
          x:target.x-pair.forwardX*forwardDistance-pair.forwardY*sideDistance*side,
          y:target.y-pair.forwardY*forwardDistance+pair.forwardX*sideDistance*side
        };
        member.wingmanSpeed=jet?member.speed*.85:Math.min(member.speed*.75,distance(member,member.wingmanGoal)*2);
      }
      if(jet&&time-pair.splitAt>1.2&&[leader,wingman].some(member=>distance(member,member.wingmanGoal)<150))finish(pair,true);
    }
  }
  for(const e of aircraft){
    const hold=e.wingmanHold;
    if(!hold)continue;
    if(time>=hold.until||!active.has(hold.leader)){delete e.wingmanHold;continue;}
    const jet=Boolean(e.movingVehicle.jet),aside=jet?500:260,behind=jet?350:180;
    e.wingmanGoal={x:target.x-hold.forwardX*behind-hold.forwardY*aside,y:target.y-hold.forwardY*behind+hold.forwardX*aside};
    e.wingmanSpeed=jet?e.speed*.85:Math.min(e.speed*.6,distance(e,e.wingmanGoal)*1.5);
  }
}

const flightArmed=(e,pass)=>['cannon','missiles'].includes(jetPassStage(e,pass));
const flightStriking=e=>['turn','attack'].includes(e.jetPhase);

export function formJetFlight(lead,wing,tactic,side){
  const flight={lead,wing,tactic,side,state:'form',formedAt:0};
  lead.flight=flight;wing.flight=flight;
  return flight;
}

// Two-ship jet flights: the wingman holds an echelon slot, then the pair executes its tactic as one traffic slot.
export function updateJetFlights(enemies,target,time,jetTraffic,onTactic){
  const flights=new Set();
  for(const e of enemies)if(e.flight){
    flights.add(e.flight);
    delete e.wingmanGoal;delete e.wingmanSpeed;delete e.flightPace;delete e.flightOffset;
  }
  const alive=e=>e.health>0&&!e.escaped&&enemies.includes(e);
  const release=()=>{jetTraffic.attacker=null;jetTraffic.readyAt=time+JET_ATTACK_REST;};
  const slot=(lead,wing,aside,behind)=>{
    const fx=Math.cos(lead.angle),fy=Math.sin(lead.angle),side=lead.flight.side;
    const x=lead.x-fx*behind-fy*aside*side,y=lead.y-fy*behind+fx*aside*side;
    const along=(x-wing.x)*fx+(y-wing.y)*fy;
    wing.wingmanGoal={x:x+fx*JET_FLIGHTS.lookAhead,y:y+fy*JET_FLIGHTS.lookAhead};
    const leadSpeed=lead.speed*(lead.flightPace??1);
    wing.wingmanSpeed=clamp(leadSpeed*(1+clamp(along/600,-.25,.35)),wing.speed*.6,wing.speed*1.35);
    wing.jetPhase=lead.jetPhase;wing.jetPass=lead.jetPass;
  };
  for(const flight of flights){
    const members=[flight.lead,flight.wing];
    if(!members.every(alive)){
      for(const e of members){
        delete e.flight;delete e.wingmanGoal;delete e.wingmanSpeed;e.wingmanFinished=true;
        if(alive(e)&&!flightStriking(e)&&jetTraffic.attacker===e)release();
        if(alive(e)&&e.jetPhase==='hold')e.jetPhase='outbound';
      }
      if(members.includes(jetTraffic.attacker)&&!members.some(e=>alive(e)&&flightStriking(e)))release();
      continue;
    }
    const {lead,wing}=flight;
    if(flight.state==='form'){
      lead.flightPace=.92;
      slot(lead,wing,JET_FLIGHTS.aside,JET_FLIGHTS.behind);
      if(lead.jetPhase!=='hold')continue;
      if(!flightArmed(lead,lead.jetPass+1)){lead.jetPhase='turn';continue;}
      const regrouped=distance(wing,wing.wingmanGoal)<500||time-flight.formedAt>JET_FLIGHTS.regroupTimeout;
      if(jetTraffic.attacker||time<jetTraffic.readyAt||!regrouped)continue;
      jetTraffic.attacker=lead;flight.startedAt=time;
      onTactic?.(flight);
      if(flight.tactic==='pincer'){
        flight.state='split';
        const dx=lead.x-target.x,dy=lead.y-target.y,length=Math.max(1,Math.hypot(dx,dy)),reach=Math.max(length,1100);
        flight.splitX=-dx/length*reach;flight.splitY=-dy/length*reach;
        flight.flankX=-dy/length*reach*flight.side;flight.flankY=dx/length*reach*flight.side;flight.flanked=false;
      }else{
        flight.state='strike';lead.jetPhase='turn';
        if(flight.tactic==='pair')wing.jetPhase='turn';
      }
    }
    if(flight.state==='split'){
      // Swing wide around the target's flank instead of overflying it.
      const flank={x:target.x+flight.flankX,y:target.y+flight.flankY};
      if(!flight.flanked&&distance(wing,flank)<500)flight.flanked=true;
      const goal=flight.flanked?{x:target.x+flight.splitX,y:target.y+flight.splitY}:flank;
      wing.wingmanGoal=goal;wing.wingmanSpeed=wing.speed*1.15;wing.jetPhase='hold';
      const across=((wing.x-target.x)*flight.splitX+(wing.y-target.y)*flight.splitY)/(flight.splitX**2+flight.splitY**2);
      if((flight.flanked&&across>.7)||time-flight.startedAt>JET_FLIGHTS.pincerTimeout){
        flight.state='strike';lead.jetPhase='turn';wing.jetPhase='turn';
        delete wing.wingmanGoal;delete wing.wingmanSpeed;
      }else continue;
    }
    if(flight.state==='strike'){
      if(flight.tactic==='cover'){
        slot(lead,wing,JET_FLIGHTS.coverAside,60);
      }else{
        lead.flightOffset=-JET_FLIGHTS.lane*flight.side;wing.flightOffset=JET_FLIGHTS.lane*flight.side;
        if(flight.tactic==='pincer'&&lead.jetPhase==='attack'&&wing.jetPhase==='attack'){
          const a=distance(lead,target),b=distance(wing,target),far=Math.max(a,b,1);
          lead.flightPace=clamp(a/far,.75,1);wing.flightPace=clamp(b/far,.75,1);
        }
      }
      if(members.some(flightStriking))continue;
      if(jetTraffic.attacker===lead)release();
      const pass=Math.max(lead.jetPass,wing.jetPass);lead.jetPass=pass;wing.jetPass=pass;
      flight.state='form';flight.formedAt=time;
      if(flight.tactic==='cover'){flight.lead=wing;flight.wing=lead;flight.side*=-1;}
      if(flight.lead.jetPhase==='depart')flight.wing.jetPhase='depart';
    }
  }
}

export class MovingVehicle {
  constructor(stats){
    this.stats=stats;this.scale=stats.scale;this.airborne=false;this.directionalArmor=true;this.antenna=true;this.contactDetonation=false;
    this.trackOffset=TANK_TRACK_HALF_WIDTH;this.trackLength=16;this.trackWidth=6;this.turnMultiplier=1;
  }

  initialize(e){}
  prepare(e,context){}
  wantsMove(e,target,goal){return distance(e,target)>this.stats.stopDistance||goal!==target;}
  canSeparate(e,moving){return true;}
  canTurn(e,moving){return true;}
  canFire(e){return true;}
  resolveMotion(e,vx,vy,dt,resolveMove){return resolveMove(e,vx,vy,dt);}

  move(e,context){
    const {target,goal,enemies,time,dt,resolveMove,treadMarks,reduced}=context;
    this.prepare(e,context);
    const stats=this.stats,a=Math.atan2(target.y-e.y,target.x-e.x),ga=goal===target?a:Math.atan2(goal.y-e.y,goal.x-e.x);
    const moving=this.wantsMove(e,target,goal),previousAngle=e.angle;
    const speed=e.wingmanSpeed??e.speed;
    let vx=moving?Math.cos(ga)*speed:0,vy=moving?Math.sin(ga)*speed:0;
    if(stats.strafeSpeed&&!e.wingmanGoal){
      vx+=Math.cos(a+Math.PI/2)*Math.sin(time*1.3+e.seed)*stats.strafeSpeed;
      vy+=Math.sin(a+Math.PI/2)*Math.sin(time*1.3+e.seed)*stats.strafeSpeed;
    }
    if(this.canSeparate(e,moving))for(const other of enemies){
      if(e===other||other.health<=0)continue;
      const dist=distance(e,other),min=e.radius+other.radius+9;
      if(dist>0&&dist<min){vx+=(e.x-other.x)/dist*(min-dist)*1.5;vy+=(e.y-other.y)/dist*(min-dist)*1.5;}
    }
    [vx,vy]=this.resolveMotion(e,vx,vy,dt,resolveMove);
    e.vx=vx;e.vy=vy;e.x+=vx*dt;e.y+=vy*dt;
    if(this.airborne)updateDroneVisual(e,dt,reduced);
    const heading=Math.hypot(vx,vy)>3?Math.atan2(vy,vx):a;
    if(this.canTurn(e,moving))e.angle=turn(e.angle,heading,dt*stats.turnRate*this.turnMultiplier);
    if(!this.airborne&&this.tracked!==false)this.layTracks(e,previousAngle,dt,treadMarks);
  }

  layTracks(e,previousAngle,dt,treadMarks){
    const {vx,vy}=e;
    const forwardDistance=(vx*Math.cos(previousAngle)+vy*Math.sin(previousAngle))*dt;
    const turnDistance=Math.atan2(Math.sin(e.angle-previousAngle),Math.cos(e.angle-previousAngle))*this.trackOffset;
    const leftTrackDistance=forwardDistance+turnDistance,rightTrackDistance=forwardDistance-turnDistance;
    if(!e.tracksLocked){
      e.leftTrackPhase=((e.leftTrackPhase||0)+leftTrackDistance/this.scale)%6;
      e.rightTrackPhase=((e.rightTrackPhase||0)+rightTrackDistance/this.scale)%6;
      e.trackPhase=((e.trackPhase||0)+forwardDistance/this.scale)%6;
    }
    e.treadDistance=(e.treadDistance||0)+Math.max(Math.abs(leftTrackDistance),Math.abs(rightTrackDistance));
    if(e.treadDistance>=TREAD_MARK_SPACING){
      e.treadDistance%=TREAD_MARK_SPACING;
      treadMarks.push({x:e.x,y:e.y,angle:e.angle,life:TREAD_MARK_LIFETIME,maxLife:TREAD_MARK_LIFETIME,trackOffset:this.trackOffset,trackLength:this.trackLength,trackWidth:this.trackWidth,skid:e.tracksLocked,kind:this.markKind,steer:e.steer});
      if(treadMarks.length>TREAD_MARK_LIMIT)treadMarks.shift();
    }
  }

  draw(renderer,c,e,char){
    c.fillStyle='#14231655';c.fillRect(-22+6,-21+7,47,46);
    renderer.tankTracks(c,e,false,char);renderer.tankHull(c,false,char);
  }
}

class PenthesileaVehicle extends MovingVehicle {
  constructor(stats){
    super(stats);
    this.airborne=true;this.antenna=false;this.directionalArmor=false;
  }
  initialize(e){
    e.vx=0;e.vy=0;e.lostEngines=0;
    e.imbalance=0;e.surge=0;
    e.turbines=PENTHESILEA.turbines.map(([x,y],index)=>({
      x,y,restY:Math.abs(y),damage:0,disabled:false,
      lock:{...this.point(e,x,y),radius:PENTHESILEA.turbineRadius*this.scale,type:`Penthesilea / ${index+1}`}
    }));
    e.boost=0;e.yaw=0;e.shieldTimer=0;
    this.distribute(e,0);
  }
  distribute(e,dt){
    const running=e.turbines.filter(t=>!t.disabled);
    e.shieldTimer-=dt;
    if(e.shieldTimer<=0||e.powerOrder?.length!==running.length){
      e.shieldTimer=4+Math.random()*2;
      // A long-protected intake must cool even if it is badly damaged.
      for(const t of running){
        t.duty=t.powered?(t.duty||0)+1:0;
        t.priority=t.damage/(e.maxHealth*PENTHESILEA.turbineHealth)
          +Math.sign(t.y)*e.imbalance*.4-t.duty*1.5+Math.random()*.3;
      }
      e.powerOrder=running.sort((a,b)=>b.priority-a.priority);
    }
    const critical=running.length===3;
    const overload=critical&&e.shieldTimer<1.5;
    const capacity=overload?0:running.length-2-(e.bursts===3?2:0)-(e.boost>0?1:0);
    for(const [i,t] of e.powerOrder.entries()){
      t.powered=i<running.length-2;
      t.shielded=i<capacity;
      t.switching=t.shielded&&e.shieldTimer<PENTHESILEA.transferWarning+(critical?1.5:0);
      t.flash=Math.max(0,(t.flash||0)-dt);
    }
  }
  defensiveHeading(e,aim){
    if(e.bursts===3||e.boost>.8)return aim;
    let best=-Infinity,heading=aim;
    for(const exposed of e.powerOrder){
      if(exposed.shielded)continue;
      for(const guard of e.powerOrder){
        if(!guard.shielded)continue;
        // Face the line between the two intakes directly into incoming fire.
        const angle=aim-Math.atan2(guard.y-exposed.y,guard.x-exposed.x);
        const score=Math.cos(angle-e.angle)+exposed.damage/e.maxHealth*4+(e.threatened===exposed?2:0);
        if(score>best){best=score;heading=angle;}
      }
    }
    return heading;
  }
  point(e,x,y){
    const cos=Math.cos(e.angle),sin=Math.sin(e.angle);
    return {x:e.x+(x*cos-y*sin)*this.scale,y:e.y+(x*sin+y*cos)*this.scale};
  }
  move(e,context){
    const {target,time,dt,field,reduced}=context;
    e.boost=Math.max(0,e.boost-dt);
    if(time>e.threatUntil)e.threatened=null;
    this.distribute(e,dt);
    const aim=Math.atan2(target.y-e.y,target.x-e.x),d=distance(e,target);
    const cos=Math.cos(aim),sin=Math.sin(aim),power=e.boost>0?1.45:1-e.lostEngines*.15;
    const margin=Math.min(130,(field.bottom-field.top)*.2);
    const entering=e.x<field.left+margin||e.x>field.right-margin||e.y<field.top+margin||e.y>field.bottom-margin;
    const forward=clamp((d-this.stats.stopDistance)*.8,-e.speed*.6,e.speed);
    const correction=e.imbalance*(18+12*Math.sin(time*2.4));
    const lateral=this.stats.strafeSpeed*Math.sin(time*.53+e.seed)-correction;
    const response=1-Math.exp(-dt*1.55*power);
    const vx=entering?clamp((field.left+field.right)*.5-e.x,-e.speed,e.speed):cos*forward-sin*lateral;
    const vy=entering?clamp((field.top+field.bottom)*.5-e.y,-e.speed,e.speed):sin*forward+cos*lateral;
    e.vx+=(vx*power-e.vx)*response;e.vy+=(vy*power-e.vy)*response;
    e.x+=e.vx*dt;e.y+=e.vy*dt;
    e.surge*=Math.exp(-dt*2.5);
    const heading=this.defensiveHeading(e,aim)-correction*.007;
    const delta=Math.atan2(Math.sin(heading-e.angle),Math.cos(heading-e.angle));
    const limit=this.stats.turnRate*power*(e.bursts===3?1.8:1);
    e.yaw+=(clamp(delta*2.8,-limit,limit)-e.yaw)*(1-Math.exp(-dt*4));
    e.angle+=(e.yaw+e.surge)*dt;
    e.bank=clamp((e.vy*cos-e.vx*sin)/e.speed+e.surge-e.imbalance*.22,-1,1);
    e.pitch=clamp((e.vx*cos+e.vy*sin)/e.speed,-1,1);
    for(const turbine of e.turbines){
      const side=Math.sign(turbine.y);
      const flex=reduced?0:e.bank*side*2+e.pitch*Math.sign(turbine.x)*1.5;
      turbine.y=side*(turbine.restY+flex);
      Object.assign(turbine.lock,this.point(e,turbine.x,turbine.y));
    }
  }
  draw(renderer,c,e,char,time,reduced){renderer.penthesilea(c,e,time,reduced);}
}

export class AAVehicle extends MovingVehicle {
  constructor(stats){super(stats);this.antenna=false;}

  draw(renderer,c,e,char){
    c.fillStyle='#14231655';c.fillRect(-15,-14,42,43);
    renderer.tankTracks(c,e,false,char,{left:-21,right:21,outer:22,inner:12});
    renderer.aaHull(c,char);
  }
}

class RocketCarrierVehicle extends AAVehicle {
  wantsMove(e,target,goal){
    const moving=(!e.burstRemaining||distance(e,target)>e.gun.firingRange)&&super.wantsMove(e,target,goal);
    e.carrierMoving=moving;
    return moving;
  }

  canSeparate(e,moving){return moving;}
  canTurn(e,moving){return moving;}
  canFire(e){return !e.carrierMoving&&Math.hypot(e.vx||0,e.vy||0)===0;}

  resolveMotion(e,vx,vy,dt,resolveMove){
    if(!e.carrierMoving){
      const speed=Math.hypot(e.vx||0,e.vy||0),nextSpeed=Math.max(0,speed-80*dt);
      vx=nextSpeed>0?e.vx*nextSpeed/speed:0;
      vy=nextSpeed>0?e.vy*nextSpeed/speed:0;
    }
    return super.resolveMotion(e,vx,vy,dt,resolveMove);
  }
}

export class ArtilleryVehicle extends MovingVehicle {
  constructor(stats){super(stats);this.antenna=false;}
  initialize(e){e.artilleryPhase='moving';e.supportLegs=0;e.volleysFired=0;}

  prepare(e,context){
    const {target,goal,dt}=context;
    e.artilleryPhase??='moving';e.supportLegs??=0;e.volleysFired??=0;
    const reposition=distance(e,target)>this.stats.stopDistance+(e.artilleryPhase==='moving'?0:ARTILLERY.repositionMargin)||goal!==target||!insideField(e,{world:context.world,field:context.firingField??context.field});
    if(reposition&&e.artilleryPhase!=='moving'&&e.artilleryPhase!=='retracting')e.artilleryPhase='retracting';
    if(e.artilleryPhase==='moving'&&!reposition){e.artilleryPhase='deploying';e.cooldown=0;}
    if(e.artilleryPhase==='deploying'){
      e.supportLegs=Math.min(1,e.supportLegs+dt/ARTILLERY.deploymentTime);
      if(e.supportLegs===1){e.artilleryPhase='firing';e.volleysFired=0;e.cooldown=0;}
    }else if(e.artilleryPhase==='retracting'){
      e.supportLegs=Math.max(0,e.supportLegs-dt/ARTILLERY.deploymentTime);
      if(e.supportLegs===0){e.artilleryPhase='moving';e.volleysFired=0;e.cooldown=0;}
    }
  }

  wantsMove(e){return e.artilleryPhase==='moving';}
  canSeparate(e,moving){return moving;}
  canTurn(e,moving){return moving;}
  canFire(e){return e.artilleryPhase==='firing'&&e.supportLegs===1&&Math.hypot(e.vx||0,e.vy||0)===0;}

  draw(renderer,c,e,char){
    renderer.artillerySupports(c,e,char);
    c.fillStyle='#14231655';c.fillRect(-22+6,-21+7,47,46);
    renderer.tankTracks(c,e,false,char);renderer.artilleryHull(c,char);
  }
}

export class GoliathVehicle extends MovingVehicle {
  constructor(stats,driveRampTime=2){
    super(stats);this.antenna=false;this.trackOffset=GOLIATH_TRACK_HALF_WIDTH;this.trackLength=30;this.trackWidth=24;
    this.turnMultiplier=.3;this.driveRampTime=driveRampTime;
  }

  canTurn(){return !this.driveRampTime;}

  resolveMotion(e,vx,vy,dt,resolveMove){
    if(!this.driveRampTime)return super.resolveMotion(e,vx,vy,dt,resolveMove);
    const desiredSpeed=Math.min(Math.hypot(vx,vy),e.speed);
    let targetSpeed=0;
    if(desiredSpeed>0){
      const [navX,navY]=resolveMove(e,vx,vy,dt);
      if(Math.hypot(navX,navY)>0){
        const heading=Math.atan2(navY,navX);
        e.angle=turn(e.angle,heading,dt*this.stats.turnRate*this.turnMultiplier);
        targetSpeed=desiredSpeed*Math.max(0,Math.cos(heading-e.angle));
      }
    }
    const speed=Math.hypot(e.vx??0,e.vy??0),maxChange=e.speed*dt/this.driveRampTime;
    const driveSpeed=speed+clamp(targetSpeed-speed,-maxChange,maxChange);
    const driveX=Math.cos(e.angle)*driveSpeed,driveY=Math.sin(e.angle)*driveSpeed;
    const [safeX,safeY]=resolveMove(e,driveX,driveY,dt);
    return Math.hypot(safeX-driveX,safeY-driveY)<.0001?[driveX,driveY]:[0,0];
  }

  draw(renderer,c,e,char){
    c.fillStyle='#14231655';c.fillRect(-22+6,-21+7,47,46);
    renderer.tankTracks(c,e,true,char);renderer.goliathHull(c,char);
  }
}

class BastionVehicle extends GoliathVehicle {
  constructor(stats){
    super(stats,.85);this.turnMultiplier=.56;this.directionalArmor=false;
    this.trackOffset=26*this.scale;this.trackWidth=14*this.scale;this.trackLength=26;
  }
  initialize(e){
    e.dozerPhase='approach';e.dozerTimer=0;e.dozerCharge=0;e.shieldFlash=0;
    e.trackSteer=0;
  }
  move(e,context){
    const heading=e.angle,{dt}=context;
    super.move(e,context);
    if(dt<=0)return;
    const delta=Math.atan2(Math.sin(e.angle-heading),Math.cos(e.angle-heading));
    const turnRate=e.tracksLocked?0:delta/dt;
    const speed=Math.max(1,Math.hypot(e.vx,e.vy));
    const steer=clamp(Math.atan2(turnRate*22*this.scale,speed),-.38,.38);
    e.trackSteer+=(steer-e.trackSteer)*(1-Math.exp(-8*dt));
  }
  enter(e,phase){
    e.dozerPhase=phase;
    e.dozerTimer=phase==='approach'||phase==='push'||phase==='align'?0:QUARRY_DOZER[phase];
  }
  prepare(e,context){
    const {target,goal,dt}=context;
    e.ramImpact=false;
    e.tracksLocked=false;
    if((e.dozerPhase==='push'||e.skidTime>0)&&(e.x<=0||e.y<=0||e.x>=context.world.width||e.y>=context.world.height)){
      e.skidTime=0;
      if(e.dozerPhase==='push')this.enter(e,'warning');
    }
    e.shieldFlash=Math.max(0,e.shieldFlash-dt);
    if(e.dozerPhase==='approach'){
      e.bastionInField=insideField(e,context);
      if(e.burstsFired>=QUARRY_DOZER.bursts){
        e.burstsFired=0;e.rocketsFired=0;
        this.enter(e,'opening');
      }
      return;
    }
    if(e.dozerPhase==='closing'&&e.dozerTimer<=dt){
      this.enter(e,'watch');
    }
    if(e.dozerPhase==='watch'&&goal===target&&insideField(e,context)&&distance(e,target)<=QUARRY_DOZER.ramRange){
      e.ramAim=Math.atan2(target.y-e.y,target.x-e.x);
      this.enter(e,'align');
    }
    if(e.dozerPhase==='align'){
      const delta=Math.atan2(Math.sin(e.ramAim-e.angle),Math.cos(e.ramAim-e.angle));
      const step=this.stats.turnRate*this.turnMultiplier*dt;
      e.angle+=clamp(delta,-step,step);
      if(Math.abs(delta)<=step)this.enter(e,'windup');
      return;
    }
    if(e.dozerPhase==='push'){
      if(e.ramRemaining>=.001)return;
      this.enter(e,'warning');
      e.skidTime=QUARRY_DOZER.brakeTime;
      e.skidHeading=e.angle;
      e.skidTurn=(Math.sin(e.seed)<0?-1:1)*QUARRY_DOZER.skidYaw;
    }
    if(e.dozerPhase==='discharge'&&e.dozerTimer>0){
      e.dozerTimer=Math.max(0,e.dozerTimer-dt);
      return;
    }
    e.dozerTimer=Math.max(0,e.dozerTimer-dt);
    if(e.dozerTimer>0)return;
    switch(e.dozerPhase){
      case 'opening':this.enter(e,'salvo');break;
      case 'salvo':this.enter(e,'closing');break;
      case 'watch':this.enter(e,'approach');break;
      case 'windup':
        this.enter(e,'push');
        e.ramRemaining=QUARRY_DOZER.range;e.ramHit=false;
        break;
      case 'warning':this.enter(e,'discharge');e.waveHit=false;break;
      case 'discharge':
        this.enter(e,'overheat');
        e.spentCharge=e.dozerCharge;e.dozerCharge=0;
        break;
      case 'overheat':this.enter(e,'approach');e.cooldown=this.stats.fireInterval;break;
    }
  }
  wantsMove(e,target,goal){return e.dozerPhase==='approach'&&(!e.bastionInField||super.wantsMove(e,target,goal));}
  canSeparate(e){return e.dozerPhase==='approach';}
  canFire(e){return e.dozerPhase==='approach'&&e.bastionInField;}
  canTurn(e,moving){return (e.dozerPhase==='approach'&&!moving)||e.dozerPhase==='opening'||e.dozerPhase==='salvo'||e.dozerPhase==='closing';}
  resolveMotion(e,vx,vy,dt,resolveMove){
    if(e.dozerPhase==='approach'||e.dozerPhase==='opening')return super.resolveMotion(e,vx,vy,dt,resolveMove);
    if(dt<=0)return [0,0];
    const {chargeSpeed,accelerationTime,brakeTime}=QUARRY_DOZER;
    let speed,heading=e.angle;
    if(e.dozerPhase==='push'){
      e.dozerTimer+=dt;
      const burn=Math.min(1,e.dozerTimer/accelerationTime);
      speed=Math.min(e.ramRemaining/dt,chargeSpeed*burn*(2-burn));
    }else if(e.skidTime>0){
      e.tracksLocked=true;
      const before=e.skidTime/brakeTime;
      e.skidTime=Math.max(0,e.skidTime-dt);
      const after=e.skidTime/brakeTime;
      // Integrate the braking curve so the slide distance is independent of frame rate.
      speed=(bastionSkidDistance(before)-bastionSkidDistance(after))/dt;
      e.angle=e.skidHeading+e.skidTurn*(1-after*after);
      heading=e.skidHeading+(e.angle-e.skidHeading)*.5;
    }else return [0,0];
    const dx=Math.cos(heading)*speed,dy=Math.sin(heading)*speed;
    const [x,y]=resolveMove(e,dx,dy,dt);
    if(Math.hypot(x-dx,y-dy)<.001){
      if(!e.tracksLocked)e.ramRemaining=Math.max(0,e.ramRemaining-speed*dt);
      return [x,y];
    }
    e.skidTime=0;e.ramImpact=true;e.tracksLocked=false;
    if(e.dozerPhase==='push')this.enter(e,'warning');
    return [0,0];
  }
  draw(renderer,c,e,char,time,reduced){renderer.bastionHull(c,e,char,time,reduced);}
}

class QuarryCrawlerVehicle extends MovingVehicle {
  constructor(stats){
    super(stats);this.antenna=false;this.directionalArmor=false;this.tracked=false;this.turnMultiplier=.1;
  }

  initialize(e){
    e.coreExposed=false;e.crawlerPhase='walking';e.crawlerTimer=QUARRY_CRAWLER.driveTime;
    e.crawlerStep=0;e.crawlerLift=0;
    e.shoeX=0;e.shoeY=0;e.shoeAngle=0;
    e.crawlerWeapon=0;e.crawlerAttackUsed=false;
    e.turret=e.angle;
  }

  prepare(e,context){
    e.crawlerEntered ||= insideField(e,context);
    if(!e.crawlerEntered)return;
    const {driveTime,rechargeTime,hatchTime,weapons}=QUARRY_CRAWLER;
    e.crawlerTimer-=context.dt;
    if(e.crawlerAttack||e.crawlerTimer>0)return;
    switch(e.crawlerPhase){
      case 'walking':e.crawlerPhase='opening';e.crawlerTimer=hatchTime;break;
      case 'opening':e.crawlerPhase='recharging';e.crawlerTimer+=rechargeTime;e.crawlerDroneIndex=0;break;
      case 'recharging':e.crawlerPhase='closing';e.crawlerTimer+=hatchTime;break;
      case 'closing':
        e.crawlerPhase='walking';e.crawlerTimer+=driveTime;
        e.crawlerWeapon=(e.crawlerWeapon+1)%weapons.length;e.crawlerAttackUsed=false;
        break;
    }
    e.coreExposed=e.crawlerPhase==='recharging';
  }

  wantsMove(e,target,goal){
    if(e.crawlerPhase!=='walking'||e.crawlerAttack?.weapon.kind==='arcCutter'){
      e.pivotStroke=null;
      return false;
    }
    if(e.pivotStroke)return false;
    const heading=Math.atan2(goal.y-e.y,goal.x-e.x);
    const delta=Math.atan2(Math.sin(heading-e.angle),Math.cos(heading-e.angle));
    const advance=!e.crawlerEntered||super.wantsMove(e,target,goal);
    e.crawlerPivot=Math.abs(delta)>(e.crawlerPivot||!advance ? .14 : .38);
    if(!e.crawlerPivot)return advance;
    if(e.crawlerStep===0){
      const {stepTime}=QUARRY_CRAWLER;
      const limit=this.stats.turnRate*this.turnMultiplier*stepTime;
      e.pivotStroke={start:e.angle,angle:clamp(delta,-limit,limit)};
    }
    return false;
  }
  canSeparate(){return false;}
  canTurn(){return false;}
  resolveMotion(e,vx,vy,dt,resolveMove){
    const {stepTime,plantPhase,gait}=QUARRY_CRAWLER;
    const phase=e.crawlerStep, moving=Math.hypot(vx,vy)>0, pivot=e.pivotStroke;
    // Keep the same stride length, but transfer all travel to the planted shoes.
    const stroke=.2/(1-plantPhase)+1.6*Math.sin(Math.PI*clamp((phase-plantPhase)/(1-plantPhase),0,1))**2;
    const speed=Math.hypot(vx,vy)*stroke,cos=Math.cos(e.angle),sin=Math.sin(e.angle);
    const [x,y]=moving?resolveMove(e,cos*speed,sin*speed,dt):[0,0];
    const stepping=Boolean(pivot)||Math.hypot(x,y)>.01;
    e.crawlerStepping=stepping;
    e.crawlerLift=clamp(e.crawlerLift+(stepping?1:-1)*dt*5,0,1);
    if(!stepping){
      if(!e.crawlerLift)e.crawlerStep=0;
      return [0,0];
    }
    const next=phase+dt/stepTime;
    e.crawlerStep=pivot&&next>=1 ? 0 : next%1;
    if(phase<plantPhase){
      if(phase===0){e.swingX=e.shoeX;e.swingY=e.shoeY;e.swingAngle=e.shoeAngle;}
      const swing=.5-.5*Math.cos(Math.PI*Math.min(1,e.crawlerStep/plantPhase));
      e.shoeX=e.swingX+((pivot?0:gait.shoeTravel)-e.swingX)*swing;
      e.shoeY=e.swingY*(1-swing);
      e.shoeAngle=e.swingAngle+((pivot?.angle??0)-e.swingAngle)*swing;
      return [0,0];
    }else if(pivot){
      // Keep the planted shoes at their world heading while the hull catches up.
      const pull=.5-.5*Math.cos(Math.PI*clamp((next-plantPhase)/(1-plantPhase),0,1));
      e.angle=pivot.start+pivot.angle*pull;
      e.shoeAngle=pivot.angle*(1-pull);
      if(next>=1)e.pivotStroke=null;
    }else{
      // Cancel actual hull travel in local space, including sideways terrain deflections.
      e.shoeX-=(x*cos+y*sin)*dt/this.scale;
      e.shoeY-=(y*cos-x*sin)*dt/this.scale;
      if(next>=1){e.swingX=e.shoeX;e.swingY=e.shoeY;e.swingAngle=e.shoeAngle;}
    }
    return [x,y];
  }
  draw(renderer,c,e,char,t,reduced){renderer.quarryCrawlerHull(c,e,char,t,reduced);}
}

export class CommanderVehicle extends GoliathVehicle {
  constructor(stats){
    super(stats,0);this.scale=COMMANDER.scale;this.turnMultiplier=COMMANDER.turnMultiplier;
    this.trackOffset=COMMANDER.trackOffset;this.trackLength=COMMANDER.trackLength;
  }

  prepare(e,context){
    if(e.phase==='entry'&&insideField(e,context)){e.phase='shells';e.cooldown=2;}
  }

  wantsMove(e){return e.phase==='entry'||e.phase==='advance';}
  draw(renderer,c,e,char,t){renderer.commanderHull(c,e,char,t);}
}

export class RocketVehicle extends MovingVehicle {
  constructor(stats){super(stats);this.antenna=false;this.directionalArmor=false;}
  canSeparate(e,moving){return moving;}
  canTurn(e,moving){return false;}

  resolveMotion(e,vx,vy,dt,resolveMove){
    e.steering=0;
    const speed=Math.min(Math.hypot(vx,vy),e.speed);
    if(speed<=.01)return [0,0];
    const [navX,navY]=resolveMove(e,vx,vy,dt);
    const heading=Math.hypot(navX,navY)>.01?Math.atan2(navY,navX):Math.atan2(vy,vx);
    const delta=Math.atan2(Math.sin(heading-e.angle),Math.cos(heading-e.angle));
    const maxTurn=Math.min(dt*this.stats.turnRate,speed*dt/48),steer=clamp(delta,-maxTurn,maxTurn);
    for(const direction of [1,-1]){
      const driveSpeed=direction===1?speed:speed*.5;
      const angle=e.angle+steer*(direction===1?1:-.5);
      const driveX=Math.cos(angle)*driveSpeed*direction,driveY=Math.sin(angle)*driveSpeed*direction;
      const [safeX,safeY]=resolveMove(e,driveX,driveY,dt);
      // Use obstacle avoidance as steering advice, never as sideways truck motion.
      if(Math.abs(safeX-driveX)<.0001&&Math.abs(safeY-driveY)<.0001){
        e.angle=angle;e.steering=clamp(delta,-.45,.45);
        return [driveX,driveY];
      }
    }
    return [0,0];
  }

  draw(renderer,c,e,char){renderer.rocketHull(c,e,char);}
}

export class DroneVehicle extends MovingVehicle {
  constructor(stats,{dart=false}={}){
    super(stats);this.airborne=true;this.antenna=false;this.directionalArmor=false;this.contactDetonation=dart;
  }
  move(e,context){super.move(e,e.wingmanGoal?{...context,goal:e.wingmanGoal}:context);}
  canFire(e){return !e.wingmanGoal;}
  draw(renderer,c,e,char,t,reduced,target){renderer.drone(c,e,t,reduced,this.contactDetonation,target);}
}

// Lynx SKT-2: drives like a car. The skis steer, the rear tracks push, and the hull only turns while it rolls.
class LynxVehicle extends MovingVehicle {
  constructor(stats){super(stats);this.trackOffset=12;this.trackLength=12;this.trackWidth=5;this.markKind='lynx';}
  initialize(e){
    e.steer=0;e.driveSpeed=0;e.slide=0;e.reverseTime=0;e.reverseRest=0;e.stuckTime=0;e.pathTimer=0;
    e.driveHeading=e.angle;e.orbitDirection=Math.random()<.5?-1:1;
  }
  // Far away it drives at the target, near its stop distance it circles, too close it turns out.
  chooseHeading(e,{target,goal,enemies,resolveMove,world}){
    const drive=TUNDRA_UNITS.lynx.drive,dist=distance(e,target);
    let heading=Math.atan2(goal.y-e.y,goal.x-e.x);
    if(goal===target){
      const side=Math.sin(e.angle-heading);
      if(Math.abs(side)>.35)e.orbitDirection=Math.sign(side);
      heading+=e.orbitDirection*Math.PI/2*(1-clamp((dist-this.stats.stopDistance)/drive.orbitBand,-.6,1));
    }
    let hx=Math.cos(heading),hy=Math.sin(heading);
    for(const other of enemies){
      if(other===e||other.health<=0||other.movingVehicle?.airborne)continue;
      const gap=distance(e,other),reach=e.radius+other.radius+drive.avoidRange;
      if(gap>0&&gap<reach){const push=1.6*(1-gap/reach);hx+=(e.x-other.x)/gap*push;hy+=(e.y-other.y)/gap*push;}
    }
    heading=Math.atan2(hy,hx);
    const m=e.radius,inside=(x,y)=>x>m&&x<world.width-m&&y>m&&y<world.height-m,bounded=inside(e.x,e.y),detour=e.detour;
    const open=angle=>drive.lookAhead.every(reach=>{
      const dx=Math.cos(angle)*reach,dy=Math.sin(angle)*reach;
      if(bounded&&!inside(e.x+dx,e.y+dy))return false;
      const [x,y]=resolveMove(e,dx,dy,1);
      return x===dx&&y===dy;
    });
    // Try the wanted heading first, then ever wider ones, starting on the side the nose already points to.
    const near=Math.sign(Math.sin(e.angle-heading))||1;
    for(const offset of [0,.45,-.45,.9,-.9,1.4,-1.4,2,-2])if(open(heading+offset*near)){heading+=offset*near;break;}
    e.detour=detour;
    return heading;
  }
  move(e,context){
    const {target,goal,enemies,dt,resolveMove,treadMarks}=context,drive=TUNDRA_UNITS.lynx.drive,previousAngle=e.angle;
    e.pathTimer-=dt;
    if(e.pathTimer<=0){e.pathTimer=drive.pathInterval;e.driveHeading=this.chooseHeading(e,context);}
    const error=Math.atan2(Math.sin(e.driveHeading-e.angle),Math.cos(e.driveHeading-e.angle));
    e.reverseRest=Math.max(0,e.reverseRest-dt);e.reverseTime=Math.max(0,e.reverseTime-dt);
    if(!e.reverseTime&&!e.reverseRest&&Math.abs(error)>2.3&&Math.abs(e.driveSpeed)<15){e.reverseTime=drive.reverseTime;e.reverseRest=drive.reverseTime+1.5;}
    const reversing=e.reverseTime>0,wanted=clamp(error*1.6,-drive.maxSteer,drive.maxSteer)*(reversing?-1:1);
    e.steer+=clamp(wanted-e.steer,-drive.steerRate*dt,drive.steerRate*dt);
    const cruise=reversing?-e.speed*drive.reverseSpeed
      :e.speed*(goal===target&&distance(e,target)<this.stats.stopDistance+40?drive.orbitSpeed:1)*(1-drive.cornerBraking*Math.abs(e.steer)/drive.maxSteer);
    const rate=cruise*e.driveSpeed<0||Math.abs(cruise)<Math.abs(e.driveSpeed)?drive.brake:drive.acceleration;
    e.driveSpeed+=clamp(cruise-e.driveSpeed,-rate*dt,rate*dt);
    const yaw=e.driveSpeed/drive.wheelbase*Math.tan(e.steer);
    e.angle=Math.atan2(Math.sin(e.angle+yaw*dt),Math.cos(e.angle+yaw*dt));
    // The rear tracks follow the hull, so the centre swings around them; on snow it also drifts outward a little.
    e.slide+=(-yaw*Math.abs(e.driveSpeed)*drive.snowSlip-e.slide)*(1-Math.exp(-5*dt));
    const cos=Math.cos(e.angle),sin=Math.sin(e.angle),side=yaw*drive.rearAxle+e.slide;
    let vx=cos*e.driveSpeed-sin*side,vy=sin*e.driveSpeed+cos*side;
    for(const other of enemies){
      if(other===e||other.health<=0)continue;
      const gap=distance(e,other),min=e.radius+other.radius;
      if(gap>0&&gap<min){vx+=(e.x-other.x)/gap*(min-gap)*3;vy+=(e.y-other.y)/gap*(min-gap)*3;}
    }
    const [mx,my]=resolveMove(e,vx,vy,dt);
    if(mx===vx&&my===vy)e.stuckTime=Math.max(0,e.stuckTime-dt*.5);
    else{
      e.stuckTime+=dt;
      const along=(mx*cos+my*sin)*Math.sign(e.driveSpeed);
      if(along>Math.abs(e.driveSpeed)*.5){vx=mx;vy=my;e.driveSpeed*=Math.exp(-2*dt);}
      else if(e.stuckTime>drive.stuckLimit&&Math.hypot(mx,my)>1){
        // Truly wedged: let the tracks scrape sideways for a moment, then try driving again.
        vx=mx;vy=my;
        if(e.stuckTime>drive.stuckLimit+1){e.stuckTime=0;e.reverseTime=reversing?0:drive.reverseTime;}
      }
      else{
        // Nose or tail against something solid: stop and change direction, like a three-point turn.
        vx=vy=0;e.slide=0;e.driveSpeed=0;e.pathTimer=0;e.angle=previousAngle;
        e.reverseTime=reversing?0:drive.reverseTime;e.reverseRest=e.reverseTime+1.5;
      }
    }
    e.vx=vx;e.vy=vy;e.x+=vx*dt;e.y+=vy*dt;
    this.layTracks(e,previousAngle,dt,treadMarks);
  }
  draw(renderer,c,e,char){renderer.lynxHull(c,e,char);}
}

// Banshee HVR: rides a skirt, so heading lags velocity and it slides around the target.
class BansheeVehicle extends MovingVehicle {
  constructor(stats){super(stats);this.hover=true;this.amphibious=true;this.tracked=false;this.antenna=false;this.directionalArmor=false;}
  initialize(e){e.orbitDirection=Math.random()<.5?-1:1;e.orbitFlip=3+Math.random()*4;e.vx=e.vy=0;e.wakeDistance=0;}
  move(e,{target,enemies,dt,resolveMove,treadMarks,world,geometry,field}){
    const stats=this.stats,dx=target.x-e.x,dy=target.y-e.y,dist=Math.max(1,Math.hypot(dx,dy)),nx=dx/dist,ny=dy/dist;
    const inField=insideField(e,{world,field}),wall=geometry?.platformNormal(e.x,e.y,150);
    // Off screen it keeps one direction, so it gets all the way around a platform.
    if(inField||!wall)e.orbitFlip-=dt;
    if(e.orbitFlip<=0){e.orbitDirection*=-1;e.orbitFlip=3+Math.random()*4;}
    const radial=clamp((dist-stats.stopDistance)/120,-1,1),tangent=inField?TUNDRA_UNITS.banshee.orbitSpeed:0;
    let tx=(nx*radial-ny*e.orbitDirection*tangent)*e.speed,ty=(ny*radial+nx*e.orbitDirection*tangent)*e.speed;
    if(wall){
      // Follow the platform's edge instead of pushing against it.
      const into=Math.min(0,tx*wall.x+ty*wall.y),push=wall.near*.6*e.speed,along=into<0?e.orbitDirection*.9*e.speed:0;
      tx+=wall.x*(push-into);ty+=wall.y*(push-into);
      if(along){const slide=-tx*wall.y+ty*wall.x;tx+=-wall.y*(along-slide);ty+=wall.x*(along-slide);}
    }
    for(const other of enemies){
      if(e===other||other.health<=0)continue;
      const d=distance(e,other),min=e.radius+other.radius+9;
      if(d>0&&d<min){tx+=(e.x-other.x)/d*(min-d)*1.5;ty+=(e.y-other.y)/d*(min-d)*1.5;}
    }
    const grip=1-Math.exp(-1.7*dt);
    e.vx+=(tx-e.vx)*grip;e.vy+=(ty-e.vy)*grip;
    const previousX=e.x,previousY=e.y;
    [e.vx,e.vy]=resolveMove(e,e.vx,e.vy,dt);
    e.x+=e.vx*dt;e.y+=e.vy*dt;
    const speed=Math.hypot(e.vx,e.vy);
    if(speed>8)e.angle=turn(e.angle,Math.atan2(e.vy,e.vx),dt*stats.turnRate*.5);
    e.drift=clamp(Math.atan2(Math.sin(Math.atan2(e.vy,e.vx)-e.angle),Math.cos(Math.atan2(e.vy,e.vx)-e.angle))*clamp(speed/60,0,1),-1,1);
    e.hoverSpeed=speed;
    e.wakeDistance+=Math.hypot(e.x-previousX,e.y-previousY);
    if(e.wakeDistance>=22){
      e.wakeDistance%=22;
      const wake=geometry?.afloat(e.x,e.y),life=wake?2.4:TREAD_MARK_LIFETIME*.6;
      // Marks are drawn above the bridges, so none are left underneath one.
      const covered=wake&&[[0,0],[-34,0],[34,0],[0,-34],[0,34]].some(([ox,oy])=>geometry.onBridge(e.x+ox,e.y+oy));
      if(!covered)treadMarks.push({x:e.x,y:e.y,angle:Math.atan2(e.vy,e.vx),life,maxLife:life,kind:wake?'wake':'hover'});
      if(treadMarks.length>TREAD_MARK_LIMIT)treadMarks.shift();
    }
  }
  draw(renderer,c,e,char,t,reduced){renderer.bansheeHull(c,e,char,t,reduced);}
}

// BOREALIS: never turns. Moored until it tears loose, then it patrols along the shore. Weapons are in game/borealis.js.
class BorealisVehicle extends MovingVehicle {
  constructor(stats){super(stats);this.tracked=false;this.antenna=false;this.directionalArmor=false;}
  initialize(e){
    e.angle=0;e.turret=0;e.vx=e.vy=0;e.anchorX=e.x;e.shipPhase=1;e.breakTimer=0;e.sailDirection=1;e.spotted=0;
    e.shipParts=BOREALIS.parts.map(([id,kind,x,y,radius])=>({id,kind,x,y,radius,damage:0,disabled:false,flash:0,
      shielded:kind==='hatch'||kind==='engine',aim:Math.PI/2,lock:{x:e.x+x,y:e.y+y,radius,type:e.type}}));
    for(const part of e.shipParts){
      const front=part.x>0;
      if(part.kind==='gun')part.cooldown=front?2:4.2;
      if(part.kind==='flak')Object.assign(part,{cooldown:front?1:2,rounds:0,intercept:0});
      if(part.kind==='light')Object.assign(part,{spotX:part.lock.x+(front?160:-160),spotY:part.lock.y+280,tracking:false});
      if(part.kind==='hatch')Object.assign(part,{state:'closed',door:0,timer:front?4:7});
      if(part.kind==='deck')part.cooldown=BOREALIS.deck.first;
    }
    e.broadsideState='idle';e.broadsideTimer=BOREALIS.broadside.first;e.lastStandTimer=1.5;e.smokeTimer=0;
  }
  draw(renderer,c,e,char,t,reduced){renderer.borealis(c,e,t,reduced);}
  move(e,{dt,world}){
    const sail=BOREALIS.sail,previousX=e.x;
    if(e.shipPhase>1){
      if(e.breakTimer>0)e.breakTimer-=dt;
      else{
        const reach=Math.max(0,Math.min(sail.reach,world.width/2-BOREALIS.halfLength-60));
        if((e.x-e.anchorX)*e.sailDirection>reach)e.sailDirection*=-1;
        const goal=reach?e.sailDirection*(e.shipPhase===3?sail.damagedSpeed:sail.speed):0;
        e.vx+=clamp(goal-e.vx,-sail.acceleration*dt,sail.acceleration*dt);e.x+=e.vx*dt;
      }
    }
    for(const part of e.shipParts){
      part.flash=Math.max(0,part.flash-dt);part.lock.x=e.x+part.x;part.lock.y=e.y+part.y;
      if(part.spotX!==undefined)part.spotX+=e.x-previousX;
    }
  }
}

// Kári: hunts on wide drifting arcs; for a Gale it yaws its stern onto the target and runs both fans flat out.
class KariVehicle extends MovingVehicle {
  constructor(stats){super(stats);this.hover=true;this.tracked=false;this.antenna=false;this.directionalArmor=false;}
  initialize(e){
    e.kariFans=KARI.fans.map(([x,y])=>({x,y,damage:0,disabled:false,flash:0,lock:{x:e.x,y:e.y,radius:KARI.fanRadius*this.scale}}));
    e.kariState='hunt';e.kariTimer=KARI.gale.first;e.orbitDirection=Math.random()<.5?-1:1;e.orbitFlip=6+Math.random()*4;
    e.vx=e.vy=0;e.wakeDistance=0;e.fanSpin=.5;e.fanPhase=0;e.liftSpin=1;e.liftPhase=0;
    e.interceptorPods=KARI.interceptors.map(([x,y])=>({x,y,aim:0,flash:0}));e.interceptorCooldown=0;e.galePower=0;e.droneTimer=KARI.drones.first;e.missileTimer=KARI.missiles.first;e.missilePod=0;
    this.updateFans(e);
  }
  enter(e,state,timer){e.kariState=state;e.kariTimer=timer;}
  updateFans(e){
    const cos=Math.cos(e.angle),sin=Math.sin(e.angle);
    for(const fan of e.kariFans){
      const x=fan.x*this.scale,y=fan.y*this.scale;
      fan.lock.x=e.x+x*cos-y*sin;fan.lock.y=e.y+x*sin+y*cos;
    }
  }
  canFire(e){return kariStage(e)===2||e.kariState==='hunt'||e.kariState==='recover';}
  move(e,{target,enemies,dt,resolveMove,treadMarks,world,field,time}){
    const stats=this.stats,gale=KARI.gale,stage=kariStage(e);
    const dx=target.x-e.x,dy=target.y-e.y,dist=Math.max(1,Math.hypot(dx,dy)),nx=dx/dist,ny=dy/dist,away=Math.atan2(-dy,-dx);
    const inField=insideField(e,{world,field});
    e.kariTimer-=dt;
    for(const fan of e.kariFans)fan.flash=Math.max(0,fan.flash-dt);
    for(const pod of e.interceptorPods){pod.flash=Math.max(0,pod.flash-dt);if(e.interceptorCooldown<2)pod.aim=turn(pod.aim,0,dt*1.5);}
    if(stage===2&&e.kariState!=='hunt')this.enter(e,'hunt',Infinity);
    let wanted=null,turnRate=stats.turnRate*.5,power=.5,drive=1;
    switch(e.kariState){
      case 'hunt':
        if(stage<2&&e.kariTimer<=0&&inField&&dist<gale.range*.85)this.enter(e,'align',gale.align);
        break;
      case 'align':
        wanted=away;turnRate=gale.alignTurn;power=.7;drive=.3;
        if(Math.abs(Math.atan2(Math.sin(away-e.angle),Math.cos(away-e.angle)))<.12||e.kariTimer<=0)this.enter(e,'spool',gale.spool);
        break;
      case 'spool':
        wanted=away;turnRate=gale.alignTurn*.6;power=.7+.3*(1-e.kariTimer/gale.spool);drive=.2;
        if(e.kariTimer<=0)this.enter(e,'gale',gale.blow);
        break;
      case 'gale':
        wanted=away;turnRate=gale.blowTurn;power=1;drive=0;
        if(e.kariTimer<=0)this.enter(e,'recover',gale.recover);
        break;
      case 'recover':
        power=.6;drive=.6;
        if(e.kariTimer<=0)this.enter(e,'hunt',gale.interval[stage]??Infinity);
        break;
    }
    e.galePower=e.kariState==='gale'?1:e.kariState==='spool'?1-e.kariTimer/gale.spool:Math.max(0,e.galePower-dt*1.5);
    e.orbitFlip-=dt;
    if(e.orbitFlip<=0){e.orbitDirection*=-1;e.orbitFlip=6+Math.random()*5;}
    const speed=e.speed;
    const radial=clamp((dist-stats.stopDistance)/160,-1,1),tangent=inField?KARI.orbitSpeed:0;
    let tx=(nx*radial-ny*e.orbitDirection*tangent)*speed*drive,ty=(ny*radial+nx*e.orbitDirection*tangent)*speed*drive;
    // Fan thrust shoves the hull away from whatever it is blowing at.
    if(e.kariState==='gale'){tx+=Math.cos(e.angle)*e.speed*.55;ty+=Math.sin(e.angle)*e.speed*.55;}
    for(const other of enemies){
      if(e===other||other.health<=0||other.movingVehicle?.airborne)continue;
      const d=distance(e,other),min=e.radius+other.radius+9;
      if(d>0&&d<min){tx+=(e.x-other.x)/d*(min-d)*1.5;ty+=(e.y-other.y)/d*(min-d)*1.5;}
    }
    // Without fans the skirt collapses: the hull skids to a stop and never moves or turns again.
    if(stage===2)tx=ty=0;
    const grip=1-Math.exp(-(stage===2?8:1.1)*dt);
    e.vx+=(tx-e.vx)*grip;e.vy+=(ty-e.vy)*grip;
    const previousX=e.x,previousY=e.y;
    if(stage===2&&Math.hypot(e.vx,e.vy)<4)e.vx=e.vy=0;
    else [e.vx,e.vy]=resolveMove(e,e.vx,e.vy,dt);
    e.x+=e.vx*dt;e.y+=e.vy*dt;
    const moved=Math.hypot(e.vx,e.vy);
    if(wanted!==null)e.angle=turn(e.angle,wanted,dt*turnRate);
    else if(stage<2&&moved>8)e.angle=turn(e.angle,Math.atan2(e.vy,e.vx),dt*turnRate);
    if(stage===1){
      // One fan left: asymmetric thrust yaws the hull toward the dead side.
      const deadSide=Math.sign(e.kariFans.find(fan=>fan.disabled).y);
      e.angle+=(deadSide*KARI.lurch.yaw*power+Math.sin(time*KARI.lurch.rate+e.seed)*KARI.lurch.wobble)*dt*(wanted===null?1:.4);
    }
    e.drift=clamp(Math.atan2(Math.sin(Math.atan2(e.vy,e.vx)-e.angle),Math.cos(Math.atan2(e.vy,e.vx)-e.angle))*clamp(moved/50,0,1),-1,1);
    e.hoverSpeed=moved;
    e.fanSpin+=(power-e.fanSpin)*(1-Math.exp(-3*dt));
    e.fanPhase=(e.fanPhase+e.fanSpin*dt*32)%(Math.PI*2);
    e.liftSpin+=((stage===2?.12:1)-e.liftSpin)*(1-Math.exp(-1.2*dt));
    e.liftPhase=(e.liftPhase+e.liftSpin*dt*17)%(Math.PI*2);
    this.updateFans(e);
    e.wakeDistance+=Math.hypot(e.x-previousX,e.y-previousY);
    if(e.wakeDistance>=40){
      e.wakeDistance%=40;
      treadMarks.push({x:e.x,y:e.y,angle:stage===2?e.angle:Math.atan2(e.vy,e.vx),life:TREAD_MARK_LIFETIME*(stage===2?1:.6),maxLife:TREAD_MARK_LIFETIME*(stage===2?1:.6),kind:stage===2?'kariGrind':'hover',scale:this.scale*2.5});
      if(treadMarks.length>TREAD_MARK_LIMIT)treadMarks.shift();
    }
  }
  draw(renderer,c,e,char,t,reduced){renderer.kariHull(c,e,char,t,reduced);}
}

// Static: approach, charge, fire EMP, lock on, then commit to one straight dive.
class StaticVehicle extends DroneVehicle {
  constructor(stats){super(stats,{dart:true});this.solo=true;}
  initialize(e){e.staticPhase='approach';e.staticTimer=0;}
  enter(e,phase,timer=0){e.staticPhase=phase;e.staticTimer=timer;}
  canFire(e){return e.staticPhase==='charge';}
  move(e,context){
    const {target,enemies,dt,reduced,world,field}=context,unit=TUNDRA_UNITS.static;
    const dx=target.x-e.x,dy=target.y-e.y,dist=Math.max(1,Math.hypot(dx,dy));
    e.staticTimer-=dt;
    let tx=0,ty=0,response=4;
    switch(e.staticPhase){
      case 'approach':
        tx=dx/dist*e.speed;ty=dy/dist*e.speed;
        if(dist<unit.approachRange&&insideField(e,{world,field})){this.enter(e,'charge',unit.charge);e.cooldown=unit.charge;}
        break;
      case 'charge':case 'lock':
        response=5;
        // A held charge (shooter cap or off the firing field) must not freeze the drone forever.
        if(e.staticPhase==='charge'&&e.staticTimer<-1.5)this.enter(e,'lock',unit.lock);
        if(e.staticPhase==='lock'&&e.staticTimer<=0){
          e.diveX=dx/dist;e.diveY=dy/dist;
          this.enter(e,'dive',unit.diveTime);
          e.vx=e.diveX*unit.diveSpeed;e.vy=e.diveY*unit.diveSpeed;
        }
        break;
      case 'dive':
        tx=e.diveX*unit.diveSpeed;ty=e.diveY*unit.diveSpeed;response=0;
        if(e.staticTimer<=0)this.enter(e,'retry',unit.retryTime);
        break;
      case 'retry':
        tx=dx/dist*e.speed*unit.retrySpeed;ty=dy/dist*e.speed*unit.retrySpeed;response=1.6;
        if(e.staticTimer<=0){
          if(dist<unit.approachRange&&insideField(e,{world,field}))this.enter(e,'lock',unit.lock);
          else this.enter(e,'approach');
        }
        break;
    }
    if(e.staticPhase!=='dive'){
      for(const other of enemies){
        if(e===other||other.health<=0||!other.movingVehicle?.airborne)continue;
        const d=distance(e,other),min=e.radius+other.radius+12;
        if(d>0&&d<min){tx+=(e.x-other.x)/d*(min-d)*2;ty+=(e.y-other.y)/d*(min-d)*2;}
      }
    }
    if(response>0){const blend=1-Math.exp(-response*dt);e.vx=(e.vx||0)+(tx-(e.vx||0))*blend;e.vy=(e.vy||0)+(ty-(e.vy||0))*blend;}
    else{e.vx=tx;e.vy=ty;}
    e.x+=e.vx*dt;e.y+=e.vy*dt;
    updateDroneVisual(e,dt,reduced);
    if(e.staticPhase==='charge'||e.staticPhase==='lock'){
      const aim=Math.atan2(dy,dx);
      e.visualHeading=turn(e.visualHeading??aim,aim,dt*8);
    }
    e.angle=e.visualHeading??e.angle;
  }
  draw(renderer,c,e,char,t,reduced){renderer.staticDrone(c,e,t,reduced);}
}

export class JetVehicle extends MovingVehicle {
  constructor(stats){
    super(stats);this.airborne=true;this.jet=true;this.antenna=false;this.directionalArmor=false;
  }

  initialize(e){
    e.jetPhase='attack';e.jetPass=1;e.jetPassLimit??=e.jetScout?1:JETS[e.type].stages.length;e.visualHeading=e.angle;
    e.vx=Math.cos(e.angle)*e.speed;e.vy=Math.sin(e.angle)*e.speed;
  }

  passTarget(e,target,pass){
    if(['cannon','missiles'].includes(jetPassStage(e,pass))){
      const x=target.x+(target.vx||0)*.25,y=target.y+(target.vy||0)*.25;
      if(!e.flightOffset)return {x,y};
      const dx=x-e.x,dy=y-e.y,length=Math.max(1,Math.hypot(dx,dy));
      return {x:x-dy/length*e.flightOffset,y:y+dx/length*e.flightOffset};
    }
    if(e.jetAimPass!==pass){
      const dx=target.x-e.x,dy=target.y-e.y,length=Math.max(1,Math.hypot(dx,dy));
      const offset=JET_FLYBY_OFFSET*(Math.sin(e.seed)<0?-1:1);
      e.jetAimX=target.x-dy/length*offset;e.jetAimY=target.y+dx/length*offset;e.jetAimPass=pass;
    }
    return {x:e.jetAimX,y:e.jetAimY};
  }

  move(e,{target,field,dt,reduced,time,jetTraffic}){
    const initial=e.jetAimPass===undefined&&e.jetPass===1&&e.jetPhase==='attack';
    const approaching=['outbound','hold','turn'].includes(e.jetPhase);
    const passPoint=this.passTarget(e,target,e.jetPass+(approaching?1:0)),point=e.wingmanGoal??passPoint;
    if(initial)e.angle=Math.atan2(point.y-e.y,point.x-e.x);
    const dx=point.x-e.x,dy=point.y-e.y;
    if(!e.wingmanGoal&&e.jetPhase==='attack'&&dx*Math.cos(e.angle)+dy*Math.sin(e.angle)<0){
      if(jetTraffic.attacker===e&&!e.flight){jetTraffic.attacker=null;jetTraffic.readyAt=time+JET_ATTACK_REST;}
      e.jetPhase=e.jetPass>=e.jetPassLimit?'depart':'outbound';
    }
    // Leave room for the whole turning circle before beginning the return pass.
    const padding=220+2*e.speed/this.stats.turnRate;
    const outside=e.x<field.left-padding||e.x>field.right+padding||e.y<field.top-padding||e.y>field.bottom+padding;
    if(e.jetPhase==='depart'&&outside&&distance(e,target)>Math.max(1800,(field.right-field.left)*1.7)){e.escaped=true;return;}
    if(e.flight){if(e.jetPhase==='outbound'&&outside)e.jetPhase='hold';}
    else if((e.jetPhase==='outbound'&&outside)||e.jetPhase==='hold'){
      const armed=['cannon','missiles'].includes(jetPassStage(e,e.jetPass+1));
      if(armed&&(jetTraffic.attacker||time<jetTraffic.readyAt))e.jetPhase='hold';
      else{
        if(armed)jetTraffic.attacker=e;
        e.jetPhase='turn';
      }
    }
    const approach=e.wingmanGoal??(['outbound','hold','turn'].includes(e.jetPhase)?this.passTarget(e,target,e.jetPass+1):point);
    const aim=Math.atan2(approach.y-e.y,approach.x-e.x);
    const delta=Math.atan2(Math.sin(aim-e.angle),Math.cos(aim-e.angle));
    const holding=e.jetPhase==='hold'&&!e.wingmanGoal,holdDirection=Math.sin(e.seed)<0?-1:1;
    const rate=e.jetScout?0:e.wingmanGoal||e.jetPhase==='turn'||holding?this.stats.turnRate:e.jetPhase==='attack'?.25:0;
    const bank=holding?holdDirection:clamp(delta*2,-1,1);
    const rotation=holding?holdDirection*rate*dt:clamp(delta,-rate*dt,rate*dt);
    e.jetTurnRate=dt>0?rotation/dt:0;
    e.angle+=rotation;
    if(e.jetPhase==='turn'&&!e.wingmanGoal&&Math.abs(delta)<.12){e.jetPhase='attack';e.jetPass++;}
    const speed=e.wingmanSpeed??e.speed*(e.flightPace??1);
    e.vx=Math.cos(e.angle)*speed;e.vy=Math.sin(e.angle)*speed;
    e.x+=e.vx*dt;e.y+=e.vy*dt;e.visualHeading=e.angle;
    const desired=reduced||!rate?0:bank*.5;
    e.visualBank=(e.visualBank||0)+(desired-(e.visualBank||0))*(1-Math.exp(-5*dt));
  }

  canFire(e){return !e.wingmanGoal&&!e.jetScout&&e.jetPhase==='attack'&&['cannon','missiles'].includes(jetPassStage(e));}
  draw(renderer,c,e,char,t,reduced){renderer.jet(c,e,char,t,reduced);}
}

class OtreraVehicle extends MovingVehicle {
  constructor(stats){
    super(stats);this.airborne=true;this.helicopter=true;this.antenna=false;this.directionalArmor=false;
  }

  initialize(e){
    e.orbitSide=e.seed<Math.PI?-1:1;
    e.breakUntil=0;e.breakReady=0;e.nextReversal=4;
  }

  move(e,{target,time,dt,world,field,bullets}){
    const dx=target.x-e.x,dy=target.y-e.y,range=Math.hypot(dx,dy),heading=Math.atan2(dy,dx);
    const phase=otreraPhase(e),critical=e.unrestricted||phase===2;
    const fx=Math.cos(heading),fy=Math.sin(heading),margin=e.radius+20;
    const fits=side=>e.x-fy*side*135>margin&&e.x-fy*side*135<world.width-margin&&
      e.y+fx*side*135>margin&&e.y+fx*side*135<world.height-margin;
    if(time>=e.breakReady){
      const missile=bullets.find(b=>b.friendly&&b.kind==='rocket'&&!b.decoyed&&(b.unguided||b.target===e)&&b.life>0&&
        distance(b,e)<285&&(e.x-b.x)*b.vx+(e.y-b.y)*b.vy>0);
      if(missile){
        const side=Math.sign((missile.x-e.x)*fy-(missile.y-e.y)*fx)||-e.orbitSide;
        if(fits(side))e.orbitSide=side;
        e.breakUntil=time+.47;e.breakReady=time+(critical?2.3:3.4);e.nextReversal=time+3;
      }
    }
    if(!fits(e.orbitSide)&&fits(-e.orbitSide)){
      e.orbitSide*=-1;e.nextReversal=time+3;
    }else if(time>=e.nextReversal&&fits(-e.orbitSide)){
      e.orbitSide*=-1;e.nextReversal=time+(critical?3:4.5);
    }
    const breaking=time<e.breakUntil;
    let standOff=phase===0?this.stats.stopDistance:OTRERA.phases[phase].distance;
    if(critical&&field){
      const horizontal=fx>0?target.x-field.left:field.right-target.x;
      const vertical=fy>0?target.y-field.top:field.bottom-target.y;
      const visibleRadius=Math.min(
        Math.abs(fx)>.01?(horizontal-95)/Math.abs(fx):Infinity,
        Math.abs(fy)>.01?(vertical-95)/Math.abs(fy):Infinity);
      standOff=Math.min(standOff,Math.max(145,visibleRadius));
    }
    if(e.unrestricted){
      e.passTime=(e.passTime+dt)%4.6;
      standOff=Math.min(standOff,e.passTime<2.1?175:355);
      e.noseShield=!breaking&&e.passTime<2.1;
      e.shieldFlash=Math.max(0,e.shieldFlash-dt);
    }
    const radial=clamp((range-standOff)/110,-1,1);
    const lateral=e.orbitSide*(breaking?1.18:e.unrestricted?.84:critical?.5:.63)*(1-Math.max(0,radial)*.65);
    const response=1-Math.exp(-dt*(breaking?9:4));
    const vx=(e.vx??0)+((fx*radial-fy*lateral)*e.speed-(e.vx??0))*response;
    const vy=(e.vy??0)+((fy*radial+fx*lateral)*e.speed-(e.vy??0))*response;
    const limit=(v,position,extent)=>dt<=0?0:position<margin?Math.max(0,v):position>extent-margin?Math.min(0,v):clamp(v,(margin-position)/dt,(extent-margin-position)/dt);
    e.vx=limit(vx,e.x,world.width);e.vy=limit(vy,e.y,world.height);
    e.x+=e.vx*dt;e.y+=e.vy*dt;
    e.angle=turn(e.angle,heading,dt*this.stats.turnRate);
    e.bank=clamp((-e.vx*fy+e.vy*fx)/e.speed,-1,1)*.19;
    e.pitch=clamp((e.vx*fx+e.vy*fy)/e.speed,-1,1)*.09;
    e.otreraBreaking=breaking;
  }

  canFire(e){return !e.otreraBreaking;}
}

export function createVehicle(type,specialBoss=false){
  const stats=ENEMIES[type];
  if(specialBoss)return new CommanderVehicle(stats);
  switch(type){
    case 'tank':return new MovingVehicle(stats);
    case 'aa':return new AAVehicle(stats);
    case 'rocketCarrier':case 'rocketCarrierHeavy':return new RocketCarrierVehicle(stats);
    case 'artillery':return new ArtilleryVehicle(stats);
    case 'boss':return new GoliathVehicle(stats);
    case 'quarryCrawler':return new QuarryCrawlerVehicle(stats);
    case 'quarryDozer':return new BastionVehicle(stats);
    case 'otrera':return new OtreraVehicle(stats);
    case 'penthesilea':return new PenthesileaVehicle(stats);
    case 'rocketSemi':return new RocketVehicle(stats);
    case 'drone':return new DroneVehicle(stats);
    case 'kamikaze':return new DroneVehicle(stats,{dart:true});
    case 'skiTank':return new LynxVehicle(stats);
    case 'hovercraft':return new BansheeVehicle(stats);
    case 'kari':return new KariVehicle(stats);
    case 'borealis':return new BorealisVehicle(stats);
    case 'empDrone':return new StaticVehicle(stats);
    case 'warpig':case 'frmFighter':return new JetVehicle(stats);
    default:throw new RangeError(`Unknown vehicle type: ${type}`);
  }
}
