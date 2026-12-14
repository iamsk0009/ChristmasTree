import { ORNAMENT_ITEMS } from '../data/decorationCatalog.js';
import { checkOrnamentCollision } from './treePlacement.js';

function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Computes a deterministic, non-colliding foliage branch position on the tree
 * for a wish's selected free ornament without requiring manual click-to-place.
 */
export function placeWishOrnamentOnTree({
  wishId,
  treeId,
  ornamentId,
  contributorId,
  existingDecorations = [],
  widthScale = 1,
}) {
  const catalogItem =
    ORNAMENT_ITEMS.find((item) => item.id === ornamentId) || ORNAMENT_ITEMS[0];

  const seed = hashString(`${treeId || 'tree'}:${wishId || 'wish'}`);
  const treeHeight = 4.15;
  const maxRadius = 1.38;
  const scale = Math.min(0.16, catalogItem.baseScale || 0.16);

  const MAX_ATTEMPTS = 48;
  const GOLDEN_ANGLE = 2.3999632;

  let chosenPos = null;
  let chosenAngle = 0;

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    const u = ((seed + attempt * 7919) % 10000) / 10000;
    const y = 0.92 + u * 2.42; // Keep inside leafy foliage band (0.92..3.34)
    const angle = ((seed % 360) * (Math.PI / 180)) + attempt * GOLDEN_ANGLE;

    const t = Math.min(1, Math.max(0, (y - 0.6) / (treeHeight - 0.6)));
    // Place slightly forward of the outer foliage tips so the entire bauble remains visible
    const r = Math.max(0.3, Math.pow(1 - t, 0.82) * 1.48 * 1.02 + 0.06);

    const candidatePos = [
      Number((Math.cos(angle) * r).toFixed(3)),
      Number(y.toFixed(3)),
      Number((Math.sin(angle) * r).toFixed(3)),
    ];

    const collision = checkOrnamentCollision(
      candidatePos,
      catalogItem.shape,
      scale,
      existingDecorations,
      widthScale
    );

    if (!collision.collides) {
      chosenPos = candidatePos;
      chosenAngle = angle;
      break;
    }

    if (attempt === MAX_ATTEMPTS - 1) {
      chosenPos = candidatePos;
      chosenAngle = angle;
    }
  }

  return {
    id: `wish-dec-${wishId}`,
    wishId,
    treeId,
    contributorId,
    ornamentId: catalogItem.id,
    decorationType: catalogItem.shape,
    shape: catalogItem.shape,
    name: catalogItem.name,
    color: catalogItem.defaultColor,
    metalness: catalogItem.metalness,
    roughness: catalogItem.roughness,
    position: chosenPos,
    rotation: [0, Number((-chosenAngle + Math.PI / 2).toFixed(3)), 0],
    scale,
    createdAt: new Date().toISOString(),
  };
}
