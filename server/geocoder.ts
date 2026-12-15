export interface PlaceResult {
  name: string;
  category: string;
  address: string;
  lat: number;
  lng: number;
  source: 'directory' | 'google' | 'osm';
}

const CURATED_PLACES: PlaceResult[] = [
  {
    name: 'Ember Coffee Bar',
    category: 'Coffee & Roastery',
    address: '412 Queen St W, Toronto, ON',
    lat: 43.6487,
    lng: -79.3974,
    source: 'directory',
  },
  {
    name: 'Lakeshore Barbers',
    category: 'Barbershop',
    address: '2910 Lake Shore Blvd W, Etobicoke, ON',
    lat: 43.6009,
    lng: -79.5063,
    source: 'directory',
  },
  {
    name: 'Half&Half Supply',
    category: 'Bakery & Espresso',
    address: '892 Dundas St W, Toronto, ON',
    lat: 43.6508,
    lng: -79.4119,
    source: 'directory',
  },
  {
    name: 'SHAX Vintage',
    category: 'Curated Apparel',
    address: '188 Ossington Ave, Toronto, ON',
    lat: 43.6476,
    lng: -79.4201,
    source: 'directory',
  },
  {
    name: 'Matcha Haus Studio',
    category: 'Matcha & Tea Bar',
    address: '745 King St W, Toronto, ON',
    lat: 43.6442,
    lng: -79.4046,
    source: 'directory',
  },
];

export async function searchPlaces(query: string): Promise<PlaceResult[]> {
  const q = query.trim();
  if (!q) return CURATED_PLACES;

  const lower = q.toLowerCase();
  const localMatches = CURATED_PLACES.filter(
    (p) =>
      p.name.toLowerCase().includes(lower) ||
      p.category.toLowerCase().includes(lower) ||
      p.address.toLowerCase().includes(lower)
  );

  // 1. Real Google Places API if key is configured
  const googleKey = process.env.GOOGLE_PLACES_API_KEY;
  if (googleKey && q.length >= 3) {
    try {
      const resp = await fetch('https://places.googleapis.com/v1/places:searchText', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': googleKey,
          'X-Goog-FieldMask':
            'places.displayName,places.formattedAddress,places.location,places.primaryTypeDisplayName',
        },
        body: JSON.stringify({ textQuery: q, maxResultCount: 5 }),
      });
      if (resp.ok) {
        const data = (await resp.json()) as {
          places?: Array<{
            displayName?: { text?: string };
            formattedAddress?: string;
            location?: { latitude?: number; longitude?: number };
            primaryTypeDisplayName?: { text?: string };
          }>;
        };
        const mapped: PlaceResult[] = (data.places || []).map((p) => ({
          name: p.displayName?.text || q,
          category: p.primaryTypeDisplayName?.text || 'Local Business',
          address: p.formattedAddress || 'Address verified via Google',
          lat: p.location?.latitude ?? 43.6532,
          lng: p.location?.longitude ?? -79.3832,
          source: 'google',
        }));
        if (mapped.length > 0) return [...localMatches, ...mapped].slice(0, 6);
      }
    } catch {
      // fall through to OpenStreetMap Nominatim
    }
  }

  // 2. Real worldwide OpenStreetMap Nominatim geocoding fallback (no API key needed)
  if (q.length >= 3 && localMatches.length < 3) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3500);
      const osmResp = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=5&addressdetails=1&q=${encodeURIComponent(q)}`,
        {
          headers: { 'User-Agent': 'WalletClub3D/1.0 (loyalty-geofence-lookup)' },
          signal: controller.signal,
        }
      );
      clearTimeout(timeout);
      if (osmResp.ok) {
        const items = (await osmResp.json()) as Array<{
          name?: string;
          display_name: string;
          type?: string;
          lat: string;
          lon: string;
        }>;
        const osmResults: PlaceResult[] = items.map((item) => {
          const shortName = item.name || item.display_name.split(',')[0] || q;
          return {
            name: shortName,
            category: item.type
              ? item.type.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
              : 'Local Business',
            address: item.display_name.split(',').slice(0, 3).join(','),
            lat: Number(item.lat),
            lng: Number(item.lon),
            source: 'osm',
          };
        });
        return [...localMatches, ...osmResults].slice(0, 6);
      }
    } catch {
      // offline/sandbox fallback
    }
  }

  return localMatches;
}
