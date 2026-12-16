# FlightPulse Live Telemetry — Architecture & Design

## Product architecture

FlightPulse is a small Node-served dashboard. `index.html` provides the semantic shell, `styles.css` owns the responsive visual system, `app.js` owns API retrieval, derived metrics, SVG chart rendering, Leaflet map rendering, filtering, sorting, and auto-refresh, and `server.js` serves the site plus a same-origin proxy for OpenSky's `/api/states/all` endpoint. The proxy exists because OpenSky's browser CORS policy does not allow the preview origin; it does not transform or replace the upstream data. No local fixture data is used.

The current view is deliberately snapshot-oriented: each refresh replaces the live aircraft set, while a small in-memory history tracks the number of visible aircraft across refreshes for the activity pulse chart. API failures are explicit in the UI and never silently turn into fabricated data.

## Approved design direction

### Design movement
Flight Control Desk: a compact, dark aviation workbench with an editorial edge. The interface should feel like a calm analyst’s station—dense where the data matters, quiet where it does not, and visibly built around the live map rather than a generic marketing hero.

### Core principles
- Make live movement legible in under five seconds.
- Pair operational density with short, educational explanations.
- Keep the data layer honest: show source, timestamp, loading state, and errors.
- Use contrast, spacing, and typography—not ornamental decoration—to create hierarchy.

### Color philosophy
Deep navy creates the feeling of a night operations room, while electric cyan is reserved for live telemetry, aircraft markers, and connected states. Amber is used sparingly as an alert and instrument accent so the screen stays readable without looking like a generic dark-mode SaaS dashboard.

### Layout paradigm
A workbench layout: a restrained masthead leads into an active-airspace status rail, then a wide map and narrow telemetry column. Analysis modules and the flight index are treated as instrument panels with shared edges and dividers rather than a stack of floating cards.

### Signature elements
- A route-line wordmark with an electric-cyan radar dot.
- Thin cyan rules and amber instrument accents instead of decorative gradients.
- Compact uppercase labels paired with large, tabular live values.

### Interaction philosophy
Controls feel like map instruments: clear labels, immediate feedback, and no hidden state. Every filter updates the derived metrics and table in place. Sorting is explicit in the table header, and the active region appears beside the data source so users know what they are looking at.

### Animation
Use restrained motion: pulsing live dot, 180–220ms chart/filter transitions, and a slow map-marker draw only when a new snapshot arrives. Avoid constant motion that competes with live data scanning. Respect reduced-motion preferences.

### Typography system
Use Space Grotesk for all interface text with strong weight contrast: 700 for hero statements and KPI values, 600 for section titles and controls, and 400–500 for explanatory copy. Use a compact uppercase instrument-label style for metadata and provenance. Keep numeric figures tabular and spacious.

### Brand essence
FlightPulse is a live public window into the world’s airborne movement, built for curious analysts, students, and aviation watchers who want the signal without the cockpit jargon.

Personality: clear, observant, grounded.

### Brand voice
Headlines are confident and specific; microcopy is calm and useful.

- “The sky, in a live snapshot.”
- “Read the movement before the map gets busy.”

### Wordmark & logo
The wordmark is paired with a small cyan radar pulse that cuts through a thin route line, suggesting both flight paths and a signal arriving now.

### Signature brand color
Electric cyan `#19D3C5` — precise, luminous, and ownable against the deep navy console background.
