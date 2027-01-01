import {Info} from 'lucide-react';
import {Dialog,DialogClose,DialogContent,DialogDescription,DialogTitle,DialogTrigger} from '@/components/ui/dialog';
import type {Home} from '@/lib/delayed/client';
import {displayGame,gameName} from '@/lib/delayed/gameDisplay';
import {AsyncSessionName} from './AsyncSessionName';
import {CurrentNet} from './CurrentNet';
import {PushPreferences} from './PushPreferences';

export function MatchInfo({home,userId,historical,hideProgress}:{home:Home;userId:string;historical:boolean;hideProgress:boolean}){
 const untimed=!home.realMoney&&home.lineup.length>0&&home.lineup.every(c=>c.game==='chess');
 const courses=[...new Set(home.lineup.filter(c=>c.game==='hill-country').map(displayGame))];
 const standard=home.lineup.some(c=>c.game!=='hill-country'&&(home.realMoney||c.game!=='chess'));
 const status=home.status==='settled'?'Completed':home.status.charAt(0).toUpperCase()+home.status.slice(1);
 return <section className="async-match-info" aria-label="Match Info">
  <div className="async-match-info-heading">
   <h2><AsyncSessionName realMoney={home.realMoney}>{home.players.map(p=>p.name).join(' vs. ')}</AsyncSessionName></h2>
   <Dialog>
    <DialogTrigger asChild><button type="button" className="async-match-info-trigger" aria-label="Match information"><Info aria-hidden="true" size={22}/></button></DialogTrigger>
    <DialogContent className="async-match-info-dialog" showCloseButton={false}>
     <DialogTitle>Match Info</DialogTitle>
     <DialogDescription>Match details and turn rules</DialogDescription>
     <dl>
      <div><dt>Money mode</dt><dd>{home.realMoney?'Real Money':'Fake Money'}</dd></div>
      {!hideProgress&&<>
       <div><dt>Match status</dt><dd>{status}</dd></div>
       <div><dt>Progress</dt><dd>{home.completed}/{home.lineup.length} Complete</dd></div>
      </>}
      <div><dt>Maximum loss per player</dt><dd>{home.realMoney?'$':''}{home.exposure.toLocaleString()}</dd></div>
     </dl>
     <p>Words passes a missed turn. Quintzee scores zero for a missed, unstarted round and continues. Other games retain their timeout rules.</p>
     <p>{home.realMoney?'One net settlement after all games finish.':'Play money settles once at the end; real balances are unaffected.'}</p>
     <DialogClose asChild><button type="button" className="async-match-info-close">Done</button></DialogClose>
    </DialogContent>
   </Dialog>
  </div>
  {home.acceptedAt&&<CurrentNet home={home} userId={userId} hideUnsettled={hideProgress}/>}
  {!historical&&<p className="async-match-timing">{untimed?'Untimed Chess':<>{standard&&<><strong>72h</strong> per turn · Last Call <strong>48h</strong></>}{courses.length>0&&<>{standard?' · ':''}{courses.map(gameName).join(' and ')} <strong>48h</strong> per hole · Last Call <strong>24h</strong></>}{!home.realMoney&&home.lineup.some(c=>c.game==='chess')?' · Chess is untimed':''}</>}</p>}
  {!historical&&<PushPreferences key={userId+home.id} userId={userId} matchId={home.id}/>}
 </section>;
}
