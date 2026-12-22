# Boutique Hotel Amenities UI (`ENG-19777`)

Digital floor-operations dashboard replacing manual paper logs and spreadsheets for boutique hotel staff.

## Stack & Constraints
- Pure semantic HTML5, Vanilla CSS, and Vanilla JavaScript (`public/`)
- Strict monochromatic corporate palette with `16px` / `32px` spacing grid (error highlights reserved for invalid inputs)
- Zero frameworks or external CSS libraries
- Jest (`jsdom`) unit/integration tests and ESLint configuration

## Local Verification
```bash
npm install
npm test
npm run lint
```

To preview the static app locally, serve the `public/` folder or open `public/index.html`.

## Deployment (Vercel)
`vercel.json` serves `public/` directly as a zero-build static deployment.
