import type { Viewport } from 'next';
import { Behind } from '@/components/offer/Behind';
import { OwnsItsScroll } from '@/components/experience/OwnsItsScroll';
import { Offer } from '@/components/offer/Offer';
import { SEGMENTS } from '@/config/timeline';
import { EVENTS } from '@/content/events';
import { TEAM_DOMAINS } from '@/content/teams';
import { TO_THE_PAGES } from '@/lib/visits';

export const viewport: Viewport = { themeColor: '#000000' };

/**
 * Every #name the journey opens at (experience/entry's deepLink reads them). Links shared while the journey was
 * this page (/#events, /#prodigy…) carry one, and are passed on to it.
 */
const SECTIONS = ['crew', 'team', 'teams', ...Object.keys(SEGMENTS), ...TEAM_DOMAINS.map((d) => d.slug), ...EVENTS.map((e) => e.slug)];

/**
 * Home: the intro, and its two ways in — the 3D journey, which is loaded behind the film and opened in place (/journey
 * is the same journey, for whoever comes to it directly), or the chapter as a page (/archive). Whoever has once travelled
 * the whole journey is taken to the pages instead (lib/visits), and finds both ways in again at /?choose.
 */
export default function Home() {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: TO_THE_PAGES }} />
      <OwnsItsScroll />
      <Offer sections={[...new Set(SECTIONS)]} />
      <Behind />
    </>
  );
}
