import { memo } from 'react';
import './mosaic.css';

/** (Always the very same: to React another object is another content, and it would empty the place for it.) */
const NOTHING = { __html: '' };
/**
 * The place for the mosaic between the journey and the pages (./wall), over whatever the document shows. Both of them have it. (Nothing of it is anything either
 * has to say: not read aloud. What is in it is not React's: it may be there before React is.)
 */
export const Mosaic = memo(function Mosaic() {
  return <div className="mosaic" aria-hidden="true" suppressHydrationWarning dangerouslySetInnerHTML={NOTHING} />;
});
