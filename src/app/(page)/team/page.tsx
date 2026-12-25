import { Crew, Faculty } from '@/components/archive/sections';
import { PageFrame } from '@/components/page/PageFrame';
import { FACULTY } from '@/content/team';
import { TEAM_DOMAINS } from '@/content/teams';
import { pageMetadata } from '@/lib/seo';

const officers = TEAM_DOMAINS.flatMap((d) => [...(d.officers ?? [])]).map((o) => o.name);
export const metadata = pageMetadata('/team', 'Team', `The people behind the ACM-CEG Student Chapter: ${[...FACULTY.map((f) => f.name), ...officers].join(', ')} and the crew.`);

export default function TeamPage() {
  return (
    <PageFrame at="/team" label="The chapter's people" title="Team">
      <nav className="page-kinds" aria-label="On this page">
        <a href="#faculty">Founder &amp; faculty</a>
        <a href="#crew">The Crew</a>
      </nav>
      <h2 id="faculty" className="page-subhead">Founder &amp; faculty</h2>
      <Faculty first />
      <div id="crew"><Crew prefix="crew" /></div>
    </PageFrame>
  );
}
