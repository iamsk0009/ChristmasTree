import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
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
  onDiagnosticsUpdate,
  modelLoadMs,
}) {
  const { gl, scene, camera } = useThree();
  const lastValidRef = useRef(null);
  const placedGroupRef = useRef(null);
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

      <ARPlacementReticle hitPoseRef={hitPoseRef} visible={!placedTree} />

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
  const noticeTimerRef = useRef(null);
  const onExitRef = useRef(onExit);

  useEffect(() => {
    onExitRef.current = onExit;
  }, [onExit]);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) {
        window.clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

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
  const [errorMessage, setErrorMessage] = useState(null);
  const [snapshotNotice, setSnapshotNotice] = useState(null);
  const [diagnostics, setDiagnostics] = useState(null);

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

  // Load optimized AR GLB (~2.01 MiB, 146k tris) and assemble customized tree once
  useEffect(() => {
    let cancelled = false;
    let builtGroup = null;

    const loadTree = async () => {
      setIsLoadingTree(true);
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

  const showTransientNotice = useCallback((msg, durationMs = 2800) => {
    setSnapshotNotice(msg);
    if (noticeTimerRef.current) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setSnapshotNotice(null);
    }, durationMs);
  }, []);

  // Single unified tap-to-place handler via WebXR 'select'
  useEffect(() => {
    if (!xrSession) return undefined;
    const onSelect = () => {
      if (placedTree) return;
      if (isLoadingTree || !customTreeGroup) {
        showTransientNotice('Preparing your Christmas tree — please wait a moment...');
        return;
      }
      if (!hitPoseRef.current?.valid) {
        showTransientNotice(
          'No floor surface detected yet — move your phone slowly toward a well-lit floor.'
        );
        return;
      }
      setSnapshotNotice(null);
      placeAtPose(hitPoseRef.current);
    };
    xrSession.addEventListener('select', onSelect);
    return () => xrSession.removeEventListener('select', onSelect);
  }, [
    xrSession,
    placedTree,
    isLoadingTree,
    customTreeGroup,
    hitPoseRef,
    placeAtPose,
    showTransientNotice,
  ]);

  const handleTrackingChange = useCallback((isValid) => {
    setStatusState((prev) => {
      if (prev === 'error' || prev === 'interrupted') return prev;
      if (isValid) return 'ready';
      return prev === 'ready' ? 'tracking_lost' : prev;
    });
  }, []);

  const handleExposeRenderer = useCallback((r) => {
    rendererRef.current = r;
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
        'Saved 3D tree PNG. Browser WebXR does not include the camera passthrough in canvas.toDataURL() — use Power + Volume Down for a full room photo.'
      );
      window.setTimeout(() => setSnapshotNotice(null), 5500);
    } catch {
      setSnapshotNotice('Unable to capture snapshot on this device.');
    }
  }, []);

  const handleExit = async () => {
    await endSessionSafely();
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

  const overlayUI = (
    <>
      {placedTree && (
        <div
          className="pointer-events-auto fixed inset-0 z-10 touch-none"
          onTouchStart={handleTouchStart}
          onTouchMove={(e) => handleTouchMove(e, hitPoseRef.current)}
          onTouchEnd={handleTouchEnd}
          onTouchCancel={handleTouchEnd}
        />
      )}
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
          liveTransformRef={liveTransformRef}
          hitPoseRef={hitPoseRef}
          initHitTest={initHitTest}
          updateHitTest={updateHitTest}
          cancelHitTest={cancelHitTest}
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
