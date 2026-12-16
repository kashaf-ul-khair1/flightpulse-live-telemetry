# FlightPulse Live Telemetry — Requirements

## Source and freshness
- Use a free, publicly accessible, frequently updated API; OpenSky Network is the selected source.
- Do not use a weather API.
- Retrieve flight telemetry directly from the API in the browser.
- Use a same-origin proxy when needed so OpenSky's CORS policy does not prevent the real API data from rendering.
- Refresh automatically without requiring a full page reload.
- Clearly show loading, last-updated, source, and error states.

## Dashboard experience
- Build a modern, responsive, professional data dashboard rather than a management system.
- Display a live aircraft map with current latitude, longitude, altitude, velocity, heading, callsign, and origin-country data when available.
- Provide derived summary statistics for tracked aircraft, visible flights, altitude, speed, and geographic coverage.
- Include interactive visualizations for altitude distribution, speed distribution, origin-country concentration, and refresh-to-refresh activity.
- Support filtering and exploration by callsign, country of origin, altitude, speed, and geographic region.
- Support sorting and searching the flight table.
- Include short educational context so users understand the telemetry fields and what the snapshot represents.

## Delivery
- Keep the HTML, CSS, and JavaScript source in the project folder.
- Keep all displayed live telemetry derived from the selected API; do not populate the UI with hardcoded sample aircraft data.
- Use graceful empty/error states when API responses are unavailable.
