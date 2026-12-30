const AUSTRALIA = /\baustralia\b|\bAUS?\b|\bANZ\b/;
const PLACES =
  /\b(sydney|melbourne|brisbane|perth|adelaide|canberra|hobart|darwin|gold coast|geelong|wollongong|newcastle|sunshine coast|new south wales|queensland|tasmania|south australia|western australia)\b|\b(NSW|VIC|QLD)\b/i;
const ELSEWHERE =
  /\b(united kingdom|uk|gb|england|scotland|canada|nova scotia|ontario|usa?|united states|florida|new zealand|ireland|south africa)\b/i;

/** Judges each location on its own, so "Perth, Scotland; Sydney" still counts. */
export function isAustralia(locations: (string | null | undefined)[]): boolean {
  return locations.some((l) => {
    if (!l) return false;
    if (AUSTRALIA.test(l) || /\baustralia\b/i.test(l)) return true;
    return PLACES.test(l) && !ELSEWHERE.test(l);
  });
}
