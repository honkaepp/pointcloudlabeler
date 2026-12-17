// Writes the site's example files from the kept command-line runs.
//
//   npx vite-node site/examples/make.ts -- --work <folder>

import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compose } from './compose';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2).filter((a) => a !== '--');
const i = args.indexOf('--work');
const work = i >= 0 ? args[i + 1] : '';
if (!work) {
  console.error('usage: make.ts --work <folder>');
  process.exit(2);
}
const version = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).version;
console.log(`${compose(work, version)} example files written`);
