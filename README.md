# FlightPulse Live Telemetry

FlightPulse is a live aircraft telemetry dashboard powered by the OpenSky Network API. It includes a real geographic map, live aircraft markers, statistics, charts, filters, and a sortable flight table.

## Important: do not open `index.html` directly

The dashboard uses `server.js` as a small same-origin proxy for the OpenSky API. If you double-click `index.html`, the browser opens it as a `file://` page and live data cannot load.

## Windows laptop

1. Install Node.js LTS from [https://nodejs.org/](https://nodejs.org/)

1. Extract this ZIP file.

1. Double-click `start.bat`.

1. Open [http://localhost:3000](http://localhost:3000) in your browser if it does not open automatically.

## macOS or Linux

1. Install Node.js LTS from [https://nodejs.org/](https://nodejs.org/).

1. Open Terminal in this folder.

1. Run:

```bash
./start.sh
```

Or run:

```bash
node server.js
```

Then open [http://localhost:3000](http://localhost:3000).

## Project structure

```
.
├── index.html
├── styles.css
├── app.js
├── server.js
├── map-markers.css
├── start.bat
├── start.sh
├── package.json
├── Dockerfile
├── .gitignore
└── assets/
    └── images/
        └── icon.png
```

The `.gitignore` file excludes dependencies, environment files, logs, operating-system files, editor settings, and generated build output from Git.

## If the dashboard still shows no data

Make sure the black terminal window running `server.js` stays open. The terminal should show that FlightPulse is listening on port 3000. Also check that another application is not already using port 3000.

The dashboard must be opened at `http://localhost:3000`, not by double-clicking `index.html`.

## Data source

Live aircraft state vectors come from the OpenSky Network API. The dashboard does not use hardcoded sample aircraft data.
