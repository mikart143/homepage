// Checks that each site serves exactly the build in `build`:
// `node tests/verify-deployment.mjs https://example.com`. It retries for five minutes,
// because a new version takes a while to arrive everywhere.
import assert from 'node:assert/strict';
import { setTimeout as sleep } from 'node:timers/promises';
import { checkServed } from './served.mjs';

const origins = process.argv.slice(2);
assert.ok(origins.length > 0, 'usage: verify-deployment.mjs <origin>...');
const deadline = Date.now() + Number(process.env.VERIFY_SECONDS ?? 300) * 1000;
for (const origin of origins) {
  for (;;) {
    try {
      console.log(`${origin} serves this build (${await checkServed(origin)} files).`);
      break;
    } catch (error) {
      if (Date.now() > deadline) {
        throw error;
      }
      console.log(`${origin}: not yet: ${error.message.split('\n')[0]}`);
      await sleep(10_000);
    }
  }
}
