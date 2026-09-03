// Đo thời gian từ lúc gõ lệnh tới lúc dev server sẵn sàng nhận request.
import { spawn } from 'node:child_process';
const t0 = Date.now();
const p = spawn('npx', ['vite', '--port', String(process.argv[2] ?? 5180), '--strictPort'], { shell: true });
let done = false;
p.stdout.on('data', d => {
  const s = d.toString();
  process.stdout.write(s);
  if (!done && /ready in/i.test(s)) {
    done = true;
    console.log(`\n>>> TỔNG THỜI GIAN tới lúc server sẵn sàng: ${Date.now() - t0} ms\n`);
    p.kill('SIGTERM'); process.exit(0);
  }
});
p.stderr.on('data', d => process.stderr.write(d.toString()));
setTimeout(() => { console.log('TIMEOUT'); p.kill(); process.exit(1); }, 60000);
