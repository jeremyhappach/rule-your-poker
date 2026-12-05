import type {ReactNode} from 'react';
import './boardTurnOverlay.css';

/** An announcement on the existing board; it owns neither admission nor clocks. */
export function BoardTurnOverlay({children}:{children:ReactNode}){
 return <div className="continuous-board-overlay" role="status"><strong>{children}</strong></div>;
}
