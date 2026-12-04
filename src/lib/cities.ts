/** Players pick a city, never an exact address. Coordinates are city centres. */
export interface City {
  code: string;
  name: string;
  lat: number;
  lon: number;
  /** Names that differ from Spanish. */
  en?: string;
  pt?: string;
}

export const CITIES: City[] = [
  { code: "BOG", name: "Bogotá", lat: 4.711, lon: -74.072 , en: "Bogotá", pt: "Bogotá" },
  { code: "MDE", name: "Medellín", lat: 6.244, lon: -75.581 , en: "Medellín", pt: "Medellín" },
  { code: "CLO", name: "Cali", lat: 3.452, lon: -76.532 },
  { code: "BAQ", name: "Barranquilla", lat: 10.964, lon: -74.796 },
  { code: "CTG", name: "Cartagena", lat: 10.391, lon: -75.479 , en: "Cartagena", pt: "Cartagena" },
  { code: "UIO", name: "Quito", lat: -0.18, lon: -78.468 , en: "Quito", pt: "Quito" },
  { code: "LIM", name: "Lima", lat: -12.046, lon: -77.043 },
  { code: "CCS", name: "Caracas", lat: 10.48, lon: -66.904 },
  { code: "PTY", name: "Ciudad de Panamá", lat: 8.983, lon: -79.52 , en: "Panama City", pt: "Cidade do Panamá" },
  { code: "MEX", name: "Ciudad de México", lat: 19.433, lon: -99.133 , en: "Mexico City", pt: "Cidade do México" },
  { code: "GDL", name: "Guadalajara", lat: 20.659, lon: -103.349 },
  { code: "HAV", name: "La Habana", lat: 23.113, lon: -82.366 , en: "Havana", pt: "Havana" },
  { code: "SJU", name: "San Juan", lat: 18.466, lon: -66.106 , en: "San Juan", pt: "San Juan" },
  { code: "SCL", name: "Santiago", lat: -33.449, lon: -70.669 , en: "Santiago", pt: "Santiago" },
  { code: "BUE", name: "Buenos Aires", lat: -34.604, lon: -58.382 },
  { code: "MVD", name: "Montevideo", lat: -34.901, lon: -56.164 },
  { code: "SAO", name: "São Paulo", lat: -23.551, lon: -46.633 , en: "São Paulo", pt: "São Paulo" },
  { code: "RIO", name: "Río de Janeiro", lat: -22.907, lon: -43.173 , en: "Rio de Janeiro", pt: "Rio de Janeiro" },
  { code: "MIA", name: "Miami", lat: 25.762, lon: -80.192 },
  { code: "NYC", name: "Nueva York", lat: 40.713, lon: -74.006 , en: "New York", pt: "Nova York" },
  { code: "LAX", name: "Los Ángeles", lat: 34.052, lon: -118.244 , en: "Los Angeles", pt: "Los Angeles" },
  { code: "SEA", name: "Seattle", lat: 47.606, lon: -122.332 },
  { code: "TOR", name: "Toronto", lat: 43.653, lon: -79.383 , en: "Toronto", pt: "Toronto" },
  { code: "MAD", name: "Madrid", lat: 40.417, lon: -3.704 , en: "Madrid", pt: "Madri" },
  { code: "BCN", name: "Barcelona", lat: 41.385, lon: 2.173 },
  { code: "LIS", name: "Lisboa", lat: 38.722, lon: -9.139 , en: "Lisbon", pt: "Lisboa" },
  { code: "PAR", name: "París", lat: 48.857, lon: 2.352 , en: "Paris", pt: "Paris" },
  { code: "LON", name: "Londres", lat: 51.507, lon: -0.128 , en: "London", pt: "Londres" },
  { code: "BER", name: "Berlín", lat: 52.52, lon: 13.405 , en: "Berlin", pt: "Berlim" },
  { code: "ROM", name: "Roma", lat: 41.903, lon: 12.496 , en: "Rome", pt: "Roma" },
  { code: "TYO", name: "Tokio", lat: 35.676, lon: 139.65 , en: "Tokyo", pt: "Tóquio" },
  { code: "SYD", name: "Sídney", lat: -33.869, lon: 151.209 , en: "Sydney", pt: "Sydney" },
];

export const cityByCode = (code: string) => CITIES.find((c) => c.code === code);

export function cityName(code: string, locale: "en" | "es" | "pt"): string {
  const c = cityByCode(code);
  if (!c) return code;
  return (locale === "es" ? c.name : c[locale]) ?? c.name;
}

/** The haunted, non-player loft. Its pigeons find new players. */
export const HAUNTED_LOFT = { name: "El Palomar de la Colina", city: "2988507", lat: 48.886, lon: 2.343 };
