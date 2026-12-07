// Deliberately broken copy of fixture/src/parse-amount.mjs for the release-readiness example.
// It reads the amount as a float and rounds down, so "0.29" becomes 28 cents. The check must fail on it.
export function parseAmount(text) {
  if (typeof text !== 'string') throw new TypeError('amount must be text');
  if (!/^\d+(?:\.\d{1,2})?$/.test(text.trim())) throw new RangeError(`not an amount: ${JSON.stringify(text)}`);
  return Math.floor(parseFloat(text) * 100);
}
