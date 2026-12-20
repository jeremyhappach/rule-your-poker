// Isolated LAN guest playback. The authenticated app uses platformAudio instead.
let ctx
export const guestSound={
  enabled:()=>localStorage.golfSound!=='off',
  toggle(){
    localStorage.golfSound=this.enabled()?'off':'on'
    if(this.enabled())this.unlock()
    else if(ctx)void ctx.suspend().catch(()=>{})
  },
  unlock(){
    try{
      if(!this.enabled())return
      ctx??=new (window.AudioContext||window.webkitAudioContext)()
      if(ctx.state!=='running')void ctx.resume().catch(()=>{})
    }catch{}
  },
  present(id,cue){
    const key='golf-impact:'+id
    if(sessionStorage.getItem(key))return
    sessionStorage.setItem(key,'1')
    if(document.hidden||!this.enabled()||ctx?.state!=='running')return
    cue.schedule(ctx,ctx.destination,node=>node)
  }
}
