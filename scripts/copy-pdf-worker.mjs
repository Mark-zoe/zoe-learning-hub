import { mkdirSync, copyFileSync } from 'node:fs';
import { resolve } from 'node:path';
const output = resolve('public/pdf');
mkdirSync(output, { recursive: true });
for (const name of ['pdf.worker.min.mjs', 'pdf.worker.min.mjs.map']) {
  try { copyFileSync(resolve('node_modules/pdfjs-dist/build', name), resolve(output, name)); } catch (error) { if (name.endsWith('.mjs')) throw error; }
}
