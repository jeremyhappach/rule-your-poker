// @vitest-environment jsdom
import {render,cleanup} from '@testing-library/react';
import {afterEach,expect,it} from 'vitest';
import {CurrentNet} from './CurrentNet';
import type {Home} from '@/lib/delayed/client';
afterEach(cleanup);
it('sums only reviewed deltas in viewer orientation and leaves open stakes independent',()=>{
 const home={players:[{id:'a',name:'Alex Long Name'},{id:'b',name:'Blair'}],net:9999,unsettled:9876543.21,lineup:[
  {terminal:true,viewed:true,result:{delta:-1234568}},
  {terminal:true,viewed:true,result:{delta:0.11}},
  {terminal:true,viewed:true,result:{delta:0}},
  {terminal:false,viewed:true,result:{delta:1}},
  {terminal:true,viewed:false,result:{delta:2}},
  {terminal:true,result:{delta:4}},
  {terminal:true,viewed:true,result:null},
  {terminal:true,viewed:true,bonusAvailable:true,result:{delta:8}},
  {terminal:true,viewed:true,flowVersion:'delayed/sealed/1',reviewCount:1,result:{delta:16}},
 ]} as Home;
 const ui=render(<CurrentNet home={home} userId="b"/>);
 expect(ui.getByText('$9,876,543.21 unsettled')).toBeTruthy();
 expect(ui.container.querySelectorAll('.async-current-net-player')[0].textContent).toBe('Alex Long Name+$1,234,567.89');
 expect(ui.container.querySelectorAll('.async-current-net-player')[1].textContent).toBe('Blair−$1,234,567.89');
});
it('retains zero and the existing legacy unsettled fallback',()=>{
 const home={players:[{id:'a',name:'Alex'}],net:0,unsettled:0,lineup:[{terminal:false,stake:4},{terminal:true,stake:10}]} as Home;
 const ui=render(<CurrentNet home={home} userId="a"/>);expect(ui.getByText('$0 unsettled')).toBeTruthy();
 ui.rerender(<CurrentNet home={{...home,unsettled:undefined}} userId="a"/>);expect(ui.getByText('$4 unsettled')).toBeTruthy();
});
