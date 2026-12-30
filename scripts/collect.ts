// Checks every company now: npm run collect
import { checkAll } from "../src/lib/check-all";
import { getDb } from "../src/lib/db";

checkAll(getDb()).then((results) => {
  for (const r of results) {
    console.log(`${r.company}: ${r.open} open, ${r.added} new, ${r.changed} changed, ${r.closed} closed${r.error ? ` (${r.error})` : ""}`);
  }
  const failed = results.filter((r) => r.error).length;
  console.log(`${results.length - failed} of ${results.length} companies checked, ${failed} with a problem`);
  if (failed > results.length / 4) process.exitCode = 1;
});
