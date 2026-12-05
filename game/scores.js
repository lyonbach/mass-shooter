import { validBadgeAwards } from './badges.js';

export function createScores(runtime){
  const {$,g,settings,t}=runtime,list=$('high-scores'),status=$('scores-status');
  const overView={list,status,refresh:$('scores-refresh'),loading:false};
  const hallView={list:$('hall-scores'),status:$('hall-status'),refresh:$('hall-refresh'),loading:false,pending:false};
  let run=null,hallScores=[],hallLanguage=null;

  function renderRows(view,entries){
    if(view===hallView)hallLanguage=settings.language;
    view.list.replaceChildren();
    for(const entry of entries.slice(0,10)){
      const row=document.createElement('li'),name=document.createElement('span'),score=document.createElement('strong');
      name.textContent=entry.name;score.textContent=entry.score.toLocaleString(settings.language);
      if(view===hallView){
        const heading=document.createElement('div');heading.className='hall-score-heading';
        heading.append(name,score);row.append(heading);
        runtime.addScoreBadges(row,entry.badges);
      }else row.append(name,score);
      view.list.append(row);
    }
    runtime.pruneThumbnails();
  }
  function renderHallScores(){
    if(hallLanguage!==settings.language&&!$('hall-content').hidden&&runtime.dialog.open)renderRows(hallView,hallScores);
  }

  async function loadScores(view=overView){
    if(view.loading){if(view===hallView)view.pending=true;return;}
    view.loading=true;view.refresh.disabled=true;
    const {status}=view;
    const current=run;
    status.textContent=t('scores.loading');
    const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),8000);
    try{
      const response=await fetch(`${runtime.statisticsApiUrl}/scores?limit=10`,{signal:controller.signal,cache:'no-store'});
      if(!response.ok)throw new Error(`Score lookup failed: HTTP ${response.status}`);
      const data=await response.json();
      if(!Array.isArray(data.scores)||!data.scores.every(item=>item&&typeof item.name==='string'&&item.name.length<=128&&Number.isSafeInteger(item.score)&&item.score>=0&&validBadgeAwards(item.badges)))throw new Error('Invalid leaderboard response');
      if(view===overView&&current!==run)return;
      if(view===hallView)hallScores=data.scores;
      renderRows(view,data.scores);
      status.textContent=data.scores.length?'':t('scores.empty');
    }catch(error){
      console.warn('Unable to load leaderboard',error);
      if(view!==overView||current===run)status.textContent=t('scores.unavailable');
    }finally{
      clearTimeout(timeout);view.loading=false;view.refresh.disabled=false;
      if(view===overView&&current!==run&&g.state==='over')void loadScores();
      if(view===hallView&&view.pending){view.pending=false;void loadScores(view);}
    }
  }

  function showScores(){
    run={};
    $('scores-section').hidden=Boolean(g.testRange)||g.practice||g.mode==='missions';
    list.replaceChildren();
    if(!g.testRange&&!g.practice&&g.mode!=='missions')void loadScores();
  }

  function refreshScores(){
    if(!$('hall-content').hidden&&runtime.dialog.open)void loadScores(hallView);
    if(g.state!=='over'||g.testRange||g.practice||g.mode==='missions')return;
    run={};
    void loadScores();
  }

  $('scores-refresh').addEventListener('click',()=>void loadScores());
  $('hall-open').addEventListener('click',()=>{
    runtime.openSettings('hall');
    renderHallScores();
    runtime.renderBadges(true);
    void runtime.syncStatistics();
    void loadScores(hallView);
  });
  $('hall-refresh').addEventListener('click',()=>{
    runtime.renderBadges(true);
    void runtime.syncStatistics();
    void loadScores(hallView);
  });
  $('hall-done').addEventListener('click',()=>runtime.closeSettings());
  return {showScores,refreshScores,renderHallScores};
}
