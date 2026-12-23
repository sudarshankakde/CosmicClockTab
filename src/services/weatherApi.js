import { WEATHER_CACHE_TTL_MS } from "../config/defaults.js";

const WEATHER_CODES = {
  0: "Clear sky", 1: "Mainly clear", 2: "Partly cloudy", 3: "Overcast",
  45: "Fog", 48: "Rime fog", 51: "Light drizzle", 53: "Drizzle",
  55: "Dense drizzle", 56: "Freezing drizzle", 57: "Freezing drizzle",
  61: "Light rain", 63: "Rain", 65: "Heavy rain", 66: "Freezing rain",
  67: "Freezing rain", 71: "Light snow", 73: "Snow", 75: "Heavy snow",
  77: "Snow grains", 80: "Light showers", 81: "Showers", 82: "Violent showers",
  85: "Snow showers", 86: "Snow showers", 95: "Thunderstorm",
  96: "Thunderstorm with hail", 99: "Thunderstorm with hail",
};

export function getWeatherSummary(code) {
  return WEATHER_CODES[code] || "Weather unavailable";
}

export function isWeatherCacheFresh(cache) {
  if (!cache || typeof cache.fetchedAt !== "number") return false;
  return Date.now() - cache.fetchedAt < WEATHER_CACHE_TTL_MS;
}

export async function geocodeCity(city) {
  const search = async (query) => {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=1&language=en&format=json`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Geocoding failed (${res.status})`);
    const data = await res.json();
    return data?.results?.[0] || null;
  };

  let match = await search(city);
  if (!match && city.includes(",")) {
    match = await search(city.split(",")[0].trim());
  }
  return match;
}

export async function fetchForecastByCoords(latitude, longitude, locationLabel, cityQuery) {
  const url = [
    `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(latitude)}`,
    `longitude=${encodeURIComponent(longitude)}`,
    `current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code`,
    `daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max`,
    `temperature_unit=celsius`,
    `wind_speed_unit=kmh`,
    `timezone=auto`,
  ].join("&");

  const res = await fetch(url);
  if (!res.ok) throw new Error(`Weather API failed (${res.status})`);
  const data = await res.json();
  const current = data.current || {};

  return {
    city: cityQuery || locationLabel,
    locationLabel,
    latitude,
    longitude,
    tempC: current.temperature_2m,
    feelsLikeC: current.apparent_temperature,
    humidity: current.relative_humidity_2m,
    windKmh: current.wind_speed_10m,
    weatherCode: current.weather_code,
    summary: getWeatherSummary(current.weather_code),
    daily: data.daily || null,
    fetchedAt: Date.now(),
  };
}

export async function detectUserCoordinates() {
  const ipFallback = async () => {
    const res = await fetch("https://ipapi.co/json/");
    if (!res.ok) throw new Error(`IP lookup failed (${res.status})`);
    const data = await res.json();
    if (!data.latitude || !data.longitude) throw new Error("IP location missing coordinates");
    const region = data.region_code || data.region || "";
    const label = data.city ? `${data.city}${region ? `, ${region}` : ""}` : "Detected Location";
    return { latitude: data.latitude, longitude: data.longitude, label };
  };

  if (!("geolocation" in navigator)) {
    return ipFallback();
  }

  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        let label = "Detected Location";
        try {
          const geoRes = await fetch(
            `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`
          );
          if (geoRes.ok) {
            const geoData = await geoRes.json();
            label = geoData.city || geoData.locality || label;
            if (geoData.principalSubdivision) label += `, ${geoData.principalSubdivision}`;
          }
        } catch (err) {
          console.warn("Reverse geocode failed:", err);
        }
        resolve({ latitude, longitude, label });
      },
      async () => {
        try {
          resolve(await ipFallback());
        } catch (err) {
          reject(err);
        }
      },
      { timeout: 4500 }
    );
  });
}
