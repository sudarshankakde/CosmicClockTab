import { storage } from "../services/storage.js";
import {
  detectUserCoordinates,
  fetchForecastByCoords,
  geocodeCity,
  getWeatherSummary,
  isWeatherCacheFresh,
} from "../services/weatherApi.js";
import { createEl, setTrustedSvg } from "../utils/dom.js";
import { formatTemp, formatWindSpeed } from "../utils/format.js";
import { getWeatherSvg } from "../utils/icons.js";

export function createWeatherWidget() {
  const card = document.getElementById("weatherWidgetCard");
  const locationEl = document.getElementById("weatherLocation");
  const summaryEl = document.getElementById("weatherSummary");
  const tempEl = document.getElementById("weatherTemp");
  const graphicEl = document.getElementById("weatherGraphic");
  const controlsEl = document.getElementById("weatherControls");
  const cityInput = document.getElementById("weatherCityInput");
  const refreshCityBtn = document.getElementById("weatherRefreshButton");
  const detectBtn = document.getElementById("weatherDetectBtn");
  const locIconBtn = document.getElementById("weatherLocationIcon");
  const manualRefreshBtn = document.getElementById("weatherManualRefreshBtn");
  const unitToggleBtn = document.getElementById("weatherUnitToggleBtn");
  const rowClickable = document.getElementById("weatherRowClickable");

  const modal = document.getElementById("weatherForecastModal");
  const closeModalBtn = document.getElementById("closeForecastBtn");
  const modalLocationEl = document.getElementById("forecastLocationName");
  const modalMetaEl = document.getElementById("forecastCurrentMeta");
  const modalDaysEl = document.getElementById("forecastDaysContainer");

  const state = {
    city: "",
    unit: "celsius",
    cache: null,
  };

  function renderCurrent() {
    if (unitToggleBtn) {
      unitToggleBtn.textContent = state.unit === "fahrenheit" ? "°F" : "°C";
      unitToggleBtn.title = `Switch to ${state.unit === "fahrenheit" ? "Celsius" : "Fahrenheit"}`;
    }

    if (!state.cache) {
      card?.classList.remove("is-loading");
      if (!state.city) {
        card?.classList.add("weather-empty");
        if (locationEl) locationEl.textContent = "No Location Set";
        if (summaryEl) summaryEl.textContent = "Click to set city for weather";
        if (tempEl) tempEl.textContent = "";
        if (graphicEl) graphicEl.replaceChildren();
      }
      return;
    }

    card?.classList.remove("is-loading", "weather-empty");
    if (locationEl) locationEl.textContent = state.cache.locationLabel || state.city;
    if (summaryEl) summaryEl.textContent = state.cache.summary || "";
    if (tempEl) tempEl.textContent = formatTemp(state.cache.tempC, state.unit);
    if (graphicEl && state.cache.weatherCode !== undefined) {
      setTrustedSvg(graphicEl, getWeatherSvg(state.cache.weatherCode, 38));
    }
  }

  function renderForecastModal() {
    if (!modal || !modalDaysEl) return;
    if (modalLocationEl) modalLocationEl.textContent = state.cache?.locationLabel || locationEl?.textContent || "Weather";

    if (modalMetaEl) {
      if (state.cache) {
        const feels = formatTemp(state.cache.feelsLikeC, state.unit);
        const humidity = Number.isFinite(state.cache.humidity) ? `${Math.round(state.cache.humidity)}%` : "--";
        const wind = formatWindSpeed(state.cache.windKmh, state.unit);
        modalMetaEl.replaceChildren(
          createEl("span", { className: "forecast-stat", text: `Feels like ${feels}` }),
          createEl("span", { className: "forecast-stat", text: `Humidity ${humidity}` }),
          createEl("span", { className: "forecast-stat", text: `Wind ${wind}` })
        );
      } else {
        modalMetaEl.replaceChildren();
      }
    }

    const daily = state.cache?.daily;
    if (!daily?.time?.length) {
      modalDaysEl.replaceChildren(
        createEl("div", {
          className: "forecast-empty",
          text: "No forecast data loaded. Set a location or click refresh.",
        })
      );
      return;
    }

    const frag = document.createDocumentFragment();
    daily.time.forEach((timeStr, idx) => {
      const date = new Date(`${timeStr}T00:00:00`);
      const dayName = idx === 0 ? "Today" : date.toLocaleDateString(undefined, { weekday: "long" });
      const code = daily.weather_code?.[idx];
      const maxStr = formatTemp(daily.temperature_2m_max?.[idx], state.unit);
      const minStr = formatTemp(daily.temperature_2m_min?.[idx], state.unit);
      const rainChance = daily.precipitation_probability_max?.[idx];

      const graphic = createEl("div", { className: "forecast-day-graphic" });
      setTrustedSvg(graphic, getWeatherSvg(code, 26));

      const descText = Number.isFinite(rainChance) && rainChance > 0
        ? `${getWeatherSummary(code)} · ${rainChance}% rain`
        : getWeatherSummary(code);

      const row = createEl(
        "div",
        { className: "forecast-day-row" },
        createEl("span", { className: "forecast-day-name", text: dayName }),
        graphic,
        createEl("span", { className: "forecast-day-desc", text: descText }),
        createEl(
          "div",
          { className: "forecast-day-temps" },
          createEl("span", { className: "temp-max", text: maxStr }),
          createEl("span", { className: "temp-min", text: minStr })
        )
      );
      row.style.animation = `paneReveal 0.3s cubic-bezier(0.16, 1, 0.3, 1) ${idx * 0.04}s both`;
      frag.appendChild(row);
    });

    modalDaysEl.replaceChildren(frag);
  }

  function openForecastModal() {
    renderForecastModal();
    modal?.classList.add("is-open");
  }

  function closeForecastModal() {
    modal?.classList.remove("is-open");
  }

  async function saveCache(data, cityQuery) {
    state.cache = data;
    state.city = cityQuery;
    renderCurrent();
    if (modal?.classList.contains("is-open")) renderForecastModal();
    await storage.set({
      weatherCity: cityQuery,
      lastWeatherData: JSON.stringify(data),
    });
  }

  async function fetchCity(cityName, { force = false } = {}) {
    const query = String(cityName || state.city || "").trim();
    if (!query) {
      state.city = "";
      state.cache = null;
      renderCurrent();
      return;
    }

    const sameCity = state.cache && state.city.toLowerCase() === query.toLowerCase();
    if (!force && sameCity && isWeatherCacheFresh(state.cache)) {
      renderCurrent();
      return;
    }

    if (!sameCity) {
      card?.classList.add("is-loading");
      card?.classList.remove("weather-empty");
    }

    manualRefreshBtn?.classList.add("is-spinning");
    try {
      const match = await geocodeCity(query);
      if (!match) {
        card?.classList.remove("is-loading");
        if (locationEl) locationEl.textContent = "City not found";
        if (summaryEl) summaryEl.textContent = "Try another location";
        return;
      }
      const label = `${match.name}${match.admin1 ? `, ${match.admin1}` : ""}`;
      const forecast = await fetchForecastByCoords(match.latitude, match.longitude, label, query);
      await saveCache(forecast, query);
    } catch (err) {
      console.error("Weather fetch failed:", err);
      card?.classList.remove("is-loading");
      if (!state.cache) {
        if (locationEl) locationEl.textContent = "Weather unavailable";
        if (summaryEl) summaryEl.textContent = "Check your connection or try again";
        if (tempEl) tempEl.textContent = "--°";
      }
    } finally {
      manualRefreshBtn?.classList.remove("is-spinning");
    }
  }

  async function autoDetect() {
    card?.classList.remove("weather-empty");
    if (locationEl) locationEl.textContent = "Detecting location...";
    if (summaryEl) summaryEl.textContent = "Checking coordinates...";
    manualRefreshBtn?.classList.add("is-spinning");
    try {
      const { latitude, longitude, label } = await detectUserCoordinates();
      const forecast = await fetchForecastByCoords(latitude, longitude, label, label);
      await saveCache(forecast, label);
      if (cityInput) cityInput.value = label;
    } catch (err) {
      console.error("Location detection failed:", err);
      card?.classList.remove("is-loading");
      if (locationEl) locationEl.textContent = "Add a city";
      if (summaryEl) summaryEl.textContent = "Detection failed. Enter a city.";
    } finally {
      manualRefreshBtn?.classList.remove("is-spinning");
    }
  }

  async function setUnit(unit) {
    state.unit = unit === "fahrenheit" ? "fahrenheit" : "celsius";
    renderCurrent();
    if (modal?.classList.contains("is-open")) renderForecastModal();
    await storage.set({ weatherUnit: state.unit });
  }

  function applyState({ city, unit, cache }) {
    state.city = city || "";
    state.unit = unit === "fahrenheit" ? "fahrenheit" : "celsius";
    state.cache = normalizeLegacyCache(cache);
    if (cityInput && state.city) cityInput.value = state.city;
    renderCurrent();
    if (state.city) fetchCity(state.city);
  }

  function normalizeLegacyCache(cache) {
    if (!cache || typeof cache !== "object") return null;
    if (typeof cache.tempC === "number") return cache;
    const parsedTemp = typeof cache.temp === "string" ? parseFloat(cache.temp) : NaN;
    if (!Number.isFinite(parsedTemp)) return null;
    return {
      city: cache.city || "",
      locationLabel: cache.locationLabel || "",
      summary: cache.summary || "",
      tempC: parsedTemp,
      weatherCode: cache.weatherCode,
      daily: cache.daily || null,
      fetchedAt: 0, // force refresh once to populate humidity/wind/feels-like
    };
  }

  function bindEvents() {
    locIconBtn?.addEventListener("click", (e) => {
      e.stopPropagation();
      controlsEl?.classList.toggle("widget-hidden");
      if (!controlsEl?.classList.contains("widget-hidden")) cityInput?.focus();
    });

    manualRefreshBtn?.addEventListener("click", (e) => {
      e.stopPropagation();
      if (state.city) fetchCity(state.city, { force: true });
      else autoDetect();
    });

    unitToggleBtn?.addEventListener("click", (e) => {
      e.stopPropagation();
      setUnit(state.unit === "celsius" ? "fahrenheit" : "celsius");
    });

    rowClickable?.addEventListener("click", () => {
      if (!state.city && !state.cache) {
        controlsEl?.classList.toggle("widget-hidden");
        if (!controlsEl?.classList.contains("widget-hidden")) cityInput?.focus();
      } else {
        openForecastModal();
      }
    });

    closeModalBtn?.addEventListener("click", closeForecastModal);
    modal?.addEventListener("click", (e) => {
      if (e.target === modal) closeForecastModal();
    });

    refreshCityBtn?.addEventListener("click", () => {
      fetchCity(cityInput?.value.trim(), { force: true });
      controlsEl?.classList.add("widget-hidden");
    });

    cityInput?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        fetchCity(cityInput.value.trim(), { force: true });
        controlsEl?.classList.add("widget-hidden");
      }
    });

    detectBtn?.addEventListener("click", () => {
      autoDetect();
      controlsEl?.classList.add("widget-hidden");
    });
  }

  bindEvents();

  return {
    applyState,
    setUnit,
    getUnit: () => state.unit,
    closeForecastModal,
    isForecastModalOpen: () => Boolean(modal?.classList.contains("is-open")),
  };
}
