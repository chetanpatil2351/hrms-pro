import { readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createJiti } from 'jiti';

const __dirname = dirname(fileURLToPath(import.meta.url));
const jiti = createJiti(import.meta.url);

const testFiles = readdirSync(__dirname)
  .filter(f => f.endsWith('.test.ts'))
  .sort();

for (const file of testFiles) {
  await jiti.import(join(__dirname, file));
}
