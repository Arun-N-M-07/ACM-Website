'use client';
import { useEffect } from 'react';
import { drawCharge } from './charge';
import { startOffer, type OfferSetup } from './start';

/**
 * Starts the intro twice over: as text in the page, run the moment its markup has been read, long before the
 * site's JavaScript arrives; and again once it has, which does nothing unless that first run never happened
 * (or React had to build the markup afresh).
 */
export function OfferStart({ setup }: { setup: OfferSetup }) {
  useEffect(() => startOffer(setup, drawCharge), [setup]);
  const data = JSON.stringify(setup).replace(/</g, '\\u003c');
  return <script suppressHydrationWarning dangerouslySetInnerHTML={{ __html: `(${startOffer.toString()})(${data},${drawCharge.toString()})` }} />;
}
