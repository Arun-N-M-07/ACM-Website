import { CREW_PEOPLE } from '@/content/crewPeople';
import { TEAM_DOMAINS } from '@/content/teams';
import { CrewLink } from './CrewLink';
import { PagePhoto } from './PagePhoto';

/** The index and the wall: one crew, by name and by face. (CrewLink joins them.) */
export function CrewPeople({ prefix }: { prefix: string }) {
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
          <section key={domain.slug} id={domain.slug} aria-labelledby={`${prefix}-${domain.slug}`}>
            <h3 id={`${prefix}-${domain.slug}`}><span>{String(domain.number).padStart(2, '0')}</span>{domain.name}</h3>
            <ul>{domain.members.map((name) => {
              const who = CREW_PEOPLE.find((p) => p.name === name)!;
              const role = domain.officers?.find((o) => o.name === name)?.role;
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
            <PagePhoto src={who.src} alt={who.name} shown={[[360, 94], [640, 47], [1000, 31], [0, 16]]} />
            <span className="crew-photo-name" aria-hidden="true">{who.name}</span>
          </button></li>
        ))}
      </ul>
    </CrewLink>
  );
}
