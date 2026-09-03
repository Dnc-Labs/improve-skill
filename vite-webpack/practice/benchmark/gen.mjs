// Sinh ra một cây phụ thuộc giống app thật: 20 "feature", mỗi feature 100 module.
import { mkdir, writeFile, rm } from 'node:fs/promises';
const FEATURES = Number(process.argv[2] ?? 20), PER_FEATURE = Number(process.argv[3] ?? 100);

await rm('src', { recursive: true, force: true });
await mkdir('src', { recursive: true });

for (let f = 0; f < FEATURES; f++) {
  const dir = `src/feature-${String(f).padStart(2, '0')}`;
  await mkdir(dir, { recursive: true });
  const names = [];
  for (let m = 0; m < PER_FEATURE; m++) {
    const name = `mod${String(m).padStart(3, '0')}`;
    names.push(name);
    // Mỗi module import module trước nó -> tạo độ sâu, giống dependency thật
    const dep = m > 0 ? `import { ${'mod' + String(m - 1).padStart(3, '0')} } from './mod${String(m - 1).padStart(3, '0')}.js';\n` : '';
    const use = m > 0 ? ` + mod${String(m - 1).padStart(3, '0')}(0)` : '';
    await writeFile(`${dir}/${name}.js`,
      `${dep}export function ${name}(x) {\n  const label = 'f${f}-${name}';\n  return x + ${m}${use};\n}\n`);
  }
  await writeFile(`${dir}/index.js`,
    names.map(n => `export { ${n} } from './${n}.js';`).join('\n') + '\n');
}

await writeFile('src/app.js',
  Array.from({ length: FEATURES }, (_, f) =>
    `import * as f${f} from './feature-${String(f).padStart(2, '0')}/index.js';`).join('\n')
  + `\n\nconst all = [${Array.from({ length: FEATURES }, (_, f) => `f${f}`).join(', ')}];\n`
  + `document.body.innerHTML = '<h1>Benchmark: ' + all.length + ' feature</h1>';\n`
  + `console.log('tong so export:', all.reduce((s, m) => s + Object.keys(m).length, 0));\n`);

await writeFile('index.html',
  `<!doctype html>\n<html><head><meta charset="utf-8"><title>Benchmark</title></head>\n<body><script type="module" src="/src/app.js"></script></body></html>\n`);

console.log(`Đã sinh ${FEATURES * PER_FEATURE + FEATURES + 1} file module`);
