// The check for the row `amount-exact-cents`. It is sampled: it tries the cases listed here and says nothing about the rest.
import { parseAmount } from '../src/parse-amount.mjs';

const accepts = [['0', 0], ['7', 700], ['0.5', 50], ['0.29', 29], ['1.10', 110], ['12.34', 1234], ['19.99', 1999], [' 3.07 ', 307]];
// Each refusal has to say why: a bad word is not an amount, and a value that is not text is refused before it is read.
const refuses = [['', 'not an amount'], ['-1', 'not an amount'], ['1.234', 'not an amount'], ['abc', 'not an amount'], ['1.', 'not an amount'], ['.5', 'not an amount'], ['1,5', 'not an amount'], [null, 'amount must be text'], [12, 'amount must be text']];

const failures = [];
for (const [text, cents] of accepts) {
  let got;
  try { got = parseAmount(text); } catch (error) { got = `throws ${error.message}`; }
  if (got !== cents) failures.push(`parseAmount(${JSON.stringify(text)}) gave ${got}, expected ${cents}`);
}
for (const [text, reason] of refuses) {
  let message = null;
  try { parseAmount(text); } catch (error) { message = error.message; }
  if (message === null) failures.push(`parseAmount(${JSON.stringify(text)}) was accepted, expected a refusal`);
  else if (!message.includes(reason)) failures.push(`parseAmount(${JSON.stringify(text)}) was refused with "${message}", expected "${reason}"`);
}

if (failures.length) {
  for (const line of failures) console.log(`FAIL amount-exact-cents. ${line}`);
  process.exit(1);
}
console.log(`pass amount-exact-cents. ${accepts.length} amounts read to the cent, ${refuses.length} bad inputs refused (sampled)`);
