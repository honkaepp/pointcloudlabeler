// npm run site:build — writes the documentation site to site-dist/.
import { buildSite } from './build';

const { pages } = buildSite();
console.log(`site-dist/: ${pages} pages`);
