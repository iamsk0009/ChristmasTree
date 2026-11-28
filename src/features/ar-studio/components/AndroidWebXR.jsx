import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { getAdaptiveGraphicsProfile } from '../../../utils/mobileGraphicsSettings.js';
import { AR_ERROR_CODES } from '../constants/arConstants.js';
import { loadBaseARScene } from '../services/arAssetService.js';
import {
  buildExportableARTreeGroup,
  disposeObject3DResources,
} from '../services/arExportService.js';
import { createARError, normalizeARError } from '../utils/arErrors.js';
import { useARHitTest } from '../hooks/useARHitTest.js';
import { useARPlacement } from '../hooks/useARPlacement.js';
import ARPlacementReticle from './ARPlacementReticle.jsx';
import ARControls from './ARControls.jsx';

function XRSceneContent({
  xrSession,
  customTreeGroup,
  baseHeightMeters,
  placedTree,
  liveTransformRef,
  hitPoseRef,
  initHitTest,
  updateHitTest,
  cancelHitTest,
  onTrackingChange,
  onSessionError,
  onExposeRenderer,
  graphics,
}) {
  const { gl, scene, camera } = useThree();
  const lastValidRef = useRef(null);
  const placedGroupRef = useRef(null);

  useEffect(() => {
    onExposeRenderer?.({ gl, scene, camera });
  }, [gl, scene, camera, onExposeRenderer]);

  useEffect(() => {
    if (!xrSession) return undefined;
    let cancelled = false;

    const setupSession = async () => {
      try {
        gl.xr.enabled = true;
        // setReferenceSpaceType exists in Three.js r134+; guard for older builds
        gl.xr.setReferenceSpaceType?.('local');
        await gl.xr.setSession(xrSession);
        if (cancelled) return;
        await initHitTest(xrSession);
      } catch (err) {
        if (!cancelled) {
          onSessionError?.(normalizeARError(err, AR_ERROR_CODES.UNSUPPORTED_DEVICE));
        }
      }
    };

    setupSession();

    return () => {
      cancelled = true;
      cancelHitTest();
      // Three.js WebXRManager handles its own teardown when the XRSession fires 'end'.
      // Calling setSession(null) is not part of the documented API and can throw.
    };
  }, [xrSession, gl, initHitTest, cancelHitTest, onSessionError]);

  useFrame((_, __, xrFrame) => {
    const live = liveTransformRef?.current;
    if (placedGroupRef.current && live) {
      placedGroupRef.current.position.set(
        live.position[0],
        live.position[1],
        live.position[2]
      );
      placedGroupRef.current.rotation.y = live.rotationY;
      const s = baseHeightMeters ? live.heightMeters / baseHeightMeters : 1;
      placedGroupRef.current.scale.set(s, s, s);
    }

    if (!xrSession || !xrFrame) return;
    const pose = updateHitTest(xrFrame);
    const isValid = Boolean(pose?.valid);
    if (lastValidRef.current !== isValid) {
      lastValidRef.current = isValid;
      onTrackingChange?.(isValid);
    }
  });

  const placedScale = useMemo(() => {
    if (!placedTree || !baseHeightMeters) return 1;
    return placedTree.heightMeters / baseHeightMeters;
  }, [placedTree, baseHeightMeters]);

  return (
    <>
      <ambientLight intensity={0.85} color="#fff7eb" />
      <hemisphereLight args={['#ffffff', '#4a5568', 0.75]} position={[0, 6, 0]} />
      <directionalLight
        position={[2.5, 5, 3]}
        intensity={1.7}
        color="#fffaf0"
        castShadow={Boolean(graphics?.shadows)}
        shadow-mapSize={graphics?.shadowMapSize || [512, 512]}
      />

      <ARPlacementReticle hitPoseRef={hitPoseRef} visible={!placedTree} />

      {placedTree && customTreeGroup && (
        <group
          ref={placedGroupRef}
          position={placedTree.position}
          rotation={[0, placedTree.rotationY, 0]}
          scale={[placedScale, placedScale, placedScale]}
        >
          <primitive object={customTreeGroup} />
          {graphics?.shadows && (
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]} receiveShadow>
              <circleGeometry args={[0.95, 24]} />
              <shadowMaterial transparent opacity={0.28} />
            </mesh>
          )}
        </group>
      )}
    </>
  );
}

export default function AndroidWebXR({ serializedConfig, graphicsTier = null, onExit }) {
  const overlayRef = useRef(null);
  const xrSessionRef = useRef(null);
  const sessionStartingRef = useRef(false);
  const rendererRef = useRef(null);
  const onExitRef = useRef(onExit);
  const graphics = useMemo(() => getAdaptiveGraphicsProfile(graphicsTier), [graphicsTier]);

  // Keep ref in sync without adding onExit to heavy effect dependency arrays
  useEffect(() => {
    onExitRef.current = onExit;
  });

  const [xrSession, setXrSession] = useState(null);
  const [customTreeGroup, setCustomTreeGroup] = useState(null);
  const [isLoadingTree, setIsLoadingTree] = useState(true);
  const [baseHeightMeters, setBaseHeightMeters] = useState(
    serializedConfig?.targetHeightMeters || 1.8
  );
  const [statusState, setStatusState] = useState('initializing'); // 'initializing' | 'scanning' | 'ready' | 'tracking_lost' | 'interrupted' | 'error'
  const [errorMessage, setErrorMessage] = useState(null);
  const [snapshotNotice, setSnapshotNotice] = useState(null);

  const { hitPoseRef, initHitTest, updateHitTest, cancelHitTest } = useARHitTest();
  const {
    placedTree,
    liveTransformRef,
    transformMode,
    setTransformMode,
    placeAtPose,
    resetPosition,
    resetRotation,
    resetScale,
    removeTree,
    handleTouchStart,
    handleTouchMove,
    handleTouchEnd,
  } = useARPlacement({
    defaultHeightMeters: serializedConfig?.targetHeightMeters || 1.8,
    initialRotationY: serializedConfig?.tree?.rotationY || 0,
  });

  const endSessionSafely = useCallback(async () => {
    cancelHitTest();
    const session = xrSessionRef.current;
    xrSessionRef.current = null;
    setXrSession(null);
    if (session) {
      try {
        await session.end();
      } catch {
        // Already ended
      }
    }
  }, [cancelHitTest]);

  // Build customized export-compatible AR tree group
  useEffect(() => {
    let cancelled = false;
    let builtGroup = null;

    const loadTree = async () => {
      setIsLoadingTree(true);
      try {
        const baseScene = await loadBaseARScene();
        if (cancelled) return;
        builtGroup = buildExportableARTreeGroup(baseScene, serializedConfig);
        setBaseHeightMeters(
          serializedConfig?.targetHeightMeters * (serializedConfig?.tree?.scale || 1) ||
            1.8
        );
        setCustomTreeGroup(builtGroup);
      } catch (err) {
        if (!cancelled) {
          setStatusState('error');
          setErrorMessage(normalizeARError(err).message);
        }
      } finally {
        if (!cancelled) setIsLoadingTree(false);
      }
    };

    loadTree();

    return () => {
      cancelled = true;
      if (builtGroup) disposeObject3DResources(builtGroup);
    };
  }, [serializedConfig]);

  // Start WebXR immersive-ar session once on mount
  useEffect(() => {
    let mounted = true;

    const startWebXR = async () => {
      if (sessionStartingRef.current || xrSessionRef.current) return;
      if (typeof navigator === 'undefined' || !navigator.xr) {
        setStatusState('error');
        setErrorMessage(
          createARError(AR_ERROR_CODES.UNSUPPORTED_DEVICE).message
        );
        return;
      }

      sessionStartingRef.current = true;
      try {
        const supported = await navigator.xr.isSessionSupported('immersive-ar');
        if (!supported) {
          throw createARError(AR_ERROR_CODES.UNSUPPORTED_DEVICE);
        }

        const sessionInit = {
          requiredFeatures: ['hit-test'],
          optionalFeatures: ['dom-overlay', 'local-floor'],
        };
        if (overlayRef.current) {
          sessionInit.domOverlay = { root: overlayRef.current };
        }

        const session = await navigator.xr.requestSession('immersive-ar', sessionInit);
        if (!mounted) {
          await session.end();
          return;
        }

        xrSessionRef.current = session;
        setXrSession(session);
        setStatusState('scanning');

        session.addEventListener('end', () => {
          cancelHitTest();
          xrSessionRef.current = null;
          if (mounted) {
            setXrSession(null);
            onExitRef.current?.();
          }
        });

        session.addEventListener('visibilitychange', () => {
          if (session.visibilityState === 'visible-blurred') {
            setStatusState((prev) => (prev === 'error' ? prev : 'interrupted'));
          } else if (session.visibilityState === 'visible') {
            setStatusState((prev) => (prev === 'error' ? prev : 'scanning'));
          }
        });
      } catch (err) {
        if (mounted) {
          setStatusState('error');
          setErrorMessage(normalizeARError(err).message);
        }
      } finally {
        sessionStartingRef.current = false;
      }
    };

    startWebXR();

    return () => {
      mounted = false;
      endSessionSafely();
    };
  // onExit intentionally excluded: handled via onExitRef to avoid restarting the
  // WebXR session when the parent re-renders and creates a new onExit identity.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cancelHitTest, endSessionSafely]);

  // Listen to WebXR 'select' (screen tap) for initial floor placement
  useEffect(() => {
    if (!xrSession) return undefined;
    const onSelect = () => {
      if (!placedTree && hitPoseRef.current?.valid) {
        placeAtPose(hitPoseRef.current);
      }
    };
    xrSession.addEventListener('select', onSelect);
    return () => xrSession.removeEventListener('select', onSelect);
  }, [xrSession, placedTree, hitPoseRef, placeAtPose]);

  const handleTrackingChange = useCallback((isValid) => {
    setStatusState((prev) => {
      if (prev === 'error' || prev === 'interrupted') return prev;
      if (isValid) return 'ready';
      // Stay in 'scanning' until a surface has been found at least once.
      // 'tracking_lost' only triggers from 'ready' (surface found then lost).
      if (prev === 'ready' || prev === 'tracking_lost') return 'tracking_lost';
      return prev;
    });
  }, []);

  const handleSessionError = useCallback((err) => {
    setStatusState('error');
    setErrorMessage(normalizeARError(err).message);
  }, []);

  const handleCaptureSnapshot = useCallback(() => {
    const ctx = rendererRef.current;
    if (!ctx?.gl?.domElement) {
      setSnapshotNotice('3D renderer not ready for snapshot.');
      return;
    }

    try {
      ctx.gl.render(ctx.scene, ctx.camera);
      const dataUrl = ctx.gl.domElement.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = 'christmas-tree-ar-3d.png';
      link.click();
      setSnapshotNotice(
        'Saved 3D tree PNG. Note: Browser WebXR does not include the camera passthrough in canvas.toDataURL() — use Power + Volume Down for a full room photo.'
      );
      window.setTimeout(() => setSnapshotNotice(null), 5500);
    } catch {
      setSnapshotNotice('Unable to capture snapshot on this device.');
    }
  }, []);

  const handleExit = async () => {
    await endSessionSafely();
    // onExitRef is called by the session 'end' event; call here as a fallback
    // for the case where the session was already ended before handleExit ran.
    onExitRef.current?.();
  };

  let statusLabel = isLoadingTree
    ? 'Loading AR tree model...'
    : 'Requesting camera & AR session...';
  if (!isLoadingTree && statusState === 'scanning') {
    statusLabel = 'Move phone slowly to detect floor';
  } else if (statusState === 'ready' && !placedTree) {
    statusLabel = isLoadingTree
      ? 'Preparing customized tree...'
      : 'Floor detected — tap to place tree';
  } else if (placedTree) {
    statusLabel = 'Christmas tree placed in your room';
  } else if (statusState === 'tracking_lost') {
    statusLabel = 'Tracking paused — point at a well-lit floor';
  } else if (statusState === 'interrupted') {
    statusLabel = 'AR session paused';
  } else if (statusState === 'error') {
    statusLabel = 'AR unavailable';
  }

  return (
    <div
      ref={overlayRef}
      className="fixed inset-0 z-[100] touch-none select-none bg-transparent"
      onClick={() => {
        if (!placedTree && !isLoadingTree && customTreeGroup && hitPoseRef.current?.valid) {
          placeAtPose(hitPoseRef.current);
        }
      }}
      onTouchStart={handleTouchStart}
      onTouchMove={(e) => handleTouchMove(e, hitPoseRef.current)}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
    >
      <Canvas
        shadows={graphics.shadows}
        dpr={graphics.dpr}
        gl={{
          alpha: true,
          antialias: graphics.antialias,
          powerPreference: 'high-performance',
        }}
        className="h-full w-full"
      >
        <XRSceneContent
          xrSession={xrSession}
          customTreeGroup={customTreeGroup}
          baseHeightMeters={baseHeightMeters}
          placedTree={placedTree}
          liveTransformRef={liveTransformRef}
          hitPoseRef={hitPoseRef}
          initHitTest={initHitTest}
          updateHitTest={updateHitTest}
          cancelHitTest={cancelHitTest}
          onTrackingChange={handleTrackingChange}
          onSessionError={handleSessionError}
          graphics={graphics}
          onExposeRenderer={(r) => {
            rendererRef.current = r;
          }}
        />
      </Canvas>

      <ARControls
        isPlaced={Boolean(placedTree)}
        transformMode={transformMode}
        onChangeMode={setTransformMode}
        onResetPosition={() => resetPosition(hitPoseRef.current)}
        onResetRotation={resetRotation}
        onResetScale={resetScale}
        onRemoveTree={removeTree}
        onCaptureSnapshot={handleCaptureSnapshot}
        onExitAR={handleExit}
        statusMessage={statusLabel}
        errorMessage={errorMessage}
        snapshotNotice={snapshotNotice}
        heightMeters={placedTree?.heightMeters || baseHeightMeters}
      />
    </div>
  );
}
