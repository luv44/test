# Asset licences and attribution

Nothing in this project was purchased, and no third-party stock photography, 3D models or textures are used.

## Original work (this project)
| Asset | Origin | Licence |
|---|---|---|
| All 3D food, plates, room, hearth, lights (`src/three/*`) | Procedural geometry written in code for this project | Yours to use (project owner) |
| All textures (wood, linen, crust, ceramic, brass, etc.) | Generated at runtime on canvas by `src/three/*` | Yours to use |
| Gallery/hero/OG images (`public/images/*`, `public/og-image.jpg`) | Rendered from the project's own 3D scene by `scripts/capture.mjs`, converted by `scripts/optimize-images.mjs` | Yours to use |
| GLB exports (`src/assets-src/models/*.glb`) | Exported from the procedural dishes by `scripts/export-glb.mjs`; not loaded at runtime | Yours to use |
| Favicon, icons, brand name "Halden & Rye", copy, menu, chef, testimonials | Written for this demo | Fictional placeholders. Replace before any real use |

## Third-party software (installed from npm; versions as installed)
| Package | Version | Licence | Used for |
|---|---|---|---|
| three | 0.187.0 | MIT | WebGL 3D (also `RoomEnvironment` and `GLTFExporter` from three/examples, MIT) |
| gsap | 3.15.1 | GSAP "Standard no charge" licence (https://gsap.com/standard-license): free for commercial sites; not for building a competing visual animation tool. Check the current terms before reselling the source as a product | Timelines, ScrollTrigger |
| lenis | 1.3.31 | MIT | Smooth scrolling |
| @fontsource-variable/fraunces | 5.3.2 | SIL Open Font License 1.1 (font: Fraunces, Undercase Type) | Display type (self-hosted, latin subsets) |
| @fontsource-variable/inter | 5.3.2 | SIL Open Font License 1.1 (font: Inter, Rasmus Andersson) | Body/UI type (self-hosted, latin subsets) |
| vite | 8.4.4 | MIT | Build tool (dev dependency) |
| sharp | 0.35.6 | Apache-2.0 | Image conversion (dev dependency) |
| lighthouse | 13.9.0 | Apache-2.0 | Audits (dev dependency) |
| axe-core | 4.14.1 | MPL-2.0 | Accessibility tests (dev dependency) |

The OFL requires the licence text to travel with the font files: `node_modules/@fontsource-variable/*/LICENSE` carries it; keep it if you redistribute the fonts outside npm.
Third-party licence texts: run `npm ls --all` and read each package's LICENSE in `node_modules`.

## Content notices
Social links point at the platform home pages (demo links). No real reviews, awards, press, addresses or phone numbers are used. The phone number uses the reserved 555-01xx range and the domain uses the reserved `.example` TLD.
