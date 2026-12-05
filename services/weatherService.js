const geocodingUrl = 'https://geocoding-api.open-meteo.com/v1/search';
const forecastUrl = 'https://api.open-meteo.com/v1/forecast';

const demo = {
  temperature: 18,
  apparentTemperature: 17,
  relativeHumidity: 64,
  windSpeed: 12,
  pressure: 1014,
  precipitation: 0,
  uvIndex: 3,
  weatherCode: 2,
  isDay: 1,
  time: new Date().toISOString(),
  daily: {
    time: Array.from({ length: 7 }, (_, index) => {
      const date = new Date();
      date.setDate(date.getDate() + index);
      return date.toISOString().slice(0, 10);
    }),
    weatherCode: [2, 1, 3, 61, 2, 0, 1],
    temperatureMax: [21, 22, 19, 17, 20, 23, 24],
    temperatureMin: [13, 14, 12, 11, 12, 14, 15],
    precipitationProbabilityMax: [10, 5, 15, 70, 25, 0, 5],
    sunrise: [],
    sunset: []
  },
  hourly: { time: [], temperature: [], humidity: [], precipitation: [], windSpeed: [] }
};

demo.hourly = (() => {
  const hourly = { time: [], temperature: [], humidity: [], precipitation: [], windSpeed: [] };
  for (let index = 720; index >= 0; index -= 1) {
    const time = new Date(Date.now() - index * 60 * 60 * 1000);
    const phase = index / 24;
    hourly.time.push(time.toISOString().slice(0, 16));
    hourly.temperature.push(Number((18 + Math.sin(phase / 2.4) * 5 + Math.sin(index / 4) * 1.4).toFixed(1)));
    hourly.humidity.push(Math.round(62 + Math.cos(phase / 2.8) * 15 + Math.sin(index / 5) * 5));
    hourly.precipitation.push(index % 83 < 4 ? Number((0.3 + Math.abs(Math.sin(index)) * 1.8).toFixed(1)) : 0);
    hourly.windSpeed.push(Number((11 + Math.sin(phase / 3) * 6 + Math.cos(index / 6) * 2).toFixed(1)));
  }
  return hourly;
})();

async function getWeather(city = 'London') {
  const name = String(city).trim() || 'London';
  try {
    const geocodeResponse = await fetch(`${geocodingUrl}?name=${encodeURIComponent(name)}&count=1&language=en&format=json`, { signal: AbortSignal.timeout(7000) });
    if (!geocodeResponse.ok) throw new Error(`Geocoding returned ${geocodeResponse.status}`);
    const geocode = await geocodeResponse.json();
    const location = geocode.results?.[0];
    if (!location) return { notFound: true };

    const params = new URLSearchParams({
      latitude: location.latitude,
      longitude: location.longitude,
      current: 'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m,surface_pressure',
      hourly: 'temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m,uv_index',
      daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset',
      timezone: 'auto',
      past_days: '30',
      forecast_days: '7'
    });
    const forecastResponse = await fetch(`${forecastUrl}?${params}`, { signal: AbortSignal.timeout(7000) });
    if (!forecastResponse.ok) throw new Error(`Forecast returned ${forecastResponse.status}`);
    const forecast = await forecastResponse.json();
    const current = forecast.current || {};
    const hourly = forecast.hourly || {};
    return {
      source: 'live',
      location: { name: location.name, country: location.country, admin1: location.admin1, latitude: location.latitude, longitude: location.longitude, timezone: forecast.timezone },
      current: {
        temperature: current.temperature_2m,
        apparentTemperature: current.apparent_temperature,
        relativeHumidity: current.relative_humidity_2m,
        windSpeed: current.wind_speed_10m,
        pressure: current.surface_pressure,
        precipitation: current.precipitation,
        uvIndex: hourly.uv_index?.[0] ?? 0,
        weatherCode: current.weather_code,
        isDay: current.is_day,
        time: current.time
      },
      daily: forecast.daily || demo.daily,
      hourly: {
        time: hourly.time || [],
        temperature: hourly.temperature_2m || [],
        humidity: hourly.relative_humidity_2m || [],
        precipitation: hourly.precipitation || [],
        windSpeed: hourly.wind_speed_10m || []
      }
    };
  } catch (error) {
    console.warn(`Weather API unavailable for ${name}: ${error.message}`);
    return {
      source: 'demo',
      notice: 'Live weather is temporarily unavailable. Showing clearly labeled demo conditions.',
      location: { name, country: 'Demo data', timezone: Intl.DateTimeFormat().resolvedOptions().timeZone },
      current: { ...demo },
      daily: demo.daily,
      hourly: demo.hourly
    };
  }
}

module.exports = { getWeather };