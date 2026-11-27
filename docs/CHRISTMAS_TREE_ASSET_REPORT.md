# Christmas Tree GLB Asset Inspection Report

**Inspected Asset:** `public/models/christmas-tree/christmas-tree.glb`  
**Inspection Date:** 2026-11-25  
**Status:** Binary & glTF JSON inspection complete; live browser WebGL visual/FPS verification pending manual review.

---

## 1. Source & License Verification

| Field | Value (from glTF `asset.extras`) |
| --- | --- |
| **Title** | Xmas Tree realistic - Christmas tree realistic |
| **Author** | Graphetta (`https://sketchfab.com/Graphetta`) |
| **Source URL** | `https://sketchfab.com/3d-models/xmas-tree-realistic-christmas-tree-realistic-0411ecc1b09c47e5b032e45dbbef14cb` |
| **License** | `CC-BY-4.0` (`http://creativecommons.org/licenses/by/4.0/`) |
| **Generator / Spec** | `Sketchfab-15.53.0` / glTF `2.0` |
| **License Requirement** | Attribution required (CC-BY-4.0) if used in production. |

---

## 2. File & Geometry Summary (Measured)

| Metric | Measured Value | Notes |
| --- | --- | --- |
| **Original File Size** | `102.47 MB` (`107,443,136 bytes`) | Uncompressed binary GLB |
| **GLTF Extensions Used** | `KHR_materials_specular` | No `KHR_draco_mesh_compression` or `EXT_meshopt_compression` |
| **Total Node Count** | `48` | `4` hierarchy wrapper nodes + `44` mesh leaf nodes |
| **Total Mesh Instances** | `44` | All 44 reference unique geometry accessors |
| **Unique Geometry Count** | `44` | Zero geometry sharing/instancing across branches |
| **Total Vertex Count** | `2,805,753` | ~2.81M vertices |
| **Total Triangle Count** | `1,468,390` | ~1.47M triangles |
| **Unique Material Count** | `2` | `Material.001` (foliage), `Material` (trunk) |
| **Unique Texture Count** | `0` | `0` embedded or external images |

---

## 3. Model Dimensions & Orientation (Measured)

- **Raw Accessor Min**: `[-29.0698, -15.8425, -64.5360]`
- **Raw Accessor Max**: `[34.1540, 13.8479, 20.0345]`
- **Local Span (W × H × D)**: `63.224 × 29.690 × 84.571` units
- **Orientation & Origin**: The model is offset from `(0, 0, 0)` and exported at large un-normalized FBX-derived units (`~84.57` span along Z, `~29.69` along Y). Production integration requires centering the base at `(0, 0, 0)` and normalizing scale to `~4.0–4.5` scene units (`+Y` up).

---

## 4. Mesh Hierarchy & Part Identification

```text
Sketchfab_model
└── 35f008e532fc42caa30923d3de191fb1.fbx
    └── RootNode
        └── foglia 2.3462
            ├── foglia 2.3462_Material.001_0 (×43 foliage branch meshes)
            └── foglia 2.3462_Material_0     (×1 trunk/wood mesh)
```

- **Foliage Structure (`43` meshes)**: Named `foglia 2.3462_Material.001_0`. Triangle counts range from `19,630` to `57,112` triangles per mesh (`1,450,022` triangles combined).
- **Trunk Identification (`1` mesh)**: Named `foglia 2.3462_Material_0` (mesh index `43`), containing `10,998` vertices and `18,368` triangles, assigned `Material`.

---

## 5. Material Properties (Measured)

1. **`Material.001` (Foliage — 43 meshes)**
   - **Type**: PBR Metallic-Roughness (`MeshStandardMaterial` / `MeshPhysicalMaterial` with `KHR_materials_specular`)
   - **Base Color Factor**: `[0.0840, 0.2490, 0.0442, 1.0]` (deep evergreen)
   - **Roughness**: `0.5706`
   - **Metalness**: `0.1819`
   - **Specular Extension**: `KHR_materials_specular` (`specularFactor: 0.4977`, `specularColorFactor: [1, 1, 1]`)
   - **Double Sided**: `true`
   - **Textures**: None (`0`)

2. **`Material` (Trunk — 1 mesh)**
   - **Type**: PBR Metallic-Roughness
   - **Base Color Factor**: `[0.0660, 0.0390, 0.0220, 1.0]` (dark brown)
   - **Roughness**: `0.7102`
   - **Metalness**: `0.0`
   - **Double Sided**: `true`
   - **Textures**: None (`0`)

---

## 6. Performance Observations & Known Limitations

- **Measured / Structural**:
  - `102.47 MB` uncompressed GLB payload is prohibitive for web delivery.
  - `1.47M` triangles with `44` separate draw calls and `doubleSided: true` across all foliage creates severe vertex/overdraw load, especially when combined with shadows, ornaments, lights, and snow in later phases.
  - Zero geometry instancing: all 43 foliage tiers/branches are unique buffers.
- **Pending Manual Browser Checks**:
  - Live WebGL FPS, actual browser load/parse timing, visual inspection of wireframe/normal/isolation modes, and lighting preset appearance were not executed in Chrome during this session because Chrome remote debugging (`DevToolsActivePort`) was unavailable.

---

## 7. Final Suitability Assessment

- **As-Is**: **Not suitable for production.** The `102.47 MB` download size and `1.47M` triangle count will cause slow load times and poor frame rates on standard desktop and mobile GPUs.
- **After Optimization**: **Suitable** for production once decimated/retopologized (preserving the natural evergreen silhouette), consolidated/instanced, normalized to `(0, 0, 0)` base origin, and compressed with Draco or Meshopt.
