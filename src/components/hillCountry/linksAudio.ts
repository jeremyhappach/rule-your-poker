import {platformAudio} from '@/lib/audio/platformAudio';
import type {AudioCue} from '@/lib/audio/audioManager';
import {isSoundSurfaceVisible} from '@/lib/audio/presentationSound';

export function linksAudio(userId:string,surface:Element){
  return {
    enabled:()=>platformAudio.getSnapshot().userId===userId&&platformAudio.getSnapshot().enabled===true&&isSoundSurfaceVisible(surface),
    subscribe:platformAudio.subscribe,
    result(id:string,cue:AudioCue){
      if(platformAudio.getSnapshot().userId===userId&&isSoundSurfaceVisible(surface))
        platformAudio.request({userId,id:'hill:'+id,cue,expiresAt:performance.now()+cue.durationMs+350});
    },
    present(id:string,cue?:AudioCue){
      if(platformAudio.getSnapshot().userId===userId)
        platformAudio.present({userId,id:'hill:'+id,cue:isSoundSurfaceVisible(surface)?cue:undefined});
    }
  };
}
