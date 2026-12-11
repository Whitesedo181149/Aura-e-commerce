// src/db/seed-cli.ts
import 'dotenv/config';
import { closePool } from './index.ts';
import { runSafeSeed } from './seed.ts';

async function main() {
  console.log('[AURA Seed] Starting safe one-time database seed...');
  const result = await runSafeSeed();
  if (!result.ok) {
    console.error('[AURA Seed] Failed:', result.error);
    await closePool();
    process.exit(1);
  }
  if (result.seeded.length === 0) {
    console.log('[AURA Seed] Database already contains records. Nothing inserted.');
  } else {
    console.log(`[AURA Seed] Successfully seeded tables: ${result.seeded.join(', ')}`);
  }
  await closePool();
}

main().catch(async (err) => {
  console.error('[AURA Seed] Unexpected failure:', err);
  await closePool();
  process.exit(1);
});
