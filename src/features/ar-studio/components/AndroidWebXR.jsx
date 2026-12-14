import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { AR_ERROR_CODES } from '../constants/arConstants.js';
import { loadBaseARScene } from '../services/arAssetService.js';
import {
  buildExportableARTreeGroup,
  disposeObject3DResources,
} from '../services/arExportService.js';
import { createARError, normalizeARError } from '../utils/arErrors.js';
import {
  radiansToDegrees360,
  useARPlacement,
} from '../hooks/useARPlacement.js';
import { useARHitTest } from '../hooks/useARHitTest.js';
import ARControls from './ARControls.jsx';
import ARPlacementReticle from './ARPlacementReticle.jsx';

const _camForward = new THREE.Vector3();
const _xrQuat = new THREE.Quaternion();
const _anchorPos = [0, 0, 0];

function XRSceneContent({
  xrSession,
  customTreeGroup,
  baseHeightMeters,
  placedTree,
  isRemoved,
  hasConfirmedPlacement,
  hitPoseRef,
  initHitTest,
  updateHitTest,
  cancelHitTest,
  getAnchorPosition,
  anchorOriginRef,
  latestXRFrameRef,
  cameraForwardXZRef,
  onSurfaceReady,
  onAnchorDrift,
  liveTransformRef,
  onSessionError,
  onExposeRenderer,
  onDiagnosticsUpdate,
  modelLoadMs,
}) {
  const { gl, scene, camera } = useThree();
  const placedGroupRef = useRef(null);
  const surfaceNotifiedRef = useRef(false);
  const diagRef = useRef({
    frames: 0,
    lastReportTs: performance.now(),
    xrMsSum: 0,
  });

  useEffect(() => {
    onExposeRenderer?.({ gl, scene, camera });
  }, [gl, scene, camera, onExposeRenderer]);

  useEffect(() => {
    if (!xrSession) return undefined;
    let cancelled = false;

    const setupSession = async () => {
      try {
        gl.xr.enabled = true;
        try {
          gl.xr.setReferenceSpaceType?.('local-floor');
          await gl.xr.setSession(xrSession);
        } catch {
          gl.xr.setReferenceSpaceType?.('local');
          await gl.xr.setSession(xrSession);
        }
        if (cancelled) return;
        await initHitTest(xrSession).catch(() => {});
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
    };
  }, [xrSession, gl, initHitTest, cancelHitTest, onSessionError]);

  useFrame((_, __, xrFrame) => {
    const frameStart = performance.now();
    latestXRFrameRef.current = xrFrame || null;

    if (gl.xr.isPresenting && xrFrame) {
      if (!hasConfirmedPlacement) {
        const pose = updateHitTest(xrFrame);
        if (pose?.valid && !surfaceNotifiedRef.current) {
          surfaceNotifiedRef.current = true;
          onSurfaceReady?.();
        }
      } else {
        const liveAnchor = getAnchorPosition?.(xrFrame, _anchorPos);
        const origin = anchorOriginRef?.current;
        if (liveAnchor && origin) {
          const dx = liveAnchor[0] - origin[0];
          const dy = liveAnchor[1] - origin[1];
          const dz = liveAnchor[2] - origin[2];
          if (Math.abs(dx) > 1e-5 || Math.abs(dy) > 1e-5 || Math.abs(dz) > 1e-5) {
            origin[0] = liveAnchor[0];
            origin[1] = liveAnchor[1];
            origin[2] = liveAnchor[2];
            onAnchorDrift?.(dx, dy, dz);
          }
        }
      }

      const refSpace = gl.xr.getReferenceSpace?.();
      const viewerPose = refSpace ? xrFrame.getViewerPose(refSpace) : null;
      const orientation = viewerPose?.transform?.orientation;
      if (orientation) {
        _xrQuat.set(orientation.x, orientation.y, orientation.z, orientation.w);
        _camForward.set(0, 0, -1).applyQuaternion(_xrQuat);
        _camForward.y = 0;
        if (_camForward.lengthSq() >= 1e-4) {
          _camForward.normalize();
          cameraForwardXZRef.current[0] = _camForward.x;
          cameraForwardXZRef.current[1] = _camForward.z;
        }
      }
    }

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

    const frameMs = performance.now() - frameStart;
    const d = diagRef.current;
    d.frames += 1;
    d.xrMsSum += frameMs;

    const now = performance.now();
    const elapsed = now - d.lastReportTs;
    if (elapsed >= 1000) {
      onDiagnosticsUpdate?.({
        fps: Math.round((d.frames * 1000) / elapsed),
        xrFrameMs: Number((d.xrMsSum / d.frames).toFixed(2)),
        modelLoadMs: Math.round(modelLoadMs || 0),
        triangles: gl.info?.render?.triangles || 0,
        drawCalls: gl.info?.render?.calls || 0,
        profile: 'AR Safe (DPR 1 · No AA · No Shadows)',
      });
      d.frames = 0;
      d.xrMsSum = 0;
      d.lastReportTs = now;
    }
  });

  const placedScale = useMemo(() => {
    if (!placedTree || !baseHeightMeters) return 1;
    return placedTree.heightMeters / baseHeightMeters;
  }, [placedTree, baseHeightMeters]);

    return (
    <>
      <ambientLight intensity={1.05} color="#fff9f0" />
      <directionalLight position={[2.5, 5, 3]} intensity={1.5} color="#fffaf0" />

      <ARPlacementReticle
        hitPoseRef={hitPoseRef}
        visible={!hasConfirmedPlacement && !isRemoved}
      />

      {!isRemoved && placedTree && customTreeGroup && (
        <group
          ref={placedGroupRef}
          position={placedTree.position}
          rotation={[0, placedTree.rotationY, 0]}
          scale={[placedScale, placedScale, placedScale]}
        >
          <primitive object={customTreeGroup} />
        </group>
      )}
    </>
  );
}

export default function AndroidWebXR({
  serializedConfig,
  xrSession: initialSession = null,
  overlayContainer = null,
  onExit,
}) {
  const xrSessionRef = useRef(initialSession);
  const rendererRef = useRef(null);
  const onExitRef = useRef(onExit);
  const lastNotifiedKeyRef = useRef(null);
  const notifSeqRef = useRef(0);

  useEffect(() => {
    onExitRef.current = onExit;
  }, [onExit]);

  const [xrSession, setXrSession] = useState(initialSession);
  const [customTreeGroup, setCustomTreeGroup] = useState(null);
  const [isLoadingTree, setIsLoadingTree] = useState(true);
  const [modelLoadMs, setModelLoadMs] = useState(0);
  const [baseHeightMeters, setBaseHeightMeters] = useState(
    serializedConfig?.targetHeightMeters || 1.8
  );
  const [statusState, setStatusState] = useState(
    initialSession ? 'ready' : 'initializing'
  );
  const [hasConfirmedPlacement, setHasConfirmedPlacement] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);
  const [notification, setNotification] = useState(null);
  const [diagnostics, setDiagnostics] = useState(null);
  const latestXRFrameRef = useRef(null);
  const anchorOriginRef = useRef(null);
  const cameraForwardXZRef = useRef([0, -1]);
  const isPlacingRef = useRef(false);
  const {
    hitPoseRef,
    initHitTest,
    updateHitTest,
    cancelHitTest,
    createAnchorAtCurrentHit,
    getAnchorPosition,
    clearAnchor,
  } = useARHitTest();

  const notify = useCallback((key, message, options = {}) => {
    if (!options.force && lastNotifiedKeyRef.current === key) return;
    lastNotifiedKeyRef.current = key;
    notifSeqRef.current += 1;
    setNotification({
      id: `${key}-${notifSeqRef.current}`,
      key,
      message,
      variant: options.variant || 'info',
      persistent: Boolean(options.persistent),
      durationMs: options.durationMs || 3200,
    });
  }, []);

  const dismissNotification = useCallback((id) => {
    setNotification((prev) => (prev?.id === id ? null : prev));
  }, []);

  const getCameraForwardXZ = useCallback(() => cameraForwardXZRef.current, []);

  const {
    placedTree,
    isRemoved,
    liveTransformRef,
    transformMode,
    setTransformMode,
    initCameraPreview,
    setSizePercent,
    setRotationDegrees,
    resetPosition,
    resetRotation,
    resetScale,
    resetAll,
    removeTree,
    restoreTree,
    handleTouchStart,
    handleTouchMove,
    handleTouchEnd,
    applyAnchorDelta,
  } = useARPlacement({
    defaultHeightMeters: serializedConfig?.targetHeightMeters || 1.8,
    initialRotationY: serializedConfig?.tree?.rotationY || 0,
    getCameraForwardXZ,
  });

  const endSessionSafely = useCallback(async () => {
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
  }, []);

  // Load optimized AR GLB (~2.01 MiB, 146k tris) once
  useEffect(() => {
    let cancelled = false;
    let builtGroup = null;

    const loadTree = async () => {
      setIsLoadingTree(true);
      notify('model_loading', 'Preparing your Christmas tree...', {
        variant: 'loading',
        durationMs: 4000,
      });
      const t0 = performance.now();
      try {
        const baseScene = await loadBaseARScene();
        if (cancelled) return;
        builtGroup = buildExportableARTreeGroup(baseScene, serializedConfig);
        setModelLoadMs(performance.now() - t0);
        setBaseHeightMeters(
          serializedConfig?.targetHeightMeters * (serializedConfig?.tree?.scale || 1) ||
            1.8
        );
        setCustomTreeGroup(builtGroup);
        notify('session_ready', 'Move phone slowly to scan a flat floor or table.', {
          variant: 'info',
          durationMs: 4200,
        });
      } catch (err) {
        if (!cancelled) {
          setStatusState('error');
          setErrorMessage(normalizeARError(err).message);
          notify(
            'model_failed',
            'Could not load your Christmas tree. Please try again.',
            { variant: 'error', persistent: true, force: true }
          );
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
  }, [serializedConfig, notify]);

  // Attach lifecycle listeners to the user-activated XRSession and clean up on unmount
  useEffect(() => {
    const session = initialSession;
    if (!session) {
      setStatusState('error');
      setErrorMessage(createARError(AR_ERROR_CODES.UNSUPPORTED_DEVICE).message);
      return undefined;
    }

    let mounted = true;
    xrSessionRef.current = session;
    setXrSession(session);
    setStatusState('ready');

    const handleSessionEnd = () => {
      xrSessionRef.current = null;
      if (mounted) {
        setXrSession(null);
        onExitRef.current?.();
      }
    };

    const handleVisibilityChange = () => {
      setStatusState((prev) => {
        if (prev === 'error') return prev;
        if (session.visibilityState === 'visible-blurred') return 'interrupted';
        if (session.visibilityState === 'visible') return 'ready';
        return prev;
      });
    };

    session.addEventListener('end', handleSessionEnd);
    session.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      mounted = false;
      session.removeEventListener('end', handleSessionEnd);
      session.removeEventListener('visibilitychange', handleVisibilityChange);
      endSessionSafely();
    };
  }, [initialSession, endSessionSafely]);

  const handleSessionError = useCallback((err) => {
    setStatusState('error');
    setErrorMessage(normalizeARError(err).message);
  }, []);

  const handleExposeRenderer = useCallback((r) => {
    rendererRef.current = r;
  }, []);

  const handleSelectMode = useCallback(
    (mode) => {
      setTransformMode(mode);
      if (mode === 'move') {
        notify('mode_move', 'Drag to move your tree.', {
          variant: 'info',
          force: true,
        });
      } else if (mode === 'rotate') {
        notify('mode_rotate', 'Twist to rotate your tree.', {
          variant: 'info',
          force: true,
        });
      } else if (mode === 'scale') {
        notify('mode_scale', 'Pinch to resize your tree.', {
          variant: 'info',
          force: true,
        });
      }
    },
    [setTransformMode, notify]
  );

  const onGestureTouchEnd = useCallback(() => {
    const changed = handleTouchEnd();
    if (changed === 'move') {
      notify('pos_updated', 'Tree position updated.', {
        variant: 'success',
        force: true,
      });
    } else if (changed === 'scale') {
      notify('size_updated', 'Tree size updated.', {
        variant: 'success',
        force: true,
      });
    } else if (changed === 'rotate') {
      notify('rot_updated', 'Tree rotation updated.', {
        variant: 'success',
        force: true,
      });
    }
  }, [handleTouchEnd, notify]);

  const handleResetPosition = useCallback(() => {
    resetPosition();
    notify('reset_ok', 'Tree reset successfully.', {
      variant: 'success',
      force: true,
    });
  }, [resetPosition, notify]);

  const handleResetRotation = useCallback(() => {
    resetRotation();
    notify('reset_ok', 'Tree reset successfully.', {
      variant: 'success',
      force: true,
    });
  }, [resetRotation, notify]);

  const handleResetScale = useCallback(() => {
    resetScale();
    notify('reset_ok', 'Tree reset successfully.', {
      variant: 'success',
      force: true,
    });
  }, [resetScale, notify]);

  const handleResetAll = useCallback(() => {
    resetAll();
    notify('reset_ok', 'Tree reset successfully.', {
      variant: 'success',
      force: true,
    });
  }, [resetAll, notify]);

  const handleRemoveTree = useCallback(() => {
    clearAnchor();
    anchorOriginRef.current = null;
    setHasConfirmedPlacement(false);
    removeTree();
    notify('tree_removed', 'Tree removed. Scan a flat surface to place again.', {
      variant: 'info',
      force: true,
    });
  }, [clearAnchor, removeTree, notify]);

  const handleRestoreTree = useCallback(() => {
    restoreTree();
    notify('tree_restored', 'Tree restored.', {
      variant: 'success',
      force: true,
    });
  }, [restoreTree, notify]);

  const handleCaptureSnapshot = useCallback(() => {
    const ctx = rendererRef.current;
    if (!ctx?.gl?.domElement) return;
    try {
      ctx.gl.render(ctx.scene, ctx.camera);
      const dataUrl = ctx.gl.domElement.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = 'christmas-tree-ar-3d.png';
      link.click();
    } catch {
      // Ignore snapshot errors on restricted devices
    }
  }, []);

  const handleExit = async () => {
    await endSessionSafely();
    onExitRef.current?.();
  };

  let statusLabel = isLoadingTree
    ? 'Preparing your Christmas tree...'
    : isRemoved
      ? 'Tree removed'
      : 'AR Camera Preview';
  if (statusState === 'interrupted') {
    statusLabel = 'AR session paused';
  } else if (statusState === 'error') {
    statusLabel = 'AR unavailable';
  }

  const sizePercent = placedTree?.sizePercent ?? 100;
  const rotationDeg = radiansToDegrees360(
    placedTree?.rotationY ?? serializedConfig?.tree?.rotationY ?? 0
  );

  const handleSurfaceReady = useCallback(() => {
    notify('surface_ready', 'Flat surface detected. Tap to place your tree.', {
      variant: 'ready',
      durationMs: 3500,
    });
  }, [notify]);

  const handleOverlayTouchStart = useCallback(
    async (e) => {
      if (!hasConfirmedPlacement) {
        if (!hitPoseRef.current?.valid || !hitPoseRef.current?.position) {
          notify('scan_surface', 'Point at a flat floor or table to place your tree.', {
            variant: 'info',
            force: true,
          });
          return;
        }
        if (isPlacingRef.current) return;
        isPlacingRef.current = true;
        const placedPos = [...hitPoseRef.current.position];
        initCameraPreview(placedPos);
        setHasConfirmedPlacement(true);
        notify('floor_placed', 'Tree placed on flat surface.', {
          variant: 'success',
          force: true,
        });

        try {
          const anchor = await createAnchorAtCurrentHit(latestXRFrameRef.current);
          anchorOriginRef.current = anchor ? [...placedPos] : null;
        } finally {
          isPlacingRef.current = false;
        }
        return;
      }
      handleTouchStart(e);
    },
    [
      hasConfirmedPlacement,
      hitPoseRef,
      initCameraPreview,
      createAnchorAtCurrentHit,
      notify,
      handleTouchStart,
    ]
  );

  const overlayUI = (
    <>
      {Boolean(customTreeGroup) &&
        (!hasConfirmedPlacement || (!isRemoved && Boolean(placedTree))) && (
          <div
            className="pointer-events-auto fixed inset-0 z-10 touch-none"
            onTouchStart={handleOverlayTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={onGestureTouchEnd}
            onTouchCancel={onGestureTouchEnd}
          />
        )}
      <ARControls
        isTreeVisible={!isRemoved && Boolean(placedTree)}
        isRemoved={isRemoved}
        transformMode={transformMode}
        sizePercent={sizePercent}
        rotationDeg={rotationDeg}
        onChangeMode={handleSelectMode}
        onChangeSizePercent={setSizePercent}
        onCommitSizePercent={() =>
          notify('size_updated', 'Tree size updated.', {
            variant: 'success',
            force: true,
          })
        }
        onChangeRotationDeg={setRotationDegrees}
        onCommitRotationDeg={() =>
          notify('rot_updated', 'Tree rotation updated.', {
            variant: 'success',
            force: true,
          })
        }
        onResetPosition={handleResetPosition}
        onResetRotation={handleResetRotation}
        onResetScale={handleResetScale}
        onResetAll={handleResetAll}
        onRemoveTree={handleRemoveTree}
        onRestoreTree={handleRestoreTree}
        onCaptureSnapshot={handleCaptureSnapshot}
        onExitAR={handleExit}
        statusMessage={statusLabel}
        notification={notification}
        onDismissNotification={dismissNotification}
        errorMessage={errorMessage}
        diagnostics={diagnostics}
      />
    </>
  );

  return (
    <div className="fixed inset-0 z-[100] touch-none select-none bg-transparent">
      {/* Dedicated performance-safe Android AR renderer profile: DPR 1, no AA, no shadows */}
      <Canvas
        shadows={false}
        dpr={1}
        camera={{ position: [0, 0, 0], fov: 55, near: 0.05, far: 50 }}
        gl={{
          alpha: true,
          antialias: false,
          powerPreference: 'high-performance',
        }}
        className="h-full w-full"
      >
        <XRSceneContent
          xrSession={xrSession}
          customTreeGroup={customTreeGroup}
          baseHeightMeters={baseHeightMeters}
          placedTree={placedTree}
          isRemoved={isRemoved}
          hasConfirmedPlacement={hasConfirmedPlacement}
          hitPoseRef={hitPoseRef}
          initHitTest={initHitTest}
          updateHitTest={updateHitTest}
          cancelHitTest={cancelHitTest}
          getAnchorPosition={getAnchorPosition}
          anchorOriginRef={anchorOriginRef}
          latestXRFrameRef={latestXRFrameRef}
          cameraForwardXZRef={cameraForwardXZRef}
          onSurfaceReady={handleSurfaceReady}
          onAnchorDrift={applyAnchorDelta}
          liveTransformRef={liveTransformRef}
          onSessionError={handleSessionError}
          onDiagnosticsUpdate={setDiagnostics}
          modelLoadMs={modelLoadMs}
          onExposeRenderer={handleExposeRenderer}
        />
      </Canvas>

      {overlayContainer ? createPortal(overlayUI, overlayContainer) : overlayUI}
    </div>
  );
}
