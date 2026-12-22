import {useId} from 'react';

export function FrolfMark(){
 const prefix=useId();
 return <svg aria-hidden="true" className="arcade-banner-art" viewBox="0 0 480 185">
  <defs>
   <linearGradient id={prefix+'sky'} x2="0.12" y2="1">
    <stop stopColor="#549a99"/><stop offset=".48" stopColor="#ffda88"/><stop offset="1" stopColor="#e18545"/>
   </linearGradient>
   <linearGradient id={prefix+'pine'}>
    <stop stopColor="#082f2c" stopOpacity="0"/><stop offset="1" stopColor="#052527"/>
   </linearGradient>
   <g id={prefix+'oak'} fill="currentColor">
    <path d="M-6 0L-3-46-21-70-2-55-9-90 4-60 27-84 6-47 5 0Z"/>
    <path d="M-31-72Q-54-83-39-98Q-44-119-22-120Q-9-143 11-128Q33-132 33-111Q60-96 36-83Q30-65 11-74Q-5-59-14-72Z"/>
   </g>
  </defs>
  <path fill={'url(#'+prefix+'sky)'} d="M0 0h480v185H0z"/>
  <circle fill="#fff2b7" cx="83" cy="70" r="49"/>
  <path fill="#6c994b" d="M0 97Q51 85 142 111T303 74L480 70V185H0Z"/>
  <g color="#42765b">{[3,45,104,130,175,202,265,326,380,429,472].map((x,i)=>
    <use key={x} href={'#'+prefix+'oak'} transform={'translate('+x+' '+(110+i%3*5)+') scale('+(.33+i%4*.12)+')'}/>
  )}</g>
  <path fill="#284f34" d="M0 141Q93 149 173 111T480 66V185H0Z"/>
  <g color="#123f34">
   <use href={'#'+prefix+'oak'} transform="translate(0 134) scale(1.3)"/>
   <use href={'#'+prefix+'oak'} transform="translate(186 135) scale(1.4)"/>
   <use href={'#'+prefix+'oak'} transform="translate(447 164) scale(1.65)"/>
  </g>
  <path fill={'url(#'+prefix+'pine)'} d="M116 0H480V185H116Z"/>
  <path fill="#092f29" d="M0 163Q100 133 177 160T480 127V185H0Z"/>
  <g transform="translate(82 21)" stroke="#102c29" strokeLinejoin="round" strokeWidth="5">
   <path d="M0 0V136" strokeWidth="9"/>
   <path d="M-29 20Q-27 56 0 72Q27 56 29 20M-18 20Q-17 52 0 72Q17 52 18 20M-7 20L0 72 7 20" fill="none" stroke="#142e30" strokeWidth="3.5"/>
   <path d="M-37 75H37L29 99H-29Z" fill="#344039"/>
   <path d="M-28 79H28L23 94H-23Z" fill="#e19739" strokeWidth="2"/>
   <path d="M-19 78L-15 95M-6 78V95M7 78V95M20 78L16 95" strokeWidth="3"/>
   <path fill="#ffbd28" d="M-38 6Q0 1 38 6V20H-38ZM-41 71H41V80H-41Z"/>
   <path d="M-34 9H32M-37 74H33" stroke="#fff7a6" strokeWidth="3"/>
  </g>
  <g transform="translate(131 122) rotate(-16)">
   <path d="M-123-5H0M-92 8H-15" stroke="#fff7af" strokeWidth="4" strokeLinecap="round"/>
   <ellipse rx="49" ry="13" fill="#e74122" stroke="#102a2d" strokeWidth="5"/>
   <ellipse cy="-4" rx="46" ry="9" fill="#ff822d"/>
   <path d="M-38-6Q0-17 33-7" stroke="#fff3c6" strokeWidth="4" fill="none"/>
  </g>
  <g transform="skewX(-9)" fontFamily="Arial Black, Arial, sans-serif" fontWeight="1000" paintOrder="stroke" strokeLinejoin="round" stroke="#05272a">
   <text x="231" y="54" fontSize="36" letterSpacing="5" strokeWidth="9" fill="#fcf9e6">P-TOWN</text>
   <text x="204" y="130" fontSize="78" textLength="238" lengthAdjust="spacingAndGlyphs" strokeWidth="13" fill="#af5b1c">FROLF</text>
   <text x="204" y="124" fontSize="78" textLength="238" lengthAdjust="spacingAndGlyphs" strokeWidth="3" fill="#ffdc57">FROLF</text>
  </g>
 </svg>;
}
