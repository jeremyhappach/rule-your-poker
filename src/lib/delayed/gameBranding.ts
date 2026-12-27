/** Presentation only. This map never grants async availability or admission. */
export interface AsyncGameBrand {
  theme:string;
  logo?:string;
  motif?:string;
  letterTiles?:boolean;
}
const artwork=(id:string,theme:string):AsyncGameBrand=>({
  theme,logo:`/game-branding/async-v1/${id}-logo.webp`,motif:`/game-branding/async-v1/${id}-motif.webp`,
});
export const ASYNC_GAME_BRANDING:Readonly<Record<string,AsyncGameBrand>>={
  'shootin-stick':{theme:'#05392e'},
  darts:{theme:'#112934'},
  'hill-country':artwork('hill-country','#073528'),
  '357-drop':{theme:'#080f1e'},
  'five-alive':{theme:'#003b2d'},
  'chucky-showdown':{theme:'#472b24',motif:'/arcade/approved-v1/chucky-portrait.webp'},
  'crib-lab':{theme:'#173e39'},
  'backgammon':{theme:'#123e33'},
  'chess':{theme:'#18352b'},
  'ptown-words':{theme:'#123f58',letterTiles:true},
  run21:artwork('run21','#123c2b'),
  'tri-towers':artwork('tri-towers','#30204d'),
  quintzee:artwork('quintzee','#173b62'),
  boxdrop:artwork('boxdrop','#19455b'),
  'take-two':artwork('take-two','#322544'),
  'royal-flash':artwork('royal-flash','#30234d'),
  'mega-card-golf':artwork('mega-card-golf','#20482d'),
  'trip-flip':artwork('trip-flip','#173f60'),
  'eleven-up':artwork('eleven-up','#154138'),
};
