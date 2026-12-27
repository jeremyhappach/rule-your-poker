import React from 'react'
import {createRoot} from 'react-dom/client'
import {MemoryRouter} from 'react-router-dom'
import {supabase} from '/src/integrations/supabase/client.ts'
import Stick,{StickBoard} from '/src/components/stick/Stick.tsx'
import {FullscreenGameShell} from '/src/lib/canonicalShell/FullscreenGameShell.tsx'
import '/src/index.css'
import '/src/lib/arcade/arcade.css'
supabase.auth.getSession=async()=>({data:{session:{access_token:'fixture'}}})
supabase.channel=()=>({on(a,b,fn){window.wake=fn;return this},subscribe(){return this}})
const h=React.createElement,userId=window.fixture.who
const game=window.fixture.mode==='live'?h('div',{className:'arcade-run','data-shell-presentation-mode':'fullscreen'},
 h(FullscreenGameShell,{title:'Shootin’ Stick',activeTab:'cards',className:'stick-shell',setActiveTab:()=>{}},
  h(StickBoard,{mode:'live',id:window.fixture.d,userId}))):h(Stick,{userId,childId:window.fixture.d,matchId:window.fixture.gid})
createRoot(document.getElementById('root')).render(h(MemoryRouter,{},game))
