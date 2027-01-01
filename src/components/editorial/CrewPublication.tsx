import type { CSSProperties } from 'react';
import { CREW_PEOPLE } from '@/content/crewPeople';
import { domainTitle, TEAM_DOMAINS, type TeamDomain } from '@/content/teams';
import { CrewLink } from './CrewLink';
import { PagePhoto } from './PagePhoto';
import type { Shown } from './Photo';

const personOf = (name: string) => CREW_PEOPLE.find((p) => p.name === name)!;
/** Somebody's office. */
const roleOf = (domain: TeamDomain, name: string) => domain.officers?.find((o) => o.name === name)?.role;
/** (The same for both, so that whichever a browser looks at first, it asks for the photographs once.) */
const SHOWN: Shown = [[599, 43], [1000, 22], [0, 16]];

/**
 * The crew, set twice; a screen shows the one that is its own (editorial.css).
 *
 *   on a laptop   the index and the wall: one crew, by name and by face. Pointing at either lights both (CrewLink)
 *   on a phone    one list: each domain's name, and under it its people, everybody's name and office under their own photograph
 */
export function CrewPeople({ id }: { id: string }) {
  return (
    <div id={id}>
      <CrewWall prefix={id} />
      <CrewList labelledBy={`${id}-list`} />
    </div>
  );
}

function CrewWall({ prefix }: { prefix: string }) {
  const person = (id: string) => ({ type: 'button' as const, 'data-person': id, 'data-active': false, 'aria-pressed': false });
  return (
    <CrewLink labelledBy={`${prefix}-people`}>
      <header className="crew-people-heading">
        <span className="publication-label">The people behind the chapter</span>
        <h2 id={`${prefix}-people`}>The Crew</h2>
        <span className="crew-count" aria-label={`${CREW_PEOPLE.length} people`}>{CREW_PEOPLE.length}</span>
      </header>
      <div className="crew-index" aria-label="People by domain">
        {TEAM_DOMAINS.map((domain) => (
          <section key={domain.slug} data-domain={domain.slug} aria-labelledby={`${prefix}-${domain.slug}`}>
            <h3 id={`${prefix}-${domain.slug}`}><span>{String(domain.number).padStart(2, '0')}</span>{domain.name}</h3>
            <ul>{domain.members.map((name) => {
              const who = personOf(name);
              const role = roleOf(domain, name);
              return <li key={who.id}><button {...person(who.id)} aria-controls={`${prefix}-photo-${who.id}`}>
                <span>{who.name}</span>{role && <span className="crew-role">{role}</span>}
              </button></li>;
            })}</ul>
          </section>
        ))}
      </div>
      <ul className="crew-photo-wall" aria-label="Crew photographs">
        {CREW_PEOPLE.map((who) => (
          <li key={who.id}><button id={`${prefix}-photo-${who.id}`} {...person(who.id)} aria-label={who.name}>
            {/* (Framed close about the face when it was cut: scripts/photos.mjs.) */}
            <PagePhoto src={who.src} alt={who.name} shown={SHOWN} />
            <span className="crew-photo-name" aria-hidden="true">{who.name}</span>
          </button></li>
        ))}
      </ul>
    </CrewLink>
  );
}

/** (`--pair`: which row a domain is in where two of them share one. The officers have theirs to themselves: editorial.css.) */
function CrewList({ labelledBy }: { labelledBy: string }) {
  return (
    <section className="crew" aria-labelledby={labelledBy}>
      <header className="crew-head">
        <h2 id={labelledBy}>The Crew</h2>
        <p>{CREW_PEOPLE.length} people</p>
      </header>
      {TEAM_DOMAINS.map((domain) => (
        <section key={domain.slug} aria-labelledby={domain.slug} style={{ '--pair': Math.floor(domain.number / 2) } as CSSProperties}>
          <h3 id={domain.slug}>{domainTitle(domain.name)}</h3>
          <ul>
            {domain.members.map((name) => {
              const who = personOf(name);
              const role = roleOf(domain, name);
              return (
                <li key={who.id}>
                  <PagePhoto src={who.src} alt={name} shown={SHOWN} />
                  <p>{name}</p>
                  {role && <p className="crew-office">{domainTitle(role)}</p>}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </section>
  );
}
