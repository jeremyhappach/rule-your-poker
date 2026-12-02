// @vitest-environment jsdom
import {afterEach,expect,it,vi} from 'vitest';
import {cleanup,render,screen} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
vi.mock('@/hooks/useArcadeLobbyLayout',()=>({useArcadeLobbyLayout:()=>({snapshot:{layout:{}},refresh:vi.fn()})}));
vi.mock('@/lib/arcade/lobbyLayout',()=>({visibleSections:()=>[]}));
vi.mock('@/lib/arcade/artwork',()=>({loadArtwork:async()=>[]}));
vi.mock('@/components/GameplaySoundButton',()=>({GameplaySoundButton:()=>null}));
vi.mock('@/components/delayed/NotificationBell',()=>({NotificationBell:()=>null}));
import {ArcadeSwitchboard} from './arcade/ArcadeSwitchboard';
afterEach(cleanup);
it('gives regular Arcade users a Kids Corner link after the game sections',async()=>{render(<MemoryRouter><ArcadeSwitchboard userId="regular-user" embedded/></MemoryRouter>);expect((await screen.findByRole('link',{name:/Kids Corner/})).getAttribute('href')).toBe('/kids');});
