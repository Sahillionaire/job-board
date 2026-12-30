export function ago(iso: string, now = Date.now()) {
  const days = Math.max(0, Math.floor((now - Date.parse(iso)) / 86_400_000));
  return { days, text: days === 0 ? "Today" : days === 1 ? "Yesterday" : `${days} days ago` };
}

/** Wraps a search for ILIKE so that % and _ typed by the user stay literal. */
export const likePattern = (s: string) => `%${s.replace(/[\\%_]/g, "\\$&")}%`;
