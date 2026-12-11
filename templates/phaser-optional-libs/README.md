# Optional 3D libraries (physics + navmesh)

| Module | Package (official npm) | Entry used | Raw / gzip chunk |
|---|---|---|---|
| `src/optional/physics3d.js` | `jolt-physics@1.1.2` (MIT) | `jolt-physics/wasm-compat` (WASM embedded) | 3.53 MB / 0.93 MB |
| `src/optional/navmesh.js` | `@recast-navigation/core` + `generators` `0.44.0` (MIT) | default (WASM embedded) | 0.73 MB / 0.22 MB |

Opt in per game (2D games are untouched):

    playables-workflow/add-lib.sh my-game physics        # or: nav | all
    playables-workflow/add-lib.sh my-game all --demo     # also adds demo-physics-nav.html

Use (both are lazy `import()`, so the chunks load only when called):

    const world = await createPhysics();          // addBox/addSphere/addStaticBox, step, onContact, position
    const nav = await createNavigation(positions, indices); // findPath, addEnemy(...).moveTo, update

Tests: `npm install --ignore-scripts && npm test` here (gravity, collision, stacking, pathfinding), and `npm test` inside a game
also runs a browser smoke test of both builds.
Note: Jolt applies a small default linear damping, so falling velocity is ~2.5% under g*t after 1 s.
