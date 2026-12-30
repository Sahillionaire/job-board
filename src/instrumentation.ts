// Checks for jobs when the app starts, then daily while it stays open.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const [{ getDb }, { checkAll, isStale, lastChecked }] = await Promise.all([import("./lib/db"), import("./lib/check-all")]);
  const tick = () => {
    const db = getDb();
    if (isStale(lastChecked(db))) checkAll(db).catch((e) => console.error("Job check failed:", e));
  };
  tick();
  setInterval(tick, 30 * 60_000).unref();
}
