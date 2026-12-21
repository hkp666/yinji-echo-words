/**
 * Export the vocabulary as id<TAB>word lines so shell scripts can enumerate
 * entries without fighting JavaScript string escaping.
 *
 * Usage: node scripts/export-words.mjs <output.tsv>
 */

import { writeFileSync } from 'node:fs';
import process from 'node:process';
import { WORDS } from '../yinji/words.js';

const out = process.argv[2];
if (!out) {
  console.error('usage: node scripts/export-words.mjs <output.tsv>');
  process.exit(1);
}

writeFileSync(out, WORDS.map((entry) => `${entry.id}\t${entry.word}`).join('\n') + '\n', 'utf8');
console.log(`Exported ${WORDS.length} words to ${out}`);
