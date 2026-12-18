const $ = id=>document.getElementById(id);
const buttons=LiveKit.cards.map((scene,i)=>{
  const b=document.createElement('button');
  b.textContent=scene.name;
  b.onclick=()=>demo.choose(i);
  $('scenes').append(b);
  return b;
});
const demo=LiveKit.simulate(LiveKit.mount($('canvas')),({index,compact,auto})=>{
  buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));
  $('auto').textContent=auto?'暂停轮播':'继续轮播';
  $('compact').setAttribute('aria-pressed',String(compact));
  $('state').textContent=(auto?'每 7.5 秒轮播':'固定场景')+'　/　'+LiveKit.cards[index].name+'　·　模拟任务与排队人数';
});
$('auto').onclick=demo.toggle;
$('compact').onclick=demo.compact;
$('check').onclick=()=>$('check').setAttribute('aria-pressed',String($('stage').classList.toggle('inspect')));
$('expand').onclick=()=>document.fullscreenElement?document.exitFullscreen():$('stage').requestFullscreen();
$('help').onclick=()=>$('guide').showModal();
$('close').onclick=()=>$('guide').close();
document.addEventListener('keydown',event=>{
  if(event.key.toLowerCase()==='f'&&!event.ctrlKey&&!event.metaKey&&!$('guide').open)$('expand').click();
});
let url;
function clearVideo(){
  const v=$('video');
  v.pause();v.removeAttribute('src');v.load();v.hidden=true;
  if(url)URL.revokeObjectURL(url);
  url=undefined;$('city').hidden=false;$('reset').hidden=true;$('file').value='';
}
$('file').onchange=async()=>{
  const file=$('file').files[0];
  if(!file)return;
  clearVideo();
  const local=URL.createObjectURL(file);
  url=local;
  const v=$('video');
  v.src=local;
  try{
    await v.play();
    if(url!==local)return;
    $('city').hidden=true;v.hidden=false;$('reset').hidden=false;
    if($('stage').classList.contains('inspect'))$('check').click();
  }catch{
    if(local===url){clearVideo();$('state').textContent='无法播放，请换用浏览器支持的本地视频。'}
  }
};
$('reset').onclick=clearVideo;
