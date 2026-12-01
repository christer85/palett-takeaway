// Avstand og sjekk for stempling med posisjon.

export type GeoInput = { lat: number; lng: number; accuracy: number } | { error: "denied" | "unavailable" | "timeout" };
export type GeoFence = { enabled: boolean; lat: number | null; lng: number | null; radius: number };
export type GeoResult = { geo: "ok" | "utenfor" | "ingen"; distance: number | null; accuracy: number | null };

/** Avstand i meter mellom to punkter (haversine). */
export function distanceM(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Resultat av sjekken, eller null når posisjon ikke skal sjekkes. */
export function checkFence(fence: GeoFence, input: GeoInput | null | undefined): GeoResult | null {
  if (!fence.enabled || fence.lat === null || fence.lng === null) return null;
  if (!input || "error" in input) return { geo: "ingen", distance: null, accuracy: null };
  if (!Number.isFinite(input.lat) || !Number.isFinite(input.lng) || Math.abs(input.lat) > 90 || Math.abs(input.lng) > 180) {
    return { geo: "ingen", distance: null, accuracy: null };
  }
  const distance = Math.round(distanceM({ lat: fence.lat, lng: fence.lng }, input));
  const accuracy = Number.isFinite(input.accuracy) ? Math.max(0, Math.round(input.accuracy)) : null;
  return { geo: distance <= fence.radius ? "ok" : "utenfor", distance, accuracy };
}

/** «420 m» / «1,3 km» */
export function formatDistance(m: number | null | undefined): string {
  if (m === null || m === undefined) return "";
  return m < 1000 ? `${m} m` : `${(m / 1000).toLocaleString("nb-NO", { maximumFractionDigits: 1 })} km`;
}

/** Hent posisjon fra nettleseren (klient). */
export function getPosition(timeoutMs = 10000): Promise<GeoInput> {
  return new Promise((resolve) => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) return resolve({ error: "unavailable" });
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy }),
      (e) => resolve({ error: e.code === 1 ? "denied" : e.code === 3 ? "timeout" : "unavailable" }),
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 30000 },
    );
  });
}
