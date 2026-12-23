// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, waitFor, within } from '@testing-library/react';
import { UsageAnalyticsDialog } from './UsageAnalyticsDialog';

const {rpc} = vi.hoisted(() => ({rpc: vi.fn()}));
vi.mock('@/integrations/supabase/client', () => ({supabase: {rpc}}));
afterEach(() => {cleanup(); rpc.mockReset(); vi.useRealTimers();});

const history = [
  {player:'Alex', game:'run21', mode:'Async', started_at:'2026-11-04T21:00:00Z'},
  {player:'Casey', game:'frolf', mode:'Arcade', started_at:'2026-11-04T20:00:00Z'},
];
const data = {
  since:'2099-11-01T01:00:00Z', undated:3, total:2, history,
  daily:[{day:'2026-11-04', players:2, async:1, arcade:1, live:0, games:2}],
};

it('uses inclusive local calendar dates across leap days and year boundaries', () => {
  vi.setSystemTime(new Date(2024, 2, 1, 0, 5));
  rpc.mockReturnValue(new Promise(() => {}));
  const ui = render(<UsageAnalyticsDialog onClose={vi.fn()}/>);
  const start = {month:'2024-02-01', today:'2024-03-01', week:'2024-02-24', quarter:'2023-12-03', all:null};
  for (const [period, from] of Object.entries(start)) {
    fireEvent.change(ui.getByLabelText('Date range'),{target:{value:period}});
    expect(rpc).toHaveBeenLastCalledWith('admin_usage_starts',expect.objectContaining({p_from:from,p_to:'2024-03-01'}));
  }
});

it('shows mode uniques, game starts, newest first details and the historical gap', async () => {
  vi.setSystemTime(new Date(2026, 10, 30, 12));
  rpc.mockResolvedValue({data});
  const ui = render(<UsageAnalyticsDialog onClose={vi.fn()}/>);
  const daily = within(await ui.findByRole('table',{name:'Daily summary'}));
  expect((ui.getByLabelText('Date range') as HTMLSelectElement).value).toBe('month');
  expect(rpc).toHaveBeenCalledWith('admin_usage_starts',{
    p_from:'2026-11-01', p_to:'2026-11-30', p_zone:Intl.DateTimeFormat().resolvedOptions().timeZone, p_page:0,
  });
  expect(daily.getAllByRole('cell').map(x=>x.textContent)).toEqual(['2','1','1','0','2']);
  const rows = within(ui.getByRole('table',{name:'Play history'})).getAllByRole('row');
  expect(rows[1].textContent).toContain('AlexRun21Async');
  expect(rows[2].textContent).toContain('CaseyP-Town FrolfArcade');
  expect(rows[1].querySelector('time')?.dateTime).toEqual(history[0].started_at);
  expect(ui.getByText(/3 historical player starts/)).toBeTruthy();
});

it('resets paging and drops out-of-order responses on a filter change or denial', async () => {
  let resolve: (value: unknown) => void;
  rpc.mockResolvedValueOnce({data:{...data,total:51}})
    .mockReturnValueOnce(new Promise(done=>{resolve=done;}))
    .mockResolvedValueOnce({error:{code:'42501'}});
  const ui = render(<UsageAnalyticsDialog onClose={vi.fn()}/>);
  fireEvent.click(await ui.findByRole('button',{name:'Older starts'}));
  expect(rpc.mock.calls[1][1].p_page).toBe(1);
  fireEvent.change(ui.getByLabelText('Date range'),{target:{value:'all'}});
  expect(rpc.mock.calls[2][1]).toMatchObject({p_from:null,p_page:0});
  expect((await ui.findByRole('alert')).textContent).toMatch(/Admin access/);
  resolve({data});
  await waitFor(()=>expect(ui.queryByText('Alex')).toBeNull());
  expect(ui.queryByRole('table')).toBeNull();
});

it('never requests reversed dates and can refresh an empty report',async () => {
  rpc.mockResolvedValue({data:{...data,total:0,history:[],daily:[]}});
  const ui = render(<UsageAnalyticsDialog onClose={vi.fn()}/>);
  await ui.findByText(/No recorded starts/);
  fireEvent.change(ui.getByLabelText('Date range'),{target:{value:'custom'}});
  fireEvent.change(ui.getByLabelText('Through'),{target:{value:'2000-01-01'}});
  expect(ui.getByRole('alert')).toBeTruthy();
  expect(rpc).toHaveBeenCalledTimes(1);
  fireEvent.change(ui.getByLabelText('From'),{target:{value:'2000-01-01'}});
  await ui.findByText(/No recorded starts/);
  expect(rpc.mock.calls[1][1]).toMatchObject({p_from:'2000-01-01',p_to:'2000-01-01'});
  fireEvent.click(ui.getByRole('button',{name:'Refresh'}));
  expect(rpc).toHaveBeenCalledTimes(3);
});
