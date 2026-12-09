import * as THREE from 'three';

/**
 * Per-shape geometric dimensions (in unscaled local ornament units)
 * used to compute branch surface offsets and natural collision radii.
 */
const SHAPE_METRICS = {
  bauble: {
    radius: 0.48,
    surfaceDepth: 0.62,
    upright: false,
  },
  bell: {
    radius: 0.44,
    surfaceDepth: 0.58,
    upright: true,
  },
  star: {
    radius: 0.46,
    surfaceDepth: 0.52,
    upright: false,
  },
  snowman: {
    radius: 0.36,
    surfaceDepth: 0.58,
    upright: true,
  },
  candycane: {
    radius: 0.34,
    surfaceDepth: 0.5,
    upright: true,
  },
  bow: {
    radius: 0.44,
    surfaceDepth: 0.52,
    upright: false,
  },
  gift: {
    radius: 0.56,
    surfaceDepth: 0.48,
    upright: true,
  },
};

const DEFAULT_METRICS = {
  radius: 0.45,
  surfaceDepth: 0.3,
  upright: false,
};

/**
 * Returns effective world/local-tree radius and surface offset for an ornament.
 */
export function getOrnamentMetrics(shape, scale = 0.16) {
  const base = SHAPE_METRICS[shape] || DEFAULT_METRICS;
  const effectiveRadius = base.radius * scale;
  const surfaceOffset = Math.max(0.065, base.surfaceDepth * scale);
  return {
    effectiveRadius,
    surfaceOffset,
    upright: base.upright,
  };
}

/**
 * Checks whether a raycast hit object belongs to the tree trunk rather than foliage.
 */
export function isTrunkObject(object, trunkMeshSet) {
  let curr = object;
  while (curr) {
    if (trunkMeshSet?.has(curr)) return true;
    if (curr.name === 'foglia 2.3462_Material_0') return true;
    if (curr.material) {
      const mats = Array.isArray(curr.material) ? curr.material : [curr.material];
      if (
        mats.some(
          (m) =>
            m?.name === 'Material' ||
            m?.name === 'Material.002' ||
            /trunk|stem|bark|wood|branch/i.test(m?.name || '')
        )
      ) {
        return true;
      }
    }
    curr = curr.parent;
  }
  return false;
}

/**
 * Checks whether placing an ornament at candidatePos collides with existing items.
 * Uses a restrained proximity factor (0.9) so branches can look lush without overlap.
 */
export function checkOrnamentCollision(
  candidatePos,
  candidateShape,
  candidateScale,
  existingItems = [],
  widthScale = 1
) {
  const { effectiveRadius: candR } = getOrnamentMetrics(
    candidateShape,
    candidateScale
  );
  const cx = candidatePos[0] * widthScale;
  const cy = candidatePos[1];
  const cz = candidatePos[2] * widthScale;

  for (const item of existingItems) {
    const pos = item.position;
    if (!Array.isArray(pos) || pos.length < 3) continue;

    const itemShape = item.shape || item.decorationType || 'bauble';
    const itemScale = item.scale ?? 0.16;
    const { effectiveRadius: otherR } = getOrnamentMetrics(itemShape, itemScale);

    const dx = cx - pos[0] * widthScale;
    const dy = cy - pos[1];
    const dz = cz - pos[2] * widthScale;
    const dist = Math.hypot(dx, dy, dz);
    const minSpacing = (candR + otherR) * 0.9;

    if (dist < minSpacing) {
      return {
        collides: true,
        distance: dist,
        minSpacing,
      };
    }
  }

  return { collides: false, distance: Infinity, minSpacing: 0 };
}

/**
 * Computes validated ornament placement from a Three.js pointer intersection event.
 * Returns { ok: true, ornament } or { ok: false, reason }.
 */
export function computeSmartPlacement({
  event,
  catalogItem,
  outerGroup,
  crownY,
  widthScale = 1,
  existingItems = [],
  trunkMeshSet,
}) {
  if (!event || !catalogItem || !outerGroup) {
    return { ok: false, reason: 'Unable to determine placement position.' };
  }

  const localPt = outerGroup.worldToLocal(event.point.clone());

  // 1. Ground placement (gifts under the tree)
  if (catalogItem.placementMode === 'ground') {
    // Keep gifts out of the occluded back-center wedge behind the lower branches
    const safeZ =
      localPt.z < 0.15 && Math.abs(localPt.x) < 1.1
        ? Math.max(0.55, Math.abs(localPt.z))
        : localPt.z;
    const angle = Math.atan2(safeZ, localPt.x);
    const r = THREE.MathUtils.clamp(
      Math.hypot(localPt.x, safeZ),
      0.9,
      1.7
    );
    const position = [
      Number((Math.cos(angle) * r).toFixed(3)),
      0,
      Number((Math.sin(angle) * r).toFixed(3)),
    ];

    const collision = checkOrnamentCollision(
      position,
      catalogItem.shape,
      catalogItem.baseScale,
      existingItems,
      widthScale
    );
    if (collision.collides) {
      return {
        ok: false,
        reason: 'Too close to another decoration. Try placing it slightly further away.',
      };
    }

    return {
      ok: true,
      ornament: {
        id: `orn_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        catalogId: catalogItem.id,
        type: catalogItem.id,
        shape: catalogItem.shape,
        category: catalogItem.category,
        name: catalogItem.name,
        position,
        rotation: [0, Number((-angle + Math.PI / 2).toFixed(3)), 0],
        scale: catalogItem.baseScale,
        color: catalogItem.defaultColor,
        metalness: catalogItem.metalness,
        roughness: catalogItem.roughness,
      },
    };
  }

  // 2. Surface placement: reject trunk hits
  if (isTrunkObject(event.object, trunkMeshSet)) {
    return {
      ok: false,
      reason: 'Surface ornaments can only be placed on tree branches, not the trunk.',
    };
  }

  // Validate vertical foliage range
  const minY = 0.25;
  const maxY = Math.max(minY + 0.5, crownY - 0.1);
  if (localPt.y < minY || localPt.y > maxY) {
    return {
      ok: false,
      reason: 'Place ornaments directly on the leafy branches of the tree.',
    };
  }

  // Compute outward branch normal in outerGroup's local space
  const radialOut = new THREE.Vector3(localPt.x, 0, localPt.z);
  if (radialOut.lengthSq() < 0.0001) radialOut.set(0, 0, 1);
  radialOut.normalize();

  const outward = radialOut.clone();
  if (event.face?.normal && event.object) {
    const worldNormal = event.face.normal
      .clone()
      .transformDirection(event.object.matrixWorld);
    const invMat = outerGroup.matrixWorld.clone().invert();
    const localNormal = worldNormal.transformDirection(invMat).normalize();

    // Ensure normal faces outward from the tree axis (avoid inward/underside branch traps)
    if (localNormal.dot(radialOut) > 0.15) {
      outward.copy(localNormal).lerp(radialOut, 0.25).normalize();
    }
  }

  const { surfaceOffset, upright } = getOrnamentMetrics(
    catalogItem.shape,
    catalogItem.baseScale
  );

  // Adjust horizontal offset for widthScale so visual clearance stays uniform
  const invW = 1 / Math.max(widthScale, 0.5);
  const placedPos = new THREE.Vector3(
    localPt.x + outward.x * surfaceOffset * invW,
    THREE.MathUtils.clamp(localPt.y + outward.y * surfaceOffset, minY, maxY),
    localPt.z + outward.z * surfaceOffset * invW
  );

  const position = [
    Number(placedPos.x.toFixed(3)),
    Number(placedPos.y.toFixed(3)),
    Number(placedPos.z.toFixed(3)),
  ];

  const collision = checkOrnamentCollision(
    position,
    catalogItem.shape,
    catalogItem.baseScale,
    existingItems,
    widthScale
  );
  if (collision.collides) {
    return {
      ok: false,
      reason: 'Too close to an existing decoration. Choose another branch spot.',
    };
  }

  const yaw = Math.atan2(outward.x, outward.z);
  const pitch = upright
    ? 0
    : Number(THREE.MathUtils.clamp(-outward.y * 0.35, -0.32, 0.15).toFixed(3));

  return {
    ok: true,
    ornament: {
      id: `orn_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      catalogId: catalogItem.id,
      type: catalogItem.id,
      shape: catalogItem.shape,
      category: catalogItem.category,
      name: catalogItem.name,
      position,
      rotation: [pitch, Number(yaw.toFixed(3)), 0],
      scale: catalogItem.baseScale,
      color: catalogItem.defaultColor,
      metalness: catalogItem.metalness,
      roughness: catalogItem.roughness,
    },
  };
}
