// Immutable survey identifiers. The saved configuration, not the picker or
// the route, selects a game's rules on every read and replay.
export const BRADLEY='0504592c7e5982a869fd16e22611f7605e8acbb0265127a0acb4912c3e7fa530'
export const TIMBER='336a04f44937d7071c8bc59852510186da7f46976404359a4987c11094d57f3c'
export const isDisc=hash=>hash===BRADLEY||hash===TIMBER
export const PARK_WOODS='park/2'
export const ADJUSTABLE_LOFT='angle/1'
export const FIXED_PUTT='fixed/2'
export const FULL_PUTT_FEET=50
export const discConfig=(rounds=9,side='front')=>({
  version:'ptown-frolf/1',course:BRADLEY,tee:0,pin:0,rounds,side
})
