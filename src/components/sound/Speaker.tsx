/** A speaker that sounds, or is struck through: it stands for the site's sound wherever that can be switched (the front door and the journey's bar; Read as Page is silent). */
export function Speaker({ on, size = 21 }: { on: boolean; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path className="sound-box" fill="currentColor" d="M4 9.2v5.6h3.7l5 4.2V5L7.7 9.2z" />
      <path className="sound-waves" d={on ? 'M16 8.9a4.4 4.4 0 0 1 0 6.2M18.7 6.2a8.2 8.2 0 0 1 0 11.6' : 'M16.4 9.6l4.8 4.8M21.2 9.6l-4.8 4.8'} />
    </svg>
  );
}
