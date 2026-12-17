// Fails when the college demonstration preview leaked into a normal build (dist/). Run after `npm run build`.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const MARKERS = ['Demonstration data', 'Product preview', 'Sample rider', 'sample-kathmandu-daman'];
const files = readdirSync('dist', { recursive: true })
  .map(String)
  .filter((f) => /\.(js|html|css)$/.test(f));
const leaks = files.filter((f) => MARKERS.some((m) => readFileSync(join('dist', f), 'utf8').includes(m)));
if (leaks.length) {
  console.error(`Demonstration content found in the build: ${leaks.join(', ')}`);
  process.exit(1);
}
console.log(`verify-no-demo: ${files.length} files checked, no demonstration content`);
