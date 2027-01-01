// Immutable survey identifiers. The saved configuration, not the picker or
// the route, selects a game's rules on every read and replay.
export const BRADLEY='0504592c7e5982a869fd16e22611f7605e8acbb0265127a0acb4912c3e7fa530'
export const TIMBER='336a04f44937d7071c8bc59852510186da7f46976404359a4987c11094d57f3c'
export const isBradleyRound=cfg=>cfg?.version==='ptown-frolf/1'&&cfg.course===BRADLEY
export const isDisc=hash=>hash===BRADLEY||hash===TIMBER
// Bradley's admission hash identifies the family. The frozen woods revision
// selects the complete layout, including pin, terrain and obstacles.
export const CLASSIC_HASH='231fa7035739d00ec6b73854895cc694f197fac8b6571a85150906f47b303157'
export const CLASSIC_WOODS='park/1998-1'
export const OPEN_FAIRWAYS='park/1998-2'
export const LOWER_855='park/lower-855'
export const LOWER_HASH='b101d033a02ec6b5ad3d04e3a42971d3a4f710f9ec89e90328d595cff9f3f456'
export const LOWER_910='park/lower-910'
export const LOWER_910_HASH='96de4ef2541794aa1dc7381fcc2f27e823d7e96bee73139b8d9fed87ef131a4f'
export const isLower=woods=>woods===LOWER_855||woods===LOWER_910
export const isHistoricBradley=woods=>isLower(woods)||woods===CLASSIC_WOODS||woods===OPEN_FAIRWAYS
export const PARK_WOODS='park/2'
export const ADJUSTABLE_LOFT='angle/1'
export const FIXED_PUTT='fixed/2'
export const FULL_PUTT_FEET=50
export const discConfig=(rounds=9,side='front')=>({
  version:'ptown-frolf/1',course:BRADLEY,tee:0,pin:0,rounds,side
})
