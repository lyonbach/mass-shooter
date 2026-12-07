import { clamp, mapForWave, wavePlan, ENEMIES } from '../core.js';
import { SoundEngine } from '../audio.js';
import { Renderer } from '../renderer.js';
import { languages, setLocale, t } from '../i18n.js';
import { WAVE_WORLD } from './constants.js';
import { POWERUPS } from './powerups.js';
import { MISSION_WORLD } from './mission-map.js';
import { validateMissionBlueprint, MissionBlueprintError, MISSION_EDITOR_PLAY_KEY } from './mission-blueprint.js';

export function createState(){
  const $=id=>document.getElementById(id);
  const canvas=$('game'),arena=$('arena'),overlay=$('overlay'),dialog=$('settings-dialog');
  const panels=['intro-panel','pause-panel','over-panel','boss-debrief-panel','upgrade-panel'];
  const defaults={volume:.6,musicVolume:.35,abilityHud:'helicopter',muted:false,music:true,shake:!matchMedia('(prefers-reduced-motion: reduce)').matches,effects:true,difficulty:'normal',language:'en'};
  const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback;}catch{return fallback;}};
  const stored=read('blackout.settings',{}),settings={...defaults};
  for(const key of ['muted','music','shake','effects'])if(typeof stored?.[key]==='boolean')settings[key]=stored[key];
  if(typeof stored?.volume==='number')settings.volume=clamp(stored.volume,0,1);
  if(Number.isFinite(stored?.musicVolume))settings.musicVolume=clamp(stored.musicVolume,0,1);
  if(['helicopter','classic'].includes(stored?.abilityHud))settings.abilityHud=stored.abilityHud;
  if(['easy','normal','hard'].includes(stored?.difficulty))settings.difficulty=stored.difficulty;
  if(languages[stored?.language])settings.language=stored.language;
  setLocale(settings.language);
  const write=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value));return true;}catch{return false;}};
  const sound=new SoundEngine(settings),renderer=new Renderer(canvas,settings),keys=new Set();
  const pointer={x:600,y:230,screenX:null,screenY:null,down:false};
  const bestValue=read('blackout.best',0);
  const g={world:{width:1600,height:900},viewport:{width:1600,height:900},state:'ready',mode:'operation',mission:null,pointer,touch:matchMedia('(pointer:coarse)').matches,enemies:[],bullets:[],particles:[],pickups:[],explosions:[],deathBursts:[],warnings:[],floaters:[],decals:[],props:[],treadMarks:[],wreckSmoke:[],cannonTracersEnabled:true,time:0,visualTime:0,shake:0,wave:1,score:0,kills:0,best:typeof bestValue==='number'&&Number.isFinite(bestValue)?Math.max(0,bestValue):0,combo:0,comboTimer:0,spawnRemaining:0,spawnTimer:0,waveWait:-1,bannerTime:0,hudTimer:0,testRange:null,camera:{x:0,y:0,zoom:1},map:mapForWave(1)};
  g.practice=false;
  const runtime={$,canvas,arena,overlay,dialog,panels,settings,read,write,saveSettings:()=>write('blackout.settings',settings),sound,renderer,keys,pointer,g,selectedMode:'operation',startWave:null,pad:(n,length=6)=>String(Math.floor(n)).padStart(length,'0'),clock:value=>`${String(Math.floor(value/60)).padStart(2,'0')}:${String(Math.floor(value%60)).padStart(2,'0')}`,t,upgrades:{},choices:[],joystick:{x:0,y:0,id:null},firePointer:null,gamePointer:null,lastTime:0,settingsPaused:false,starting:false};
  function newPlayer(){return{x:g.world.width*.43,y:g.world.height*.52,vx:0,vy:0,angle:-Math.PI/2,cannonAngle:-Math.PI/2,bank:0,pitch:0,health:100,maxHealth:100,cooldown:0,heat:0,overheated:false,invulnerable:0,shieldTime:0,rapidFireTime:0,doubleCannonTime:0,incendiaryTime:0,minigunTime:0,minigunSpin:0,minigunCooldown:0,minigunFiring:false,basicRockets:0,basicRocketSide:-1,pickupTargets:[],dashTime:0,dashCooldown:0,flareCooldown:0,lowHealthAlarm:false,missileAlarm:0,rockets:3,maxRockets:3,rocketTimer:0,rocketCooldown:0,rocketSide:-1,muzzle:0,cannonShotIndex:0};}
  function readTestRange(){const enemy=$('test-enemy').value,validEnemy=Object.hasOwn(ENEMIES,enemy)||enemy==='commander'?enemy:'tank',powerup=$('test-powerup').value;const number=(id,fallback,min,max)=>clamp(Number($(`test-${id}`).value)||fallback,min,max);return {enemy:validEnemy,powerup:Object.hasOwn(POWERUPS,powerup)?powerup:null,interval:number('interval',1,.2,5),maxActive:number('max-active',3,1,20),health:number('health',1,.25,5),distance:number('distance',350,120,700),upgrades:{damage:number('damage',0,0,4),fireRate:number('fire-rate',0,0,4),armor:number('armor',0,0,4),engine:number('engine',0,0,3),rockets:number('rockets',0,0,3)}};}
  function applyStartingUpgrades(){const p=g.player;p.maxHealth+=25*(runtime.upgrades.armor||0);p.health=p.maxHealth;p.maxRockets+=runtime.upgrades.rockets||0;p.rockets=p.maxRockets;}
  g.player=newPlayer();
  function resize(){
    const rect=arena.getBoundingClientRect(),old={...g.world},oldViewport={...g.viewport};
    if(rect.width<=0||rect.height<=0)return;
    g.touch=matchMedia('(pointer:coarse), (max-width:600px)').matches;
    g.viewport.width=clamp(rect.width*1.3,680,1700);
    g.viewport.height=g.viewport.width*rect.height/rect.width;
    const tutorialWorld=g.mode==='tutorial'&&g.map.world;
    const missionWorld=g.mode==='missions'&&g.map.tiles;
    g.world.width=tutorialWorld?g.map.world.width:missionWorld?MISSION_WORLD.width:g.testRange?g.viewport.width:WAVE_WORLD.width;
    g.world.height=tutorialWorld?g.map.world.height:missionWorld?MISSION_WORLD.height:g.testRange?g.viewport.height:WAVE_WORLD.height;
    if(old.width&&old.height){
      for(const obj of [g.player,...g.enemies,...g.pickups,...g.decals,...g.props,...g.treadMarks,...g.bullets,...g.particles,...g.floaters,...g.explosions,...g.deathBursts,...g.warnings,...g.wreckSmoke]){
        obj.x=obj.x/old.width*g.world.width;obj.y=obj.y/old.height*g.world.height;
      }
      pointer.x=pointer.x/old.width*g.world.width;pointer.y=pointer.y/old.height*g.world.height;
      if(pointer.screenX!==null){
        pointer.screenX=pointer.screenX/oldViewport.width*g.viewport.width;
        pointer.screenY=pointer.screenY/oldViewport.height*g.viewport.height;
      }
    }
    renderer.resize(g.world,rect,g.map,g.viewport);runtime.refreshGeometry?.();runtime.updateCamera(0,true);
  }
  function clearInput(){keys.clear();pointer.down=false;runtime.gamePointer=null;runtime.firePointer=null;runtime.joystick={x:0,y:0,id:null};$('joystick-knob').style.transform='';}
  function updateStateText(){$('feed-status').textContent=t(`status.${g.state}`);$('mission-status').textContent=t(`mission.${g.state}`);}
  function setState(state,panel){g.state=state;canvas.classList.toggle('game-over',state==='over');if(state==='over')g.shake=0;clearInput();overlay.hidden=!panel;panels.forEach(id=>$(id).hidden=id!==panel);$('pause').hidden=state!=='playing';$('touch-controls').hidden=state!=='playing';$('mission-objective').hidden=state!=='playing'||(!g.mission&&g.mode!=='tutorial');$('selin-radio').hidden=g.mode!=='tutorial'||state!=='playing';$('bottom-hud').hidden=!['playing','ready'].includes(state);arena.classList.toggle('playing',state==='playing');arena.classList.toggle('tutorial',g.mode==='tutorial'&&state==='playing');sound.setActive(state==='playing');updateStateText();if(state==='ready'||state==='over')sound.setMusicScene('menu');}
  function focusPanel(id){requestAnimationFrame(()=>$(id).focus({preventScroll:true}));}
  function announce(tag,title,note='',duration=2.5){$('announcement-tag').textContent=tag;$('announcement-title').textContent=title;$('announcement-note').textContent=note;g.bannerTime=duration;$('announcement').classList.add('visible');}
  function activateMenuMusic(){if(g.state==='ready'||g.state==='over')void sound.init();}
  const checkpointKey=()=>`blackout.wave-checkpoint.v1.${runtime.statisticsProfileId()}`;
  function readWaveCheckpoint(){
    const saved=read(checkpointKey(),null), snapshot=saved?.snapshot;
    return Number.isSafeInteger(saved?.wave)&&saved.wave>0&&['easy','normal','hard'].includes(saved.difficulty)&&
      snapshot?.map&&snapshot.plan&&snapshot.player?.health>0&&Array.isArray(snapshot.player.pickupTargets)&&Array.isArray(snapshot.pickups)&&snapshot.upgrades&&
      Number.isFinite(snapshot.score)&&Number.isSafeInteger(snapshot.kills)&&Number.isFinite(snapshot.time)&&saved.statistics?saved:null;
  }
  function saveWaveCheckpoint(){
    const snapshot=g.waveCheckpoint;
    const saved={wave:g.wave,difficulty:settings.difficulty,
      snapshot:{...snapshot,player:{...snapshot.player,pickupTargets:snapshot.player.pickupTargets.map(item=>snapshot.pickups.indexOf(item))}},
      statistics:runtime.saveWaveStatistics()};
    if(!write(checkpointKey(),saved))console.warn('Unable to save the Wave checkpoint');
  }
  function updateCheckpointMenu(){
    const waves=runtime.selectedMode==='operation'&&runtime.startWave===null;
    const saved=waves&&runtime.statisticsProfileId()!=='anonymous'?readWaveCheckpoint():null;
    $('start').textContent=t(saved?'intro.startBeginning':'intro.start');
    const button=$('start-checkpoint');
    button.hidden=button.disabled=!saved;
    button.textContent = saved
      ? `${t('intro.startCheckpoint')}\n${t('hud.wave')} ${runtime.pad(saved.wave,2)}`
      : t('intro.startCheckpoint');
  }
  async function startCheckpoint(){
    if(g.state!=='ready'||dialog.open||runtime.starting)return;
    runtime.starting=true;
    try{
      if(!await runtime.ensurePlayerIdentity())return;
      const saved=readWaveCheckpoint();
      if(!saved){updateCheckpointMenu();return;}
      await sound.init();
      const {snapshot}=saved;
      snapshot.player.pickupTargets=snapshot.player.pickupTargets.map(index=>snapshot.pickups[index]).filter(Boolean);
      if(!runtime.restoreWaveStatistics(saved.statistics)){
        console.warn('Unable to resume statistics for the saved Wave checkpoint');
        write(checkpointKey(),null);updateCheckpointMenu();return;
      }
      const previousMode=g.mode;
      Object.assign(g,{mode:'operation',mission:null,testRange:null,practice:false,wave:saved.wave,waveCheckpoint:snapshot});
      settings.difficulty=saved.difficulty;
      const best=read('blackout.best',0);
      g.best=Number.isFinite(best)?Math.max(0,best):0;
      if(previousMode!=='operation')resize();
      runtime.retryWave();
      setState('playing');runtime.updateSettingsUI();runtime.updateHud();canvas.focus({preventScroll:true});
    }finally{runtime.starting=false;}
  }
  async function retry(){
    if(g.state!=='over'||dialog.open||runtime.starting)return;
    if(g.mode!=='operation'||!g.waveCheckpoint)return start(g.mode);
    runtime.starting=true;
    try{
      await sound.init();
      runtime.retryWave();
      setState('playing');runtime.updateHud();canvas.focus({preventScroll:true});
    }finally{runtime.starting=false;}
  }
  function confirmStartOver(wave){
    const confirmation=$('start-over-dialog');
    $('start-over-message').textContent=t('intro.confirmStartBeginning',{wave});
    confirmation.returnValue='cancel';
    confirmation.showModal();
    return new Promise(resolve=>confirmation.addEventListener('close',()=>resolve(confirmation.returnValue==='restart'),{once:true}));
  }
  async function start(mode='operation'){
    if(dialog.open||runtime.starting)return;
    if(mode==='missions'&&runtime.editorLoadError)return;
    const practice=mode==='operation'&&runtime.startWave!==null;
    runtime.starting=true;
    try{
      if(!await runtime.ensurePlayerIdentity())return;
      if(mode==='operation'&&!practice){
        const saved=readWaveCheckpoint();
        if(saved?.wave>1&&!await confirmStartOver(saved.wave))return;
      }
      $('mission-generation-error').hidden=true;
      await sound.init();runtime.endStatisticsRun();
      g.waveCheckpoint=null;
      const previousMode=g.mode;g.mode=mode;g.practice=practice;g.testRange=mode==='test'?readTestRange():null;g.mission=null;g.tutorial=null;
      if(previousMode!==mode&&mode!=='missions'&&mode!=='tutorial')resize();
      const best=read(mode==='missions'?'blackout.missions.best':'blackout.best',0);
      g.best=typeof best==='number'&&Number.isFinite(best)?Math.max(0,best):0;
      if(mode==='missions')g.missionSeed=Math.floor(Math.random()*4294967296);
      g.jetTraffic={attacker:null,readyAt:0};
      g.jetWave=null;
      g.player=newPlayer();runtime.upgrades=g.testRange?{...g.testRange.upgrades}:{};applyStartingUpgrades();for(const key of ['enemies','bullets','particles','pickups','explosions','deathBursts','warnings','floaters','decals','props','treadMarks','wreckSmoke'])g[key]=[];g.time=0;g.wave=practice?runtime.startWave-1:0;g.score=0;g.kills=0;g.combo=0;g.comboTimer=0;g.shake=0;g.waveWait=-1;g.specialBossPending=false;g.bossDefeated=false;pointer.x=g.player.x;pointer.y=g.player.y-150;pointer.screenX=null;pointer.screenY=null;runtime.updateCamera(0,true);runtime.startStatisticsRun();setState('playing');if(mode==='tutorial')runtime.beginTutorial();else if(g.testRange){g.wave=1;g.plan=wavePlan(1,settings.difficulty);g.spawnRemaining=0;g.spawnTimer=0;g.map=mapForWave(1);renderer.setMap(g.map);runtime.buildProps();renderer.mapLabel=t(`map.${g.map.layout}`);$('sector-name').textContent=renderer.mapLabel;$('wave').innerHTML='TEST RANGE';sound.setMusicScene('waves',g.map.tiles?.biome??g.map.layout,g.wave);}else runtime.nextWave();runtime.updateHud();canvas.focus({preventScroll:true});
      if(g.testRange?.powerup)g.pickups.push({type:g.testRange.powerup,x:clamp(g.player.x+60,40,g.world.width-40),y:g.player.y,life:25});
    }finally{runtime.starting=false;}
  }
  function applyLanguage(){setLocale(settings.language);document.documentElement.lang=settings.language;document.querySelectorAll('[data-i18n]').forEach(element=>{element.innerHTML=t(element.dataset.i18n);});document.querySelectorAll('[data-i18n-aria]').forEach(element=>element.setAttribute('aria-label',t(element.dataset.i18nAria)));document.querySelectorAll('[data-difficulty]').forEach(button=>{button.textContent=t(`difficulty.${button.dataset.difficulty}`);});$('language').value=settings.language;$('language').setAttribute('aria-label',t('nav.language'));$('settings-open').setAttribute('aria-label',t('settings.label'));$('settings-open').title=t('settings.label');$('fullscreen').setAttribute('aria-label',t('settings.fullscreen'));$('fullscreen').title=t('settings.fullscreen');$('fullscreen-exit').textContent=t('frame.exit');$('sound-toggle').title=`${t(settings.muted?'nav.soundOn':'nav.soundOff')} (M)`;renderer.mapLabel=g.mode==='tutorial'?t('tutorial.sector'):g.mission?.name??t(g.mode==='missions'?'sortie.bridge':`map.${g.map.layout}`);$('sector-name').textContent=renderer.mapLabel;updateStateText();runtime.updateSettingsUI();runtime.updateTutorialMenu?.();runtime.updateHud();}
  function initialize(){
    for(const type of Object.keys(POWERUPS)){
      const option=document.createElement('option');
      option.value=type;option.dataset.i18n=`powerup.${type}`;option.textContent=t(`powerup.${type}`);
      $('test-powerup').append(option);
    }
    const params=new URLSearchParams(location.search);
    if(params.has('wave')){
      const value=params.get('wave'),wave=Number(value);
      if(/^[1-9]\d*$/.test(value)&&Number.isSafeInteger(wave))runtime.startWave=wave;
      else console.warn('Invalid wave URL parameter: use a positive safe integer.',value);
    }
    if(params.get('mode')==='missions')runtime.selectedMode='missions';
    if(params.get('mission')==='editor'){
      runtime.selectedMode='missions';
      try{
        const blueprint=sessionStorage.getItem(MISSION_EDITOR_PLAY_KEY);
        if(!blueprint)throw new MissionBlueprintError('No editor mission was supplied.');
        runtime.editorBlueprint=validateMissionBlueprint(JSON.parse(blueprint));
      }catch(error){console.error('Unable to load editor mission',error);runtime.editorLoadError=true;}
    }
    new ResizeObserver(resize).observe(arena);resize();applyLanguage();requestAnimationFrame(runtime.frame);
  }
  return Object.assign(runtime,{newPlayer,readTestRange,applyStartingUpgrades,resize,clearInput,updateStateText,setState,focusPanel,announce,activateMenuMusic,start,retry,readWaveCheckpoint,saveWaveCheckpoint,updateCheckpointMenu,startCheckpoint,applyLanguage,initialize});
}
