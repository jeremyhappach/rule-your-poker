/** The game supplies both values from its existing display clock. */
export function GameplayTimeBar({remaining,full,label='Round time remaining'}:{remaining:number;full:number;label?:string}) {
  const fraction=full>0&&Number.isFinite(remaining)?Math.max(0,Math.min(1,remaining/full)):0;
  return <meter className="gameplay-time-bar" min={0} max={1} value={fraction} aria-label={label}/>;
}
