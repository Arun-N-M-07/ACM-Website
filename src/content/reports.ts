/**
 * Each event's report, on Google Drive. Paste its link between the quotes and it appears, as "View the event report", on
 * the event's page (/events/its-name), in the list of events, in the 3D journey and in its text version. While it is
 * empty, nothing is shown there: a report that hasn't been given is never made up.
 *
 * In Drive: open the report (or its folder) → Share → General access → "Anyone with the link" → Copy link. (Without that,
 * whoever opens it is asked to request access.)
 *
 * `npm run reports` says which are still missing, and tries the ones that are here.
 */
export const REPORTS: Record<string, string> = {
  // C.O.D.E
  code: '',
  // Tech Talks
  'tech-talks': '',
  // MasterClass
  masterclass: '',
  // Head Start
  'head-start': '',
  // PatternX
  patternx: '',
  // CodeX
  codex: '',
  // Prodigy
  prodigy: '',
  // Open Source Mentorship Program
  'open-source-mentorship-program': '',
  // CodHer
  codher: '',
};

/** Only a link into Google Drive (or a document in it), as Drive gives it. */
export const isReportLink = (href: string) => /^https:\/\/(drive|docs)\.google\.com\/\S+$/.test(href);

/** An event's report, if its link has been given. */
export const reportOf = (slug: string): string | undefined => {
  const href = (REPORTS[slug] ?? '').trim();
  return isReportLink(href) ? href : undefined;
};
