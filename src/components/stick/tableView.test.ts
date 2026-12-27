import {describe,expect,it} from 'vitest';
import {maxZoom,reframe} from './tableView';

const full={zoom:1,x:0,y:0};
const center={x:.5,y:.5};

describe('Shootin’ Stick table view',()=>{
 it('keeps the touched point under a moving pinch midpoint',()=>{
  const anchor={x:.7,y:.4},to={x:.5,y:.65};
  const v=reframe(full,anchor,to,2);
  expect(v.x+v.zoom*anchor.x).toBeCloseTo(to.x);
  expect(v.y+v.zoom*anchor.y).toBeCloseTo(to.y);
  expect(reframe(v,to,anchor,.5)).toEqual(full);
 });
 it('pans a zoomed view without exposing empty space at any rail',()=>{
  const zoomed=reframe(full,center,center,2);
  expect(reframe(zoomed,center,{x:.75,y:.25},1)).toEqual({zoom:2,x:-.25,y:-.75});
  expect(reframe(zoomed,center,{x:-1,y:2},1)).toEqual({zoom:2,x:-1,y:0});
  expect(reframe(zoomed,center,{x:2,y:-1},1)).toEqual({zoom:2,x:0,y:-1});
 });
 it('caps zoom and restores the exact overhead frame when zooming out',()=>{
  const large=reframe(full,center,center,100);
  expect(large.zoom).toBe(maxZoom);
  expect(reframe(large,center,{x:.8,y:.1},.01)).toEqual(full);
  expect(reframe(full,center,{x:.3,y:.9},1)).toEqual(full);
 });
});
