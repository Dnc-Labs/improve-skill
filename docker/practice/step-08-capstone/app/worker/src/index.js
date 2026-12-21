// Worker: lấy id job từ hàng đợi Redis, "xử lý" mất JOB_SECONDS giây, rồi đánh dấu DONE trong Postgres.
// ⚠️ Cố tình CHƯA xử lý SIGTERM — đó là việc của Phần B.
const { createClient } = require('redis');
const { Pool } = require('pg');

const JOB_SECONDS = Number(process.env.JOB_SECONDS || 8);

const redis = createClient({ url: `redis://${process.env.REDIS_HOST || 'localhost'}:6379` });
redis.on('error', (e) => console.error('[redis]', e.code || e.message));

const db = new Pool({
  host: process.env.DB_HOST || 'localhost',
  database: process.env.DB_NAME || 'capstone',
  user: process.env.DB_USER || 'capstone',
  password: process.env.DB_PASSWORD,
});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  await redis.connect();
  console.log(`[worker] pid=${process.pid} sẵn sàng, mỗi job mất ${JOB_SECONDS}s`);

  while (true) {
    const item = await redis.brPop('jobs:queue', 5); // chờ tối đa 5s
    if (!item) continue;

    const id = item.element;
    console.log(`[worker] job ${id}: BẮT ĐẦU`);
    await db.query("UPDATE jobs SET status = 'RUNNING' WHERE id = $1", [id]);
    await sleep(JOB_SECONDS * 1000);
    await db.query("UPDATE jobs SET status = 'DONE', done_at = now() WHERE id = $1", [id]);
    console.log(`[worker] job ${id}: XONG`);
  }
}

main().catch((e) => {
  console.error('[worker] chết:', e.message);
  process.exit(1);
});
