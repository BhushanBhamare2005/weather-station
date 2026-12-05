# Weather Station

A responsive weather dashboard built with Node.js, Express, plain HTML/CSS/JavaScript, Chart.js, and Open-Meteo. Current conditions and a seven-day forecast are resolved server-side; submitted station observations are validated and saved to a JSON file.

## Run locally

Requires Node.js 18 or newer.

```bash
npm install
npm start
```

Open http://localhost:3000. Use `npm run dev` for Node's watch mode and `npm test` for the API suite. Set `PORT` or `REPORTS_FILE` in the environment to configure the server and writable report storage. `.env.example` documents the variables; the app does not load `.env` files automatically.

## API

- `GET /api/weather/current?city=London`
- `GET /api/weather/forecast?city=London`
- `GET /api/weather/history?city=London&from=2026-01-01&to=2026-12-31`
- `GET /api/reports?city=London&from=2026-01-01&to=2026-12-31`
- `GET /api/reports/:id`
- `POST /api/reports`
- `PUT /api/reports/:id`
- `DELETE /api/reports/:id`

`POST` and `PUT` accept JSON with `stationName`, `stationId`, `city`, `temperature`, `humidity`, `windSpeed`, `pressure`, `rainfall`, `condition`, `observationDate`, and optional `notes`. Validation errors return HTTP 400 with a `details` array. The API's `source` is `live` for Open-Meteo results and `demo` when upstream data is unavailable; an unknown geocoded city returns HTTP 404 rather than fabricated live data.

## Deployment notes

`vercel.json` provides a Vercel Node entry point. The included JSON store is suitable for local development and single-instance demonstrations; serverless deployments need a persistent writable database or external volume because function filesystems are ephemeral. For multiple concurrent writers, use SQLite or a managed database rather than JSON storage. Chart.js and Lucide are loaded from CDNs.