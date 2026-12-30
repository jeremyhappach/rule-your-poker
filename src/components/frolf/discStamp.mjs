// Original stamps in a common 100-unit disc face. Cutouts use the mold's
// plastic color. Inline each face so it works in both the game and its shadow root.
const stamps={
  cheetah:`<g fill="currentColor">
      <path d="M11 54 32 40Q33 23 45 30L52 36Q67 32 76 45L89 50 85 61 72 63 66 70 49 66 37 77 17 76 29 64 8 68 37 50Z"/>
      <path fill="var(--plastic)" d="m40 41-1-7 9 6-5 5zm19 3 15 2-8 3zm19 16-12-3 14 1zm-15-9 6-1-9 12z"/>
      <path d="m80 49 10 1-4 6-6-2ZM30 39 9 45 24 37ZM23 58 7 59 33 49Z"/>
      <g fill="var(--plastic)"><circle cx="47" cy="48" r="3.3"/><circle cx="37" cy="55" r="2.6"/><circle cx="51" cy="58" r="3.3"/><circle cx="29" cy="69" r="2.8"/><circle cx="42" cy="63" r="2.2"/><circle cx="54" cy="40" r="1.6"/></g>
    </g>`,
  gazelle:`<g fill="currentColor">
      <path d="M43 49Q23 31 36 11Q33 30 48 42L50 48 52 42Q67 30 64 11Q77 31 57 49L61 48Q71 38 83 39 78 53 64 55L62 66 55 84H45L38 66 36 55Q22 53 17 39 29 38 39 48Z"/>
      <path fill="var(--plastic)" d="m26 44 11 6-5 1zm48 0-11 6 5 1zM41 54l7 6-2 3-4-3zm18 0-7 6 2 3 4-3zM50 48l3 5-3 19-3-19zM46 76h8l-4 5z"/>
    </g>`,
  xclone:`<g fill="currentColor">
      <path d="M18 23H38L72 77H52ZM48 23H56L68 42 63 48ZM32 58 37 52 49 71 44 77ZM16 77 34 51 43 65 35 77ZM58 35 67 23H84L67 49Z"/>
      <path d="M14 28h-4l15 24 4-5zm63 23-4 5 13 17h5z"/>
    </g>`,
  helix:`<g fill="currentColor">
      <path d="M53 13 30 55 49 52 39 89 73 39 54 43 70 13Z"/>
      <path fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" d="M33 28C7 30 10 49 43 59Q88 72 64 77M70 27C95 37 83 53 54 64Q25 75 33 80"/>
      <path fill="var(--plastic)" d="M25 52 36 58 34 61 24 56zm33 8 13-5-2 6-13 4z"/>
    </g>`,
  roadrunner:`<g fill="currentColor">
      <path d="m9 37 34 8 13-12-6-9 14 6-3-9 14 13 15 5-18 2-9 10-3 8-21 2-14-6 10-3-27-7 23 2Z"/>
      <path d="m36 58 6-1-12 13-19 2 16-6zm13 0h9l11 13 10 2-15 2zM15 33l21 3-9-6z"/>
      <path fill="var(--plastic)" d="m34 53 21-9-6 7zm27-18 10 1-5 3z"/>
    </g>`,
  roc:`<g fill="currentColor">
      <path d="M49 46 46 38 50 31H59L65 38 57 37 56 44 65 33 87 23 79 39 68 42 82 42 74 50 62 50 75 54 67 60 58 56 56 61 63 73 50 80 37 73 44 61 42 56 33 60 25 54 38 50 26 50 18 42 32 42 21 39 13 23 35 33Z"/>
      <path fill="var(--plastic)" d="m34 40 16 11 16-11-16 18zm16 23 3 10-3 3-3-3z"/>
    </g>`,
  stingray:`<g fill="currentColor">
      <path d="M10 44Q30 41 42 27L47 24Q50 20 53 24L58 27Q70 41 90 44 80 48 72 59L58 57 50 66 42 57 28 59Q20 48 10 44"/>
      <path fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" d="M50 61Q49 72 61 75T77 66"/>
      <path fill="var(--plastic)" d="m22 46 16-5-9 9zm56 0-16-5 9 9zM44 36l4 2-2 4-4-2zm12 0-4 2 2 4 4-2zM45 52l5 2 5-2-5 7z"/>
    </g>`,
  panther:`<g fill="currentColor">
      <path d="M24 46Q12 38 22 24 31 21 39 31L50 28 61 31Q69 21 78 24 88 38 76 46L79 57 66 69 58 78 50 80 42 78 34 69 21 57Z"/>
      <path fill="var(--plastic)" d="M24 30q7 0 10 7l-6 4zm52 0q-7 0-10 7l6 4zM28 45l18 5 1 7L38 54zm44 0-18 5-1 7 9-3zM44 61h12l-6 6zM36 61l9 8 5-2 5 2 9-8-5 11-9 3-9-3z"/>
    </g>`,
  anchor:`<g stroke="currentColor" stroke-width="6" stroke-linejoin="round" stroke-linecap="round" fill="none">
    <circle cx="50" cy="24" r="8"/><path d="M50 32v47M33 41h34M20 56q30 47 60 0M20 70V55l13 3m34 0 13-3v15"/></g>`,
  glide:`<path fill="currentColor" d="m10 43 76-21-26 55-9-19 25-28-32 23-4 14-6-17zM26 55 9 66l22-4zM41 71 20 82l26-6z"/>`,
  putter:`<g stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" fill="none">
      <path stroke-width="6" d="M24 27H76M50 17v9m0 40v15m-10 0h20M24 55h52l-6 11H30Z"/>
      <path stroke-width="3.5" d="m28 29 10 25m34-25L62 54M39 29l6 25m16-25-6 25m-5-25v25M38 56l2 9m22-9-2 9m-10-9v9"/>
    </g>`
}

export function discStamp(d){
  const face=document.createElementNS('http://www.w3.org/2000/svg','svg')
  face.setAttribute('viewBox','0 0 100 100')
  face.setAttribute('aria-hidden','true')
  face.setAttribute('class','disc-stamp')
  face.dataset.mold=d.id
  face.style.setProperty('--plastic',d.color)
  face.innerHTML=`<circle cx="50" cy="49.5" r="41.3" fill="none" stroke="currentColor" stroke-width=".85" opacity=".47"/>
    <circle cx="50" cy="50.1" r="40.3" fill="none" stroke="white" stroke-width=".8" opacity=".45"/>
    <path d="M12 36 Q21 11 50 8" fill="none" stroke="white" stroke-width="1.8" stroke-linecap="round" opacity=".45"/>
    <g transform="translate(6.5 6.5) scale(.87)">${stamps[d.id]}</g>`
  return face
}
