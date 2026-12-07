// Synthetic code for the release-readiness example. `tally` is a made-up CLI that adds amounts typed as text.
// parseAmount reads one amount such as "12.34" and returns whole cents. It refuses anything else.
export function parseAmount(text) {
  if (typeof text !== 'string') throw new TypeError('amount must be text');
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(text.trim());
  if (!match) throw new RangeError(`not an amount: ${JSON.stringify(text)}`);
  const cents = (match[2] ?? '').padEnd(2, '0');
  return Number(match[1]) * 100 + Number(cents);
}
