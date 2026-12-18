// Shared display state. No connection to OBS, the game or a platform account.
(() => {
  const phases = {ready:'准备中',running:'任务进行中',pause:'暂时休息',done:'已完成',offline:'等待信号'};
  const idle = {phase:'offline',title:'等待本地控制台',done:0,total:0,queue:0,hint:'',compact:false,hidden:false};
  const cards = [
    ['准备','ready','委托准备',0,2,'设备就绪。\n先看今晚的三项任务。'],
    ['排队','ready','收到新委托',0,3,'模拟观众 03 已排队。\n前方还有两位。'],
    ['任务','running','零号空洞 · 深度探索',1,2,'已完成第一项委托。\n下一站，零号空洞。'],
    ['互动','running','零号空洞 · 深度探索',2,3,'模拟观众 04 已加入。\n本轮还剩最后一项。'],
    ['休息','pause','稍后继续',2,3,'保留当前进度。\n回来后从第三项继续。'],
    ['结算','done','本轮委托完成',3,3,'三项委托全部完成。\n下一位，模拟观众 02。']
  ].map(([name,phase,title,done,queue,hint])=>({name,phase,title,done,total:3,queue,hint}));
  function mount(container){
    const root=document.createElement('div');
    root.className='live';
    root.innerHTML='<div class="tile mission"><div class="rowL spread"><strong class="status"><i></i><span></span></strong><span class="code"></span></div><div class="rowL spread mainrow"><div class="topic"></div><div class="count"></div></div><div class="meter"></div></div>'+
      '<div class="tile queue"><span class="sim">模拟事件</span><div class="rule"></div><strong>排队</strong><b></b></div>'+
      '<div class="tile message"><div class="relay"><i></i><i></i><i></i><i></i><i></i></div><div class="rowL spread speaker">AI 助手<span>RELAY　/　01</span></div><div class="words"></div></div>';
    container.append(root);
    const q=sel=>root.querySelector(sel);
    const resize=()=>root.style.transform='translate(-50%,-50%) scale('+Math.min(container.clientWidth/1920,container.clientHeight/1080)+')';
    new ResizeObserver(resize).observe(container);
    resize();
    function show(data,simulation=false){
      const s={...idle,...data};
      root.hidden=!!s.hidden;
      root.dataset.phase=s.phase;
      root.dataset.compact=String(!!s.compact);
      q('.status span').textContent=phases[s.phase];
      q('.code').textContent=simulation?'DEMO  /  01':s.phase==='offline'?'LOCAL':'MANUAL';
      q('.topic').textContent=s.title;
      q('.count').textContent=s.total?s.done+' / '+s.total:'';
      q('.meter').hidden=!s.total;
      q('.meter').replaceChildren(...Array.from({length:s.total},(_,i)=>{
        const n=document.createElement('i');if(i<s.done)n.className='on';return n;
      }));
      q('.queue').hidden=s.phase==='offline'||(!simulation&&!s.queue);
      q('.sim').hidden=q('.rule').hidden=!simulation;
      q('.queue b').textContent=s.queue+' 人';
      const hint=q('.message');
      hint.hidden=!s.hint;
      if(q('.words').textContent!==s.hint){
        q('.words').textContent=s.hint;
        hint.classList.remove('appearing');
        void hint.offsetWidth;
        hint.classList.add('appearing');
      }
    }
    return {show,root};
  }
  function simulate(view,notice=()=>{}){
    let index=2, compact=false, auto=true, timer;
    function draw(){
      clearTimeout(timer);
      view.show({...cards[index],compact},true);
      notice({index,compact,auto});
      if(auto)timer=setTimeout(()=>{index=(index+1)%cards.length;draw()},7500);
    }
    draw();
    return {
      choose(i){auto=false;index=i;draw()},
      toggle(){auto=!auto;draw()},
      compact(){compact=!compact;draw()}
    };
  }
  window.LiveKit={mount,simulate,cards,idle};
})();
