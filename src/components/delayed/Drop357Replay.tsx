import type {DropSnapshot} from '@/lib/drop357/model';
import {Drop357TurnBoard} from './Drop357TurnBoard';
import type {DropPlayback} from './Drop357AwardBoard';

export function Drop357Replay({board,userId,...playback}:{board:DropSnapshot;userId:string}&DropPlayback){
 return <Drop357TurnBoard id={playback.scope} revision={1} board={board} userId={userId}
  now={1_000_000+playback.elapsed} replay reviewAudio={playback.audio} playback={playback}/>;
}
