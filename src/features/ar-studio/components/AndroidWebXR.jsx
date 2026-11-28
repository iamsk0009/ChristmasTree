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
import { useARHitTest } from '../hooks/useARHitTest.js';
import { useARPlacement } from '../hooks/useARPlacement.js';
import ARPlacementReticle from './ARPlacementReticle.jsx';
import ARControls from './ARControls.jsx';

const _camPos = new THREE.Vector3();
const _camForward = new THREE.Vector3();

function XRSceneContent({
  xrSession,
  customTreeGroup,
  baseHeightMeters,
  placedTree,
  placementMode,
  liveTransformRef,
  hitPoseRef,
  initHitTest,
  updateHitTest,
  cancelHitTest,
  onInitCameraPreview,
  onTrackingChange,
  onSessionError,
  onExposeRenderer,
  onDiagnosticsUpdate,
  modelLoadMs,
}) {
  const { gl, scene, camera } = useThree();
  const lastValidRef = useRef(null);
  const placedGroupRef = useRef(null);
  const previewInitRef = useRef(false);
  const diagRef = useRef({
    frames: 0,
    lastReportTs: performance.now(),
    xrMsSum: 0,
    hitMsSum: 0,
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
    };
  }, [xrSession, gl, initHitTest, cancelHitTest, onSessionError]);

  useFrame((_, __, xrFrame) => {
    const frameStart = performance.now();

    // Initialize instant camera-relative preview once when model is ready
    if (customTreeGroup && !previewInitRef.current && placementMode === 'none') {
      previewInitRef.current = true;
      camera.getWorldPosition(_camPos);
      camera.getWorldDirection(_camForward);
      _camForward.y = 0;
      if (_camForward.lengthSq() < 1e-4) _camForward.set(0, 0, -1);
      _camForward.normalize();

      onInitCameraPreview?.([
        _camPos.x + _camForward.x * 2.5,
        _camPos.y - 0.95,
        _camPos.z + _camForward.z * 2.5,
      ]);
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

    let hitMs = 0;
    if (xrSession && xrFrame) {
      const hitStart = performance.now();
      const pose = updateHitTest(xrFrame);
      hitMs = performance.now() - hitStart;

      const isValid = Boolean(pose?.valid);
      if (lastValidRef.current !== isValid) {
        lastValidRef.current = isValid;
        onTrackingChange?.(isValid);
      }
    }

    const frameMs = performance.now() - frameStart;
    const d = diagRef.current;
    d.frames += 1;
    d.xrMsSum += frameMs;
    d.hitMsSum += hitMs;

    const now = performance.now();
    const elapsed = now - d.lastReportTs;
    if (elapsed >= 1000) {
      onDiagnosticsUpdate?.({
        fps: Math.round((d.frames * 1000) / elapsed),
        xrFrameMs: Number((d.xrMsSum / d.frames).toFixed(2)),
        hitTestMs: Number((d.hitMsSum / d.frames).toFixed(2)),
        modelLoadMs: Math.round(modelLoadMs || 0),
        triangles: gl.info?.render?.triangles || 0,
        drawCalls: gl.info?.render?.calls || 0,
        profile: 'AR Safe (DPR 1 · No AA · No Shadows)',
      });
      d.frames = 0;
      d.xrMsSum = 0;
      d.hitMsSum = 0;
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
        visible={placementMode !== 'surface_placed'}
      />

      {placedTree && customTreeGroup && (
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
  const hasHadSurfaceRef = useRef(false);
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
    initialSession ? 'scanning' : 'initializing'
  );
  const [isSurfaceDetected, setIsSurfaceDetected] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);
  const [notification, setNotification] = useState(null);
  const [diagnostics, setDiagnostics] = useState(null);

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
      durationMs: options.durationMs || 3500,
    });
  }, []);

  const dismissNotification = useCallback((id) => {
    setNotification((prev) => (prev?.id === id ? null : prev));
  }, []);

  const { hitPoseRef, initHitTest, updateHitTest, cancelHitTest } = useARHitTest();
  const {
    placedTree,
    placementMode,
    liveTransformRef,
    transformMode,
    setTransformMode,
    initCameraPreview,
    placeAtPose,
    enterManualPlacement,
    confirmManualPlacement,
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

  // Load optimized AR GLB (~2.01 MiB, 146k tris) and assemble customized tree once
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
        notify('session_ready', 'Your Christmas tree is ready! 🎄', {
          variant: 'ready',
          durationMs: 3200,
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

  // Timed scanning & no-surface-found guidance while waiting for first surface
  useEffect(() => {
    if (isLoadingTree || !xrSession || isSurfaceDetected || placementMode !== 'preview') {
      return undefined;
    }
    const scanTimer = window.setTimeout(() => {
      notify('scanning', 'Move your phone slowly to find a floor or table.', {
        variant: 'scanning',
        durationMs: 3600,
      });
    }, 3400);

    const noSurfaceTimer = window.setTimeout(() => {
      if (!hasHadSurfaceRef.current) {
        notify(
          'no_surface',
          'No surface found yet. You can still place your tree manually.',
          { variant: 'info', durationMs: 4500 }
        );
      }
    }, 8500);

    return () => {
      window.clearTimeout(scanTimer);
      window.clearTimeout(noSurfaceTimer);
    };
  }, [isLoadingTree, xrSession, isSurfaceDetected, placementMode, notify]);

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
    setStatusState('scanning');

    const handleSessionEnd = () => {
      cancelHitTest();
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
        if (session.visibilityState === 'visible') return 'scanning';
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
  }, [initialSession, cancelHitTest, endSessionSafely]);

  const handleAnchorToSurface = useCallback(() => {
    if (!hitPoseRef.current?.valid) {
      notify(
        'no_surface_tap',
        'No surface found yet. You can still place your tree manually.',
        { variant: 'warning', force: true }
      );
      return false;
    }
    const ok = placeAtPose(hitPoseRef.current);
    if (ok) {
      notify('surface_placed', 'Your tree is placed! 🎄', {
        variant: 'success',
        force: true,
      });
    }
    return ok;
  }, [hitPoseRef, placeAtPose, notify]);

  // Unified tap-to-place handler via WebXR 'select' during preview
  useEffect(() => {
    if (!xrSession) return undefined;
    const onSelect = () => {
      if (placementMode !== 'preview' && placementMode !== 'removed') return;
      if (isLoadingTree || !customTreeGroup) {
        notify('model_loading', 'Preparing your Christmas tree...', {
          variant: 'loading',
          force: true,
        });
        return;
      }
      handleAnchorToSurface();
    };
    xrSession.addEventListener('select', onSelect);
    return () => xrSession.removeEventListener('select', onSelect);
  }, [
    xrSession,
    placementMode,
    isLoadingTree,
    customTreeGroup,
    handleAnchorToSurface,
    notify,
  ]);

  const handleEnterManual = useCallback(() => {
    enterManualPlacement();
    notify(
      'manual_selected',
      'Manual placement enabled. Position your tree in front of you.',
      { variant: 'manual', force: true }
    );
  }, [enterManualPlacement, notify]);

  const handleConfirmManual = useCallback(() => {
    confirmManualPlacement();
    notify(
      'manual_confirmed',
      'Tree preview placed. Surface anchoring is not active.',
      { variant: 'info', force: true }
    );
  }, [confirmManualPlacement, notify]);

  const handleTrackingChange = useCallback(
    (isValid) => {
      setIsSurfaceDetected(isValid);
      if (isValid) {
        const firstSurface = !hasHadSurfaceRef.current;
        hasHadSurfaceRef.current = true;
        setStatusState((prev) => {
          if (prev === 'error' || prev === 'interrupted') return prev;
          if (prev === 'tracking_lost') {
            notify('tracking_restored', 'Tracking restored!', {
              variant: 'success',
            });
          } else if (firstSurface && placementMode !== 'surface_placed') {
            notify(
              'surface_detected',
              'Surface found! Tap to place your tree.',
              { variant: 'ready' }
            );
          }
          return 'ready';
        });
      } else {
        setStatusState((prev) => {
          if (prev === 'error' || prev === 'interrupted') return prev;
          if (prev === 'ready') {
            notify('tracking_lost', 'Tracking paused. Move your phone slowly.', {
              variant: 'warning',
            });
            return 'tracking_lost';
          }
          return prev;
        });
      }
    },
    [notify, placementMode]
  );

  const handleSessionError = useCallback(
    (err) => {
      setStatusState('error');
      setErrorMessage(normalizeARError(err).message);
    },
    []
  );

  const handleExposeRenderer = useCallback((r) => {
    rendererRef.current = r;
  }, []);

  const handleCaptureSnapshot = useCallback(() => {
    const ctx = rendererRef.current;
    if (!ctx?.gl?.domElement) {
      notify('snapshot_err', '3D renderer not ready for snapshot.', {
        variant: 'warning',
        force: true,
      });
      return;
    }

    try {
      ctx.gl.render(ctx.scene, ctx.camera);
      const dataUrl = ctx.gl.domElement.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = 'christmas-tree-ar-3d.png';
      link.click();
      notify(
        'snapshot_ok',
        'Saved 3D tree PNG (browser WebXR excludes camera feed).',
        { variant: 'info', durationMs: 4500, force: true }
      );
    } catch {
      notify('snapshot_err', 'Unable to capture snapshot on this device.', {
        variant: 'warning',
        force: true,
      });
    }
  }, [notify]);

  const handleExit = async () => {
    await endSessionSafely();
    onExitRef.current?.();
  };

  let statusLabel = isLoadingTree
    ? 'Preparing your Christmas tree...'
    : 'Tree preview active · Scanning for surface';
  if (placementMode === 'surface_placed') {
    statusLabel = 'Your tree is placed! 🎄';
  } else if (placementMode === 'manual_editing') {
    statusLabel = 'Manual placement · Drag to position tree';
  } else if (placementMode === 'manual_placed') {
    statusLabel = 'Manual preview placed';
  } else if (statusState === 'ready' && isSurfaceDetected) {
    statusLabel = 'Surface found — tap to place tree';
  } else if (statusState === 'tracking_lost') {
    statusLabel = 'Tracking paused — move phone slowly';
  } else if (statusState === 'interrupted') {
    statusLabel = 'AR session paused';
  } else if (statusState === 'error') {
    statusLabel = 'AR unavailable';
  }

  // Enable touch gesture backdrop whenever the tree is visible (preview, manual, or surface-anchored)
  const enableTouchGestures = Boolean(placedTree);

  const touchTapRef = useRef({ x: 0, y: 0, moved: false, multi: false });

  const onGestureTouchStart = (e) => {
    if (e.touches?.length === 1) {
      touchTapRef.current = {
        x: e.touches[0].clientX,
        y: e.touches[0].clientY,
        moved: false,
        multi: false,
      };
    } else {
      touchTapRef.current.multi = true;
    }
    handleTouchStart(e);
  };

  const onGestureTouchMove = (e) => {
    if (e.touches?.length === 1 && !touchTapRef.current.moved) {
      const dx = e.touches[0].clientX - touchTapRef.current.x;
      const dy = e.touches[0].clientY - touchTapRef.current.y;
      if (Math.hypot(dx, dy) >= 6) touchTapRef.current.moved = true;
    }
    handleTouchMove(e, hitPoseRef.current);
  };

  const onGestureTouchEnd = () => {
    const wasTap = !touchTapRef.current.moved && !touchTapRef.current.multi;
    handleTouchEnd();
    if (wasTap && placementMode === 'preview') {
      handleAnchorToSurface();
    }
  };

  const overlayUI = (
    <>
      {enableTouchGestures && (
        <div
          className="pointer-events-auto fixed inset-0 z-10 touch-none"
          onTouchStart={onGestureTouchStart}
          onTouchMove={onGestureTouchMove}
          onTouchEnd={onGestureTouchEnd}
          onTouchCancel={handleTouchEnd}
        />
      )}
      <ARControls
        isPlaced={Boolean(placedTree)}
        placementMode={placementMode}
        isSurfaceDetected={isSurfaceDetected}
        transformMode={transformMode}
        onChangeMode={setTransformMode}
        onEnterManualPlacement={handleEnterManual}
        onConfirmManualPlacement={handleConfirmManual}
        onAnchorToSurface={handleAnchorToSurface}
        onResetPosition={() => resetPosition(hitPoseRef.current)}
        onResetRotation={resetRotation}
        onResetScale={resetScale}
        onRemoveTree={removeTree}
        onCaptureSnapshot={handleCaptureSnapshot}
        onExitAR={handleExit}
        statusMessage={statusLabel}
        notification={notification}
        onDismissNotification={dismissNotification}
        errorMessage={errorMessage}
        heightMeters={placedTree?.heightMeters || baseHeightMeters}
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
          placementMode={placementMode}
          liveTransformRef={liveTransformRef}
          hitPoseRef={hitPoseRef}
          initHitTest={initHitTest}
          updateHitTest={updateHitTest}
          cancelHitTest={cancelHitTest}
          onInitCameraPreview={initCameraPreview}
          onTrackingChange={handleTrackingChange}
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
