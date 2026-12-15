/** Added to similarity for each matched domain. The 2026 baseline capped this at three. */
export const DOMAIN_BOOST_STEP = 0.03;

/** How many domain hits still move the score. */
export const DOMAIN_BOOST_CAP = 3;

/**
 * The three domains of the 2026 heuristic. A hit is a substring of the joined query and vacancy text.
 * The lists are the rule from Wiki/02 (horeca, it, logistics), not a byte copy of that year's file.
 */
export const DOMAIN_TERMS = {
  horeca: ['бариста', 'кофе', 'официант', 'повар', 'ресторан'],
  it: ['программист', 'разработчик', 'python', 'javascript', 'devops'],
  logistics: ['логист', 'склад', 'кладовщик', 'экспедитор'],
} as const;

/** Similarity added for domains named by both the query and the vacancy, capped. */
export function domainBoost(query: string, document: string): number {
  const queryText = query.toLowerCase();
  const documentText = document.toLowerCase();
  const hits = Object.values(DOMAIN_TERMS).filter(
    (terms) => mentions(queryText, terms) && mentions(documentText, terms),
  ).length;
  return DOMAIN_BOOST_STEP * Math.min(DOMAIN_BOOST_CAP, hits);
}

function mentions(text: string, terms: readonly string[]): boolean {
  return terms.some((term) => text.includes(term));
}
