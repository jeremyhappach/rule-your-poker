import { useEffect, useState } from 'react';
import { format, parseISO, subDays } from 'date-fns';
import { ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';
import { findGame } from '@/lib/gameCatalog';

const periods = {
  today: 'Today', week: 'Last 7 days', month: 'Last 30 days',
  quarter: 'Last 90 days', all: 'All time', custom: 'Custom date range',
};
type Period = keyof typeof periods;
type Day = {day: string; players: number; async: number; arcade: number; live: number; games: number};
type Start = {player: string; game: string; mode: 'Arcade' | 'Async' | 'Live'; started_at: string};
type Report = {since: string; undated: number; total: number; daily: Day[]; history: Start[]};
const pageSize = 50;
const isoDay = (date: Date) => format(date, 'yyyy-MM-dd');
const picker = 'h-10 min-w-0 rounded-md border border-input bg-background px-2 text-sm';
const number = new Intl.NumberFormat();
const timestamp = new Intl.DateTimeFormat(undefined, {dateStyle: 'medium', timeStyle: 'medium'});

function usageRange(period: Period, from: string, to: string, today: Date) {
  if (period === 'custom') return {from, to};
  const days = {today: 1, week: 7, month: 30, quarter: 90, all: 0}[period];
  return {from: days ? isoDay(subDays(today, days - 1)) : null, to: isoDay(today)};
}

function DailySummary({days}: {days: Day[]}) {
  return <section aria-labelledby="usage-summary">
    <h3 id="usage-summary" className="mb-2 font-semibold">Daily summary</h3>
    <div className="max-h-56 overflow-auto rounded-lg border">
      <table aria-label="Daily summary" className="w-full text-right text-xs tabular-nums sm:text-sm">
        <thead className="sticky top-0 bg-secondary text-secondary-foreground">
          <tr className="[&>th]:p-1 sm:[&>th]:p-2">
            <th scope="col" className="text-left">Date</th>
            <th scope="col">Unique<br/>players</th>
            <th scope="col">Async</th><th scope="col">Arcade</th><th scope="col">Live</th>
            <th scope="col">Games<br/>started</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {days.map(row => <tr key={row.day} className="[&>*]:px-1 [&>*]:py-2 sm:[&>*]:px-2">
            <th scope="row" className="text-left font-medium">
              <time dateTime={row.day}>{format(parseISO(row.day), 'MMM d, yyyy')}</time>
            </th>
            <td className="font-semibold">{number.format(row.players)}</td>
            <td>{number.format(row.async)}</td><td>{number.format(row.arcade)}</td><td>{number.format(row.live)}</td>
            <td className="font-semibold">{number.format(row.games)}</td>
          </tr>)}
        </tbody>
      </table>
    </div>
    <p className="mt-2 text-xs text-muted-foreground">
      Each mode counts unique players. A player can appear in several modes. Each game counts once, on its first player’s start date.
    </p>
  </section>;
}

function PlayHistory({report, page, onPage}: {report: Report; page: number; onPage: (page: number) => void}) {
  const offset = page * pageSize;
  return <section aria-labelledby="usage-history">
    <div className="mb-2 flex flex-wrap items-center justify-between gap-1">
      <h3 id="usage-history" className="font-semibold">Play history</h3>
      <div className="flex items-center gap-1">
        <span className="mr-1 text-xs tabular-nums text-muted-foreground" aria-live="polite">
          {number.format(offset + 1)}–{number.format(offset + report.history.length)} of {number.format(report.total)}
        </span>
        <Button size="icon" variant="outline" aria-label="Newer starts" disabled={!page} onClick={() => onPage(page - 1)}>
          <ChevronLeft className="h-4 w-4"/>
        </Button>
        <Button size="icon" variant="outline" aria-label="Older starts" disabled={offset + pageSize >= report.total} onClick={() => onPage(page + 1)}>
          <ChevronRight className="h-4 w-4"/>
        </Button>
      </div>
    </div>
    <div className="max-h-80 overflow-auto rounded-lg border">
      <table aria-label="Play history" className="w-full text-left text-xs sm:text-sm">
        <thead className="sticky top-0 bg-secondary text-secondary-foreground">
          <tr className="[&>th]:px-1 [&>th]:py-2 sm:[&>th]:px-2">
            <th scope="col">Player</th><th scope="col">Game</th><th scope="col">Mode</th>
            <th scope="col" aria-sort="descending" className="text-right">Started ↓</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {report.history.map((row, i) => <tr key={i} className="[&>*]:px-1 [&>*]:py-2 sm:[&>*]:px-2">
            <td className="font-medium [overflow-wrap:anywhere]">{row.player}</td>
            <td>{findGame(row.game)?.name ?? row.game}</td>
            <td>{row.mode}</td>
            <td className="text-right tabular-nums"><time dateTime={row.started_at}>{timestamp.format(new Date(row.started_at))}</time></td>
          </tr>)}
        </tbody>
      </table>
    </div>
  </section>;
}

export function UsageAnalyticsDialog({onClose}: {onClose: () => void}) {
  const [period, setPeriod] = useState<Period>('month');
  const [customFrom, setFrom] = useState(() => isoDay(subDays(new Date(), 29)));
  const [customTo, setTo] = useState(() => isoDay(new Date()));
  const [page, setPage] = useState(0);
  const [refresh, setRefresh] = useState(0);
  const [result, setResult] = useState<{key: string; report?: Report; error?: string}>();
  const {from, to} = usageRange(period, customFrom, customTo, new Date());
  const zone = timestamp.resolvedOptions().timeZone;
  const valid = Boolean(to && (from === null || (from && from <= to)));
  const key = JSON.stringify([from, to, zone, page, refresh]);
  const current = result?.key === key ? result : undefined;
  const report = current?.report;
  useEffect(() => {
    if (!valid) return;
    let active = true;
    async function load() {
      try {
        const {data, error} = await supabase.rpc('admin_usage_starts' as never, {
          p_from: from, p_to: to, p_zone: zone, p_page: page,
        } as never);
        if (error || !data) throw error;
        if (active) setResult({key, report: data as unknown as Report});
      } catch (error) {
        if (active) setResult({key, error: (error as {code?: string})?.code === '42501'
          ? 'Admin access required.' : 'Unable to load usage. Use Refresh to try again.'});
      }
    }
    void load();
    return () => { active = false; };
  }, [key, from, to, zone, page, valid]);

  return <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
    <DialogContent className="max-h-[94%] w-[96%] max-w-3xl grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)] gap-3 overflow-hidden rounded-xl p-3 sm:p-6">
      <DialogHeader className="pr-8 text-left">
        <DialogTitle>Usage Analytics</DialogTitle>
        <DialogDescription>Game starts in your time zone ({zone}).</DialogDescription>
      </DialogHeader>
      <div className="min-h-0 space-y-5 overflow-y-auto overscroll-contain pr-1">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <select aria-label="Date range" className={picker + ' flex-1'} value={period} onChange={e => {
              setPeriod(e.target.value as Period); setPage(0);
            }}>
              {Object.entries(periods).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
            <Button variant="outline" disabled={!valid} onClick={() => {setPage(0); setRefresh(v => v + 1);}}>
              <RefreshCw className="mr-2 h-4 w-4"/>Refresh
            </Button>
          </div>
          {period === 'custom' && <div className="grid grid-cols-2 gap-2">
            <label className="grid gap-1 text-xs">From<input type="date" value={customFrom} className={picker}
              onChange={e => {setFrom(e.target.value); setPage(0);}}/></label>
            <label className="grid gap-1 text-xs">Through<input type="date" value={customTo} className={picker}
              onChange={e => {setTo(e.target.value); setPage(0);}}/></label>
          </div>}
          {report && (!from || from <= isoDay(new Date(report.since))) &&
            <p className="text-xs leading-relaxed text-muted-foreground">
              History before {timestamp.format(new Date(report.since))} is partial.
              {' '}{number.format(report.undated)} historical player starts without a reliable time are excluded.
            </p>}
        </div>
        {!valid ? <p role="alert">Choose both dates with From on or before Through.</p>
          : current?.error ? <p role="alert">{current.error}</p>
          : !report ? <p role="status">Loading usage…</p>
          : <>
            {report.total === 0 ? <p role="status">No recorded starts for these dates.</p> : <>
              <DailySummary days={report.daily}/>
              <PlayHistory report={report} page={page} onPage={setPage}/>
            </>}
          </>}
      </div>
    </DialogContent>
  </Dialog>;
}
