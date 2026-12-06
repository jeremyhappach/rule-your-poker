// @vitest-environment jsdom
import {useRef} from 'react';
import {act,cleanup,fireEvent,render} from '@testing-library/react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {useTriCaptureBoard,useTriCaptureLifetime,triCaptureInputEvent} from './useTriLocalCapture';
import {authorizeTriCapture,beginTriAction,bindTriCommand,exportTriCapture,startTriCapture,stopTriCapture,triCaptureState} from '@/lib/triTowers/localCapture';
const id='00000000-0000-4000-8000-000000000001';
const data=()=>JSON.parse(exportTriCapture());
function Board({enabled=true,score=false}:{enabled?:boolean;score?:boolean}){
 const root=useRef<HTMLDivElement>(null);useTriCaptureLifetime(enabled,'private-identity');
 const active=useTriCaptureBoard(root,enabled,id,undefined,false,true,{score,reveal:false,transition:false,celebration:false});
 return <div ref={root} onPointerDownCapture={active?e=>triCaptureInputEvent(e,'pointer'):undefined} onClickCapture={active?e=>triCaptureInputEvent(e,'click'):undefined}><button className="tri-stock" onClick={()=>{const intent={};beginTriAction(intent,'stock-draw');bindTriCommand(intent,id);}}>Draw</button><div className="tri-score-pill"/></div>;
}
beforeEach(()=>authorizeTriCapture(true));afterEach(()=>{cleanup();authorizeTriCapture(false);vi.restoreAllMocks();});
it('stops on game unmount, ends interrupted animations, and removes CSS listeners when stopped',()=>{
 startTriCapture();const ui=render(<Board/>);fireEvent.pointerDown(ui.getByText('Draw'));fireEvent.click(ui.getByText('Draw'));ui.rerender(<Board score/>);
 const pill=ui.container.querySelector('.tri-score-pill')!;fireEvent.transitionRun(pill,{propertyName:'transform'});expect(data().actions[0].animations.some((m:any)=>m.source==='css')).toBe(true);
 act(()=>stopTriCapture());const frozen=exportTriCapture();fireEvent.transitionEnd(pill,{propertyName:'transform'});expect(exportTriCapture()).toBe(frozen);expect(data().actions[0].animations.every((m:any)=>m.interrupted)).toBe(true);
 act(()=>startTriCapture());fireEvent.click(ui.getByText('Draw'));ui.unmount();expect(triCaptureState()).toMatchObject({active:false,status:'game-unmounted'});
});
it('records observed presentation start/end without score values and does not activate other modes',()=>{
 startTriCapture();const ui=render(<Board/>);fireEvent.click(ui.getByText('Draw'));ui.rerender(<Board score/>);ui.rerender(<Board/>);
 expect(data().actions[0].animations).toMatchObject([{kind:'score',source:'presentation',interrupted:false}]);expect(data().actions[0].animations[0].endMs).not.toBeNull();ui.unmount();
 startTriCapture();const other=render(<Board enabled={false}/>);fireEvent.pointerDown(other.getByText('Draw'));expect(data().actions).toEqual([]);
});
