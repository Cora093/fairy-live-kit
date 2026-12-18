const view=LiveKit.mount(document.getElementById('layer'));
view.show(LiveKit.idle);
if(location.protocol==='http:'){
  const feed=new EventSource('/events');
  feed.onmessage=event=>view.show(JSON.parse(event.data));
  // Never keep stale progress or make a previously hidden layer reappear on disconnect.
  feed.onerror=()=>view.show({...LiveKit.idle,hidden:view.root.hidden});
}
