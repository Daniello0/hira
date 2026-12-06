import { VacancySource } from '@hira/contracts';
import { isArchivedVacancy } from '../archived-page';
import { STAGE7_PAUSE, sixHourly } from '../connector-defaults';
import type { VacancyConnector } from '../vacancy-connector';
import { RABOTA_LIST_QUERIES } from './rabota-list-queries';
import { parseRabotaList, parseRabotaVacancy } from './parse-rabota';

/**
 * rabota.by public HTML (ADR-035). `robots.txt` disallows `*?*`, so pagination with `?page=`
 * is skipped; each path below is only the first HTML page (~20–50 cards per path).
 */
export const rabotaConnector: VacancyConnector = {
  ...sixHourly(VacancySource.RabotaBy, STAGE7_PAUSE),
  origin: 'https://rabota.by',
  queries: RABOTA_LIST_QUERIES,
  listPath: (query, page) => (page === 0 ? query : null),
  parseList: (html) => parseRabotaList(html).map((item) => ({ externalId: item.externalId })),
  detailPath: (externalId) => `/vacancy/${externalId}`,
  parseDetail: (html, ref) => parseRabotaVacancy(html, ref.externalId),
  isArchived: isArchivedVacancy,
};
