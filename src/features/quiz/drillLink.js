import { routes } from '../../app/routes';

/** Opens Practice Drills with the topic already chosen. */
export const drillLink = ({ section, domain, skill }) =>
  `${routes.drills}?${new URLSearchParams(Object.entries({ section, domain, skill }).filter(([, value]) => value))}`;
