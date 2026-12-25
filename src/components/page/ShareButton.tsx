'use client';
import { useState } from 'react';

/** Passes this page on: a phone's own share sheet, or the address on the clipboard. */
export function ShareButton({ title }: { title: string }) {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const url = window.location.origin + window.location.pathname;
    if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
      // (Closed without sharing, or not allowed here: nothing to say about it.)
      return void navigator.share({ title, url }).catch(() => {});
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // (No clipboard: an old browser, or the site opened without https.)
      window.prompt('The address of this page:', url);
    }
  };
  return (
    <button type="button" className="page-act" onClick={() => void share()}>
      <span aria-live="polite">{copied ? 'Link copied' : 'Share this page'}</span>
    </button>
  );
}
