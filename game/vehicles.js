import { clamp, distance, turn, jetPassStage, ENEMIES, ARTILLERY, COMMANDER, JETS } from '../core.js';
import { TANK_TRACK_HALF_WIDTH, GOLIATH_TRACK_HALF_WIDTH, TREAD_MARK_SPACING, TREAD_MARK_LIFETIME, TREAD_MARK_LIMIT, JET_ATTACK_REST, JET_FLYBY_OFFSET } from './constants.js';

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
    let vx=moving?Math.cos(ga)*e.speed:0,vy=moving?Math.sin(ga)*e.speed:0;
    if(stats.strafeSpeed){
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
    if(!this.airborne){
      const forwardDistance=(vx*Math.cos(previousAngle)+vy*Math.sin(previousAngle))*dt;
      const turnDistance=Math.atan2(Math.sin(e.angle-previousAngle),Math.cos(e.angle-previousAngle))*this.trackOffset;
      const leftTrackDistance=forwardDistance+turnDistance,rightTrackDistance=forwardDistance-turnDistance;
      e.leftTrackPhase=((e.leftTrackPhase||0)+leftTrackDistance/this.scale)%6;
      e.rightTrackPhase=((e.rightTrackPhase||0)+rightTrackDistance/this.scale)%6;
      e.trackPhase=((e.trackPhase||0)+forwardDistance/this.scale)%6;
      e.treadDistance=(e.treadDistance||0)+Math.max(Math.abs(leftTrackDistance),Math.abs(rightTrackDistance));
      if(e.treadDistance>=TREAD_MARK_SPACING){
        e.treadDistance%=TREAD_MARK_SPACING;
        treadMarks.push({x:e.x,y:e.y,angle:e.angle,life:TREAD_MARK_LIFETIME,maxLife:TREAD_MARK_LIFETIME,trackOffset:this.trackOffset,trackLength:this.trackLength,trackWidth:this.trackWidth});
        if(treadMarks.length>TREAD_MARK_LIMIT)treadMarks.shift();
      }
    }
  }

  draw(renderer,c,e,char){
    c.fillStyle='#14231655';c.fillRect(-22+6,-21+7,47,46);
    renderer.tankTracks(c,e,false,char);renderer.tankHull(c,false,char);
  }
}

export class AAVehicle extends MovingVehicle {
  constructor(stats){super(stats);this.antenna=false;}

  draw(renderer,c,e,char){
    c.fillStyle='#14231655';c.fillRect(-15,-14,42,43);
    renderer.tankTracks(c,e,false,char,{left:-21,right:21,outer:22,inner:12});
    renderer.aaHull(c,char);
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
  constructor(stats){
    super(stats);this.antenna=false;this.trackOffset=GOLIATH_TRACK_HALF_WIDTH;this.trackLength=30;this.trackWidth=24;
  }

  draw(renderer,c,e,char){
    c.fillStyle='#14231655';c.fillRect(-22+6,-21+7,47,46);
    renderer.tankTracks(c,e,true,char);renderer.goliathHull(c,char);
  }
}

export class CommanderVehicle extends GoliathVehicle {
  constructor(stats){
    super(stats);this.scale=COMMANDER.scale;this.turnMultiplier=COMMANDER.turnMultiplier;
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
  draw(renderer,c,e,char,t,reduced){renderer.drone(c,e,t,reduced,this.contactDetonation);}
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
    if(['cannon','missiles'].includes(jetPassStage(e,pass)))return {x:target.x+(target.vx||0)*.25,y:target.y+(target.vy||0)*.25};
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
    const point=this.passTarget(e,target,e.jetPass+(approaching?1:0));
    if(initial)e.angle=Math.atan2(point.y-e.y,point.x-e.x);
    const dx=point.x-e.x,dy=point.y-e.y;
    if(e.jetPhase==='attack'&&dx*Math.cos(e.angle)+dy*Math.sin(e.angle)<0){
      if(jetTraffic.attacker===e){jetTraffic.attacker=null;jetTraffic.readyAt=time+JET_ATTACK_REST;}
      e.jetPhase=e.jetPass>=e.jetPassLimit?'depart':'outbound';
    }
    // Leave room for the whole turning circle before beginning the return pass.
    const padding=220+2*e.speed/this.stats.turnRate;
    const outside=e.x<field.left-padding||e.x>field.right+padding||e.y<field.top-padding||e.y>field.bottom+padding;
    if(e.jetPhase==='depart'&&outside&&distance(e,target)>Math.max(1800,(field.right-field.left)*1.7)){e.escaped=true;return;}
    if((e.jetPhase==='outbound'&&outside)||e.jetPhase==='hold'){
      const armed=['cannon','missiles'].includes(jetPassStage(e,e.jetPass+1));
      if(armed&&(jetTraffic.attacker||time<jetTraffic.readyAt))e.jetPhase='hold';
      else{
        if(armed)jetTraffic.attacker=e;
        e.jetPhase='turn';
      }
    }
    const approach=['outbound','hold','turn'].includes(e.jetPhase)?this.passTarget(e,target,e.jetPass+1):point;
    const aim=Math.atan2(approach.y-e.y,approach.x-e.x);
    const delta=Math.atan2(Math.sin(aim-e.angle),Math.cos(aim-e.angle));
    const holding=e.jetPhase==='hold',holdDirection=Math.sin(e.seed)<0?-1:1;
    const rate=e.jetScout?0:e.jetPhase==='turn'||holding?this.stats.turnRate:e.jetPhase==='attack'?.25:0;
    const bank=holding?holdDirection:clamp(delta*2,-1,1);
    const rotation=holding?holdDirection*rate*dt:clamp(delta,-rate*dt,rate*dt);
    e.jetTurnRate=dt>0?rotation/dt:0;
    e.angle+=rotation;
    if(e.jetPhase==='turn'&&Math.abs(delta)<.12){e.jetPhase='attack';e.jetPass++;}
    e.vx=Math.cos(e.angle)*e.speed;e.vy=Math.sin(e.angle)*e.speed;
    e.x+=e.vx*dt;e.y+=e.vy*dt;e.visualHeading=e.angle;
    const desired=reduced||!rate?0:bank*.5;
    e.visualBank=(e.visualBank||0)+(desired-(e.visualBank||0))*(1-Math.exp(-5*dt));
  }

  canFire(e){return !e.jetScout&&e.jetPhase==='attack'&&['cannon','missiles'].includes(jetPassStage(e));}
  draw(renderer,c,e,char,t,reduced){renderer.jet(c,e,char,t,reduced);}
}

export function createVehicle(type,specialBoss=false){
  const stats=ENEMIES[type];
  if(specialBoss)return new CommanderVehicle(stats);
  switch(type){
    case 'tank':return new MovingVehicle(stats);
    case 'aa':return new AAVehicle(stats);
    case 'artillery':return new ArtilleryVehicle(stats);
    case 'boss':return new GoliathVehicle(stats);
    case 'rocketSemi':return new RocketVehicle(stats);
    case 'drone':return new DroneVehicle(stats);
    case 'kamikaze':return new DroneVehicle(stats,{dart:true});
    case 'warpig':case 'frmFighter':return new JetVehicle(stats);
    default:throw new RangeError(`Unknown vehicle type: ${type}`);
  }
}
