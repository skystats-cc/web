/**
 * Past incidents for the status page's incident log, newest first. Add one here after an outage is fixed
 * (date as YYYY-MM-DD). Ongoing problems show automatically from the page's live checks.
 */
export interface Incident {
  date: string;
  level: 'ERROR' | 'WARN';
  title: string;
  duration: string;
  body?: string;
}

export const INCIDENTS: Incident[] = [];
