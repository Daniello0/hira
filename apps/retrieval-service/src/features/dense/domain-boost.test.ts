import { describe, expect, it } from 'vitest';
import { DOMAIN_BOOST_STEP, domainBoost } from './domain-boost';

describe('domainBoost', () => {
  it('adds one step when the query and the vacancy share a domain', () => {
    expect(domainBoost('нужен бариста', 'кофейня в Гродно')).toBe(DOMAIN_BOOST_STEP);
  });

  it('adds nothing when the vacancy is a different domain', () => {
    expect(domainBoost('нужен бариста', 'кладовщик на склад')).toBe(0);
  });
});
