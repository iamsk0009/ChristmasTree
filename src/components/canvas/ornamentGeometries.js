import * as THREE from 'three';

/**
 * Creates a reusable 5-point or 6-point extruded star BufferGeometry
 * with its primary point oriented straight up (+Y) and rich 3D bevels.
 */
export function createStarGeometry(points = 5, outerR = 0.55, innerR = 0.24, depth = 0.18) {
  const shape = new THREE.Shape();
  const step = Math.PI / points;

  for (let i = 0; i < points * 2; i += 1) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = i * step + Math.PI / 2;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.055,
    bevelSize: 0.04,
    bevelSegments: 3,
  });
  geo.center();
  return geo;
}

/**
 * Creates a double-walled LatheGeometry bell profile so the interior cavity
 * remains solid and visible from below.
 */
export function createBellGeometry() {
  const pts = [
    new THREE.Vector2(0.0, 0.45),
    new THREE.Vector2(0.15, 0.42),
    new THREE.Vector2(0.25, 0.22),
    new THREE.Vector2(0.33, -0.14),
    new THREE.Vector2(0.46, -0.37),
    new THREE.Vector2(0.49, -0.44),
    new THREE.Vector2(0.44, -0.47),
    new THREE.Vector2(0.38, -0.43),
    new THREE.Vector2(0.27, -0.14),
    new THREE.Vector2(0.18, 0.20),
    new THREE.Vector2(0.0, 0.36),
  ];
  const geo = new THREE.LatheGeometry(pts, 28);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a smooth, plump curved candy-cane TubeGeometry centered in XY.
 */
export function createCandyCaneGeometry() {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.14, -0.5, 0),
    new THREE.Vector3(-0.14, 0.16, 0),
    new THREE.Vector3(-0.06, 0.41, 0),
    new THREE.Vector3(0.14, 0.46, 0),
    new THREE.Vector3(0.26, 0.27, 0),
  ]);
  return new THREE.TubeGeometry(curve, 32, 0.125, 14, false);
}

/**
 * Creates a crisp diagonal red-and-white spiral stripe texture for the candy cane.
 */
export function createCandyCaneStripeTexture() {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#FAF7F0';
  ctx.fillRect(0, 0, 64, 64);

  ctx.fillStyle = '#DC2626';
  for (let i = -64; i < 128; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 16, 0);
    ctx.lineTo(i + 80, 64);
    ctx.lineTo(i + 64, 64);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Creates a smooth bevelled 3D heart ExtrudeGeometry.
 */
export function createHeartGeometry(scale = 0.14, depth = 0.04) {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.85 * scale);
  shape.bezierCurveTo(
    0.15 * scale,
    -0.85 * scale,
    1.0 * scale,
    -0.25 * scale,
    1.0 * scale,
    0.35 * scale
  );
  shape.bezierCurveTo(
    1.0 * scale,
    0.85 * scale,
    0.4 * scale,
    1.05 * scale,
    0,
    0.55 * scale
  );
  shape.bezierCurveTo(
    -0.4 * scale,
    1.05 * scale,
    -1.0 * scale,
    0.85 * scale,
    -1.0 * scale,
    0.35 * scale
  );
  shape.bezierCurveTo(
    -1.0 * scale,
    -0.25 * scale,
    -0.15 * scale,
    -0.85 * scale,
    0,
    -0.85 * scale
  );

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: depth * 0.35,
    bevelSize: depth * 0.3,
    bevelSegments: 2,
    curveSegments: 14,
  });
  geo.center();
  return geo;
}

/**
 * Creates a full, rounded-tip 3D crescent moon ExtrudeGeometry opening to the right (+X).
 */
export function createCrescentGeometry(outerR = 0.155, depth = 0.044) {
  const d = outerR * 0.44;
  const rIn = outerR * 0.78;
  const xTip = (outerR * outerR - rIn * rIn + d * d) / (2 * d);
  const yTip = Math.sqrt(Math.max(0.0001, outerR * outerR - xTip * xTip));

  // Slightly pull back from mathematical intersection to leave room for rounded tip caps
  const thetaOut = Math.atan2(yTip, xTip) + 0.06;
  const thetaIn = Math.atan2(yTip, xTip - d) + 0.06;

  const topOutX = Math.cos(thetaOut) * outerR;
  const topOutY = Math.sin(thetaOut) * outerR;
  const topInX = d + Math.cos(thetaIn) * rIn;
  const topInY = Math.sin(thetaIn) * rIn;

  const botOutX = topOutX;
  const botOutY = -topOutY;

  const shape = new THREE.Shape();
  shape.moveTo(topOutX, topOutY);
  // Outer belly on the left (-X), counter-clockwise from top-right to bottom-right
  shape.absarc(0, 0, outerR, thetaOut, Math.PI * 2 - thetaOut, false);
  // Rounded bottom tip cap
  shape.quadraticCurveTo(
    xTip + outerR * 0.05,
    -yTip - outerR * 0.04,
    d + Math.cos(-thetaIn) * rIn,
    Math.sin(-thetaIn) * rIn
  );
  // Inner curve (opening to +X), clockwise from bottom-right back to top-right
  shape.absarc(d, 0, rIn, -thetaIn, thetaIn, true);
  // Rounded top tip cap
  shape.quadraticCurveTo(
    xTip + outerR * 0.05,
    yTip + outerR * 0.04,
    topOutX,
    topOutY
  );
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: depth * 0.48,
    bevelSize: depth * 0.36,
    bevelSegments: 4,
    curveSegments: 24,
  });
  geo.center();
  return geo;
}
