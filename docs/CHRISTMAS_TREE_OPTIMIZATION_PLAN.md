# Christmas Tree GLB Optimization Plan

**Source Asset (Preserved Unmodified):** `public/models/christmas-tree/christmas-tree.glb` (`102.47 MB`, `1,468,390` tris)  
**Planned Output Path (Not Yet Created):** `public/models/christmas-tree/christmas-tree-optimized.glb`

> [!NOTE]
> The optimized GLB file has **not** been generated yet. This document defines the technical plan to produce it without altering the original asset.

---

## 1. Targets & Budgets

| Metric | Original | Production Target |
| --- | --- | --- |
| **File Size** | `102.47 MB` | **< 4.0 MB** (ideal `1.5–3.0 MB`) |
| **Triangle Count** | `1,468,390` | **45,000 – 95,000** triangles |
| **Draw Calls** | `44` | **2 – 4** draw calls |
| **Origin & Scale** | Un-normalized FBX bounds | Base centered at `(0, 0, 0)`, `+Y` up, height `~4.2–4.5` units |

---

## 2. Geometry Reduction Strategy

- **Foliage (`43` meshes, `1.45M` tris)**:
  - Apply silhouette-preserving decimation (Blender Decimate / Quadric Edge Collapse) or convert ultra-dense needle clusters into cleaner low-poly needle-frond clusters, targeting **~80–93% triangle reduction** while keeping outer bough tips crisp.
  - Remove hidden interior/overlapping micro-geometry that is never visible from outside the canopy.
- **Trunk (`1` mesh, `18,368` tris)**:
  - Decimate to **~2,000 – 4,000** triangles while preserving root flare and visible lower-trunk silhouette.
- **Transform Normalization**:
  - Apply all FBX root transforms, orient `+Y` up, center X/Z at `0`, place the base of the trunk at `y = 0`, and scale uniformly to `~4.3` scene units.

---

## 3. Mesh Consolidation & Instancing Strategy

- Merge the `43` foliage meshes into **1 consolidated foliage mesh** (or `2–3` LOD/tier groups if needed for future animation/customization) sharing `Material.001`.
- Keep the trunk as **1 separate named mesh** (`TreeTrunk`) sharing `Material` so trunk visibility (`showTrunk`) and trunk-specific styling remain independently controllable in Redux.
- Result: **2 draw calls** total for the entire tree.

---

## 4. Material Preservation & Texture Strategy

- **Preserve Material Slots**: Keep `Material.001` (foliage) and `Material` (trunk) with their original base colors so Redux color tinting (`setTreeColor`) and future Phase 02+ material enhancements work cleanly.
- **Material Cleanup**:
  - Set `metallicFactor: 0.0` on foliage (removing unnecessary `0.18` metalness unless stylistically desired) and evaluate `doubleSided: false` where closed geometry permits to cut fragment overdraw.
- **Texture Strategy**:
  - Since the original asset uses `0` textures, keep it texture-free for maximum load speed and crisp vector-like color tinting, or optionally bake a lightweight `1024×1024` WebP/KTX2 normal/AO atlas in Phase 02 if higher close-up bark/needle detail is desired.

---

## 5. GLB Compression

- Export from Blender (or process via `@gltf-transform/cli`) with:
  - **Meshopt** (`EXT_meshopt_compression`) or **Draco** (`KHR_draco_mesh_compression`) geometry compression.
  - Vertex attribute quantization (`14-bit` position, `10-bit` normal).
  - Deduplication and pruning of unused nodes/accessors.

---

## 6. Desktop & Mobile Performance Considerations

- **Desktop**: `< 95k` triangles + `2` draw calls + `2048×2048` soft shadows leaves ample GPU headroom for Phase 03–04 snow, village, ornaments, and emissive lights at 60 FPS.
- **Mobile**: Keeping file size `< 3–4 MB` prevents mobile browser memory spikes and slow 4G/5G loads; keeping draw calls at `2` and disabling unnecessary `doubleSided` rendering ensures smooth 30–60 FPS on mobile GPUs.
