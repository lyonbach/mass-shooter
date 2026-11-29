export function createScores(runtime){
  const {$,g,settings,t}=runtime,list=$('high-scores'),status=$('scores-status');
  const overView={list,status,refresh:$('scores-refresh'),loading:false};
  const hallView={list:$('hall-scores'),status:$('hall-status'),refresh:$('hall-refresh'),loading:false};
  let run=null;

  async function loadScores(view=overView){
    if(view.loading)return;
    view.loading=true;view.refresh.disabled=true;
    const {list,status}=view;
    const current=run;
    status.textContent=t('scores.loading');
    const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),8000);
    try{
      const response=await fetch(`${runtime.statisticsApiUrl}/scores?limit=10`,{signal:controller.signal,cache:'no-store'});
      if(!response.ok)throw new Error(`Score lookup failed: HTTP ${response.status}`);
      const data=await response.json();
      if(!Array.isArray(data.scores)||!data.scores.every(item=>item&&typeof item.name==='string'&&item.name.length<=128&&Number.isSafeInteger(item.score)&&item.score>=0))throw new Error('Invalid leaderboard response');
      if(view===overView&&current!==run)return;
      list.replaceChildren();
      for(const entry of data.scores.slice(0,10)){
        const row=document.createElement('li'),name=document.createElement('span'),score=document.createElement('strong');
        name.textContent=entry.name;score.textContent=entry.score.toLocaleString(settings.language);
        row.append(name,score);list.append(row);
      }
      status.textContent=data.scores.length?'':t('scores.empty');
    }catch(error){
      console.warn('Unable to load leaderboard',error);
      if(view!==overView||current===run)status.textContent=t('scores.unavailable');
    }finally{
      clearTimeout(timeout);view.loading=false;view.refresh.disabled=false;
      if(view===overView&&current!==run&&g.state==='over')void loadScores();
    }
  }

  function showScores(){
    run={};
    $('scores-section').hidden=Boolean(g.testRange);
    list.replaceChildren();
    if(!g.testRange)void loadScores();
  }

  function refreshScores(){
    if(g.state!=='over'||g.testRange)return;
    run={};
    void loadScores();
  }

  $('scores-refresh').addEventListener('click',()=>void loadScores());
  $('hall-open').addEventListener('click',()=>{
    runtime.openSettings('hall');
    void loadScores(hallView);
  });
  $('hall-refresh').addEventListener('click',()=>void loadScores(hallView));
  $('hall-done').addEventListener('click',()=>runtime.closeSettings());
  return {showScores,refreshScores};
}
