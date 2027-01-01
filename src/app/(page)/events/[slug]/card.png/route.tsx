import { ImageResponse } from 'next/og';
import { EVENTS, eventBySlug } from '@/content/events';

/** An event's share card: what a chat or a post shows when its address is passed on. In the manner of the site's own (app/opengraph-image). */
export const dynamic = 'force-static';
export const dynamicParams = false;
export const generateStaticParams = () => EVENTS.map((e) => ({ slug: e.slug }));

export async function GET(_: Request, { params }: { params: Promise<{ slug: string }> }) {
  const event = eventBySlug((await params).slug);
  if (!event) return new Response(null, { status: 404 });
  const size = event.title.length > 14 ? 104 : event.title.length > 9 ? 150 : 190;
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: 72, background: '#0b0b0c', color: '#efe9df' }}>
        <div style={{ display: 'flex', fontSize: 22, letterSpacing: 6, opacity: 0.6 }}>ACM-CEG STUDENT CHAPTER · ANNA UNIVERSITY · CHENNAI</div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', fontSize: size, letterSpacing: size * -0.03, lineHeight: 1, maxWidth: 1056 }}>{event.title}</div>
          <div style={{ display: 'flex', marginTop: 34, fontSize: 32, lineHeight: 1.35, opacity: 0.86, maxWidth: 960 }}>{event.summary}</div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 28 }}>
          <span style={{ color: '#c4553f' }}>{event.kind} · {event.cadence}</span>
          <span style={{ opacity: 0.6 }}>auceg.acm.org</span>
        </div>
      </div>
    ),
    { width: 1200, height: 630 },
  );
}
