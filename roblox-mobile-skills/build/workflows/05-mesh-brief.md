# Workflow 05: mesh brief (was agent `roblox-asset-mesh`) - BRIEF ONLY

The original built meshes headlessly in Blender. Blender is not available and nothing may be uploaded, so this workflow produces the **mesh manifest the user (or a later desktop session) builds from**; it generates no geometry.

Steps
1. List every model the game needs from the design (name, purpose, where it appears, on-screen size in studs).
2. Route each by shape class: creature/organic, hard surface (weapon, vehicle, building), plant/foliage, or "primitive Parts are fine" (blocky props that should stay Parts).
3. For each asset write: reference description or search term for a free Creator Store model, triangle budget (the pack's cap is **20,000 triangles per MeshPart**; aim far lower for small props), texture size, collision needs, rig needs.
4. Write `$G/work/mesh/meshes.json` and `manifest.json`. Mark every entry `status: "to be sourced by the user"`.
Not available: Blender generation, creature route, Hugging Face route, upload, Studio import. Do not claim any mesh exists.
