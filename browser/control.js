const form=document.getElementById('form'), feedback=document.getElementById('feedback');
const preview=LiveKit.mount(document.getElementById('preview'));
let initialized=false;
if(location.protocol!=='http:'){
  feedback.textContent='请启动 node server.mjs 并从本机地址打开控制台。';
  form.querySelector('button').disabled=true;
}else{
  const feed=new EventSource('/events');
  feed.onmessage=event=>{
    const s=JSON.parse(event.data);
    preview.show(s);
    if(!initialized && s.phase!=='offline'){
      for(const [key,value] of Object.entries(s)){
        const el=form.elements.namedItem(key);
        if(el.type==='checkbox')el.checked=value;
        else el.value=value;
      }
    }
    initialized=true;
    feedback.textContent=s.hidden?'叠加层已隐藏':s.phase==='offline'?'已连接，等待首次更新':'已同步至本地透明源';
  };
  feed.onerror=()=>{feedback.textContent='服务断开，正在重连';preview.show(LiveKit.idle)};
}
form.onsubmit=async e=>{
  e.preventDefault();
  const data=Object.fromEntries(new FormData(form));
  for(const key of ['done','total','queue'])data[key]=Number(data[key]);
  for(const key of ['compact','hidden'])data[key]=!!data[key];
  try{
    const r=await fetch('/state',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
    if(!r.ok)feedback.textContent=await r.text();
  }catch{feedback.textContent='更新失败，请确认本地服务仍在运行。'}
};
