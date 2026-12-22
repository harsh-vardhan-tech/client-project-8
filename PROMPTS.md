# Prompt Traceability Log (`ENG-19777`)

**Project:** Boutique Hotel Amenities UI  
**Owner:** Harsh Vardhan (`PDIT-INT-1260`)  
**Workflow:** AI-Assisted TDD (Vibe Coding)

---

## Step 1: Test-Driven Development (Tests First)

### Prompt 1 — Define Acceptance & NFR Test Suite
> "Review the TRD for Ticket ENG-19777 (Boutique Hotel Amenities UI). Before writing any HTML, CSS, or JS implementation, write a Jest (`jsdom`) test suite in `tests/amenities.test.js` that verifies:
> 1. Happy path: adding an amenity with consistent fields (`id`, `name`, `category`, `location`, `quantity`, `status`), updating stock, and filtering.
> 2. Empty state: rendering a clear `'No data found'` message when search/filters return zero records.
> 3. Bad connectivity: displaying an accessible loading indicator (`role='status'`) during asynchronous sync operations and handling offline failures without crashing.
> 4. Invalid inputs: blocking malformed/empty submissions, marking offending inputs with `aria-invalid='true'` and error styling, and announcing errors via `role='alert'`.
> 5. Security: sanitizing XSS payloads (e.g. `<script>`, `onerror=`, `javascript:`) before storing them in state.
> 6. Telemetry: logging `[Analytics] User interacted with Boutique Hotel Amenities UI` to the console on primary actions."

---

## Step 2: Core Implementation & Monochromatic UI

### Prompt 2 — Semantic HTML5 & Monochrome Corporate CSS
> "Build `public/index.html` and `public/styles.css` using pure semantic HTML5 and vanilla CSS (no React, Tailwind, or Bootstrap). Follow a strict monochromatic grayscale palette with `16px` and `32px` spacing steps, reserving red strictly for invalid input highlights. Target 100% Lighthouse accessibility with skip links, explicit `<label for>` bindings, keyboard focus rings, ARIA labels, and live regions."

### Prompt 3 — Vanilla JS State, XSS Sanitization & Slow-3G Resilience
> "Implement `public/app.js` to make all tests in `tests/amenities.test.js` pass. Include `sanitizeInput`, `validateAmenityInput`, `computeStatus`, `localStorage` persistence for spotty connections, simulated Slow 3G / Offline toggle for QA verification, and telemetry logging. Avoid `innerHTML` with user-supplied data."

---

## Step 3: Iterative Verification & Lint Cleanup

### Prompt 4 — Linting & Edge-Case Hardening
> "Add ESLint configuration (`.eslintrc.json`) enforcing zero unused variables, `const` preference, and strict equality (`===`). Verify zero lint warnings, verify Vercel static deployment configuration (`outputDirectory: 'public'`), and audit all Happy/Unhappy path edge cases."
