import { Component, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Sparkles } from '@react-three/drei';
import ChristmasTree from './ChristmasTree';
import SnowContactGround from './SnowContactGround';
import christmasVillageBg from '../../assets/backgrounds/christmas-village-2.webp';
import { getAdaptiveGraphicsProfile } from '../../utils/mobileGraphicsSettings';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { selectEnvironmentPreset } from '../../features/environment/environmentSlice';
import {
  selectTreeRotation,
  setTreeRotation,
} from '../../features/tree/treeSlice';
import {
  beginHistoryTransaction,
  commitHistoryTransaction,
} from '../../features/history/personalHistory';
import {
  updateCloudSharedTreeConfig,
  updateSharedTreeConfig,
} from '../../features/savedTrees/savedTreesSlice';
import {
  selectCurrentUser,
  selectIsAuthenticated,
} from '../../features/auth/authSlice';
import { isFirebaseConfigured } from '../../services/firebase/firebase';
import { SIMULATED_CURRENT_USER } from '../../data/mockSharedTreesData';

const TWO_PI = Math.PI * 2;
const TREE_DRAG_SENSITIVITY = 0.0075;
const TREE_DRAG_DEADZONE_PX = 4;
const DEFAULT_CAMERA_POSITION = [0, 2.15, 6.45];
const DEFAULT_CAMERA_TARGET = [0, 1.68, 0];
const MOBILE_PORTRAIT_CAMERA_POSITION = [0, 2.0, 7.85];
const MOBILE_PORTRAIT_CAMERA_TARGET = [0, 1.56, 0];
const TREE_ZOOM_MIN = 0.5;
const TREE_ZOOM_MAX = 2.1;

function getResponsiveCameraConfig(width, height) {
  const safeHeight = Math.max(1, height || 1);
  const isMobilePortrait = width < 768 && width / safeHeight < 0.88;
  return isMobilePortrait
    ? {
        position: MOBILE_PORTRAIT_CAMERA_POSITION,
        target: MOBILE_PORTRAIT_CAMERA_TARGET,
        fov: 44,
      }
    : {
        position: DEFAULT_CAMERA_POSITION,
        target: DEFAULT_CAMERA_TARGET,
        fov: 40,
      };
}

const THEME_LIGHTING = {
  'classic-red': {
    ambientColor: '#ffd4c2',
    ambientIntensity: 0.64,
    hemiSky: '#ffa888',
    hemiGround: '#b8c8d8',
    hemiIntensity: 0.8,
    keyColor: '#ffe0b0',
    keyIntensity: 2.4,
    fillColor: '#e07a68',
    fillIntensity: 0.85,
    rimColor: '#ffccb8',
    rimIntensity: 1.55,
    imgFilter: 'brightness(0.96) contrast(1.06) saturate(1.18)',
    bgGlow:
      'radial-gradient(circle at 75% 55%, rgba(210, 48, 38, 0.30), transparent 55%), radial-gradient(circle at 20% 60%, rgba(214, 158, 46, 0.24), transparent 50%)',
    overlayClass: 'from-[#280808]/45 via-transparent to-[#1a0707]/55',
    snowParticles: false,
  },
  'winter-snow': {
    ambientColor: '#bfe0ff',
    ambientIntensity: 0.82,
    hemiSky: '#b5dcff',
    hemiGround: '#e2eef8',
    hemiIntensity: 0.95,
    keyColor: '#eef6ff',
    keyIntensity: 2.45,
    fillColor: '#7ebcf2',
    fillIntensity: 1.2,
    rimColor: '#d8f0ff',
    rimIntensity: 1.8,
    imgFilter: 'brightness(1.06) contrast(1.05) saturate(0.72) hue-rotate(12deg)',
    bgGlow:
      'radial-gradient(circle at 50% 22%, rgba(147, 197, 253, 0.34), transparent 60%)',
    overlayClass: 'from-[#0c2642]/50 via-[#123659]/22 to-[#07182b]/55',
    snowParticles: true,
  },
  'golden-glow': {
    ambientColor: '#f5d8a8',
    ambientIntensity: 0.7,
    hemiSky: '#ffd996',
    hemiGround: '#c4a87c',
    hemiIntensity: 0.85,
    keyColor: '#ffd47e',
    keyIntensity: 2.75,
    fillColor: '#e8b878',
    fillIntensity: 0.9,
    rimColor: '#ffe8b0',
    rimIntensity: 1.7,
    imgFilter:
      'brightness(1.05) contrast(1.06) sepia(0.38) saturate(1.42) hue-rotate(-8deg)',
    bgGlow:
      'radial-gradient(circle at 55% 45%, rgba(251, 191, 36, 0.32), transparent 60%)',
    overlayClass: 'from-[#2a1c06]/45 via-[#3d2808]/18 to-[#140e04]/50',
    snowParticles: false,
  },
  'candy-land': {
    ambientColor: '#d8c8ff',
    ambientIntensity: 0.72,
    hemiSky: '#ffb8df',
    hemiGround: '#9ed8ff',
    hemiIntensity: 0.88,
    keyColor: '#fff0e6',
    keyIntensity: 2.4,
    fillColor: '#98d2ff',
    fillIntensity: 1.1,
    rimColor: '#ffa8d8',
    rimIntensity: 1.65,
    imgFilter: 'brightness(1.06) contrast(1.1) saturate(1.48) hue-rotate(-26deg)',
    bgGlow:
      'radial-gradient(circle at 25% 35%, rgba(236, 72, 153, 0.34), transparent 52%), radial-gradient(circle at 80% 40%, rgba(56, 189, 248, 0.30), transparent 52%)',
    overlayClass: 'from-[#36103e]/42 via-[#151b3d]/22 to-[#180a24]/52',
    snowParticles: false,
  },
};

class ModelErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error) {
    this.props.onError?.(
      error?.message || 'Failed to load the 3D Christmas tree model.'
    );
  }

  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

function StudioInspectionLighting() {
  return (
    <>
      <ambientLight intensity={0.95} color="#fffdf9" />
      <hemisphereLight args={['#ffffff', '#b8b2a6', 0.95]} position={[0, 12, 0]} />
      <directionalLight
        position={[5, 8.5, 6.5]}
        intensity={1.55}
        color="#fffaf0"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-camera-near={1}
        shadow-camera-far={24}
        shadow-camera-left={-6}
        shadow-camera-right={6}
        shadow-camera-top={7.5}
        shadow-camera-bottom={-4}
      />
      <directionalLight position={[-6, 4.5, 4]} intensity={0.85} color="#f5f3ee" />
      <directionalLight position={[0, 3.5, -6]} intensity={0.7} color="#f2efe9" />
    </>
  );
}

function ThemeLighting({ preset, shadowMapSize = [1024, 1024], shadowsEnabled = true }) {
  const cfg = THEME_LIGHTING[preset] || THEME_LIGHTING['classic-red'];

  return (
    <>
      <ambientLight intensity={cfg.ambientIntensity} color={cfg.ambientColor} />
      <hemisphereLight
        args={[cfg.hemiSky, cfg.hemiGround, cfg.hemiIntensity]}
        position={[0, 12, 0]}
      />
      <directionalLight
        position={[5.5, 9, 6.5]}
        intensity={cfg.keyIntensity}
        color={cfg.keyColor}
        castShadow={shadowsEnabled}
        shadow-mapSize={shadowMapSize}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-camera-near={1}
        shadow-camera-far={24}
        shadow-camera-left={-6}
        shadow-camera-right={6}
        shadow-camera-top={7.5}
        shadow-camera-bottom={-4}
      />
      <directionalLight
        position={[-6, 5.5, 3]}
        intensity={cfg.fillIntensity}
        color={cfg.fillColor}
      />
      <spotLight
        position={[-1.5, 8.5, -7]}
        intensity={cfg.rimIntensity}
        color={cfg.rimColor}
        angle={0.6}
        penumbra={0.9}
        decay={1.5}
      />
    </>
  );
}

function CameraController({ controlsRef, cameraAction }) {
  const { camera, size } = useThree();
  const isMobilePortrait = size.width < 768 && size.width / Math.max(1, size.height) < 0.88;
  const lastModeRef = useRef(null);

  useEffect(() => {
    if (lastModeRef.current === isMobilePortrait) return;
    lastModeRef.current = isMobilePortrait;
    const cfg = getResponsiveCameraConfig(size.width, size.height);
    camera.position.set(...cfg.position);
    camera.fov = cfg.fov;
    camera.updateProjectionMatrix();
    if (controlsRef.current) {
      controlsRef.current.target.set(...cfg.target);
      controlsRef.current.update();
    }
  }, [camera, controlsRef, isMobilePortrait, size.width, size.height]);

  useEffect(() => {
    if (!cameraAction || !cameraAction.seq) return;
    if (cameraAction.type === 'reset' || cameraAction.type === 'front') {
      const cfg = getResponsiveCameraConfig(size.width, size.height);
      camera.position.set(...cfg.position);
      camera.fov = cfg.fov;
      camera.updateProjectionMatrix();
      if (controlsRef.current) {
        controlsRef.current.target.set(...cfg.target);
        controlsRef.current.update();
      }
    }
  }, [camera, controlsRef, cameraAction, size.width, size.height]);

  return null;
}

function ViewportCenterController({ rightPanelRef, rightPanelOpen }) {
  const { camera, gl, size } = useThree();

  useEffect(() => {
    const updateViewOffset = () => {
      const canvasRect = gl.domElement.getBoundingClientRect();
      const panelEl = rightPanelRef?.current;
      const panelRect = panelEl?.getBoundingClientRect();

      if (
        rightPanelOpen &&
        panelRect &&
        panelRect.width > 0 &&
        panelRect.height > 0 &&
        canvasRect.width > 0
      ) {
        const rightOccupied = Math.max(
          0,
          Math.min(canvasRect.width * 0.48, canvasRect.right - panelRect.left)
        );
        if (rightOccupied > 1) {
          camera.setViewOffset(
            size.width,
            size.height,
            rightOccupied / 2,
            0,
            size.width,
            size.height
          );
          camera.updateProjectionMatrix();
          return;
        }
      }

      camera.clearViewOffset();
      camera.updateProjectionMatrix();
    };

    updateViewOffset();

    if (typeof ResizeObserver === 'undefined') {
      return () => {
        camera.clearViewOffset();
        camera.updateProjectionMatrix();
      };
    }

    const observer = new ResizeObserver(updateViewOffset);
    observer.observe(gl.domElement);
    if (rightPanelRef?.current) {
      observer.observe(rightPanelRef.current);
    }

    return () => {
      observer.disconnect();
      camera.clearViewOffset();
      camera.updateProjectionMatrix();
    };
  }, [camera, gl, size.width, size.height, rightPanelRef, rightPanelOpen]);

  return null;
}

function RendererBridge({ onRendererReady }) {
  const { gl, scene, camera } = useThree();

  useEffect(() => {
    if (!onRendererReady) return undefined;
    onRendererReady(() => ({ gl, scene, camera }));
    return () => onRendererReady(null);
  }, [gl, scene, camera, onRendererReady]);

  return null;
}

/**
 * Monitors rolling frame time and steps down quality tier only after warmup
 * and 2 consecutive slow 60-frame windows (>50ms avg, ~20 FPS), preventing
 * premature downgrades from initial GLB shader compilation.
 */
function FramePerformanceAdapter({ currentTier, onStepDown }) {
  const accumRef = useRef({
    warmup: 45,
    time: 0,
    frames: 0,
    slowWindows: 0,
    stepped: false,
  });

  useEffect(() => {
    accumRef.current = {
      warmup: 45,
      time: 0,
      frames: 0,
      slowWindows: 0,
      stepped: false,
    };
  }, [currentTier]);

  useFrame((_, delta) => {
    const acc = accumRef.current;
    if (acc.stepped || currentTier === 'low') return;
    // Ignore tab-switch spikes > 250ms
    if (delta > 0.25) return;

    if (acc.warmup > 0) {
      acc.warmup -= 1;
      return;
    }

    acc.time += delta;
    acc.frames += 1;

    if (acc.frames >= 60) {
      const avgDelta = acc.time / acc.frames;
      acc.time = 0;
      acc.frames = 0;
      if (avgDelta > 0.05) {
        acc.slowWindows += 1;
        if (acc.slowWindows >= 2) {
          acc.stepped = true;
          onStepDown(currentTier === 'high' ? 'balanced' : 'low');
        }
      } else {
        acc.slowWindows = 0;
      }
    }
  });

  return null;
}

export default function ChristmasScene({
  onReady,
  onError,
  cameraAction,
  sharedTree = null,
  selectedSharedDecorationId = null,
  onSelectSharedDecoration = null,
  onOrnamentSelected = null,
  onPlaceSharedDecoration = null,
  onPlacementRejected = null,
  rightPanelRef = null,
  rightPanelOpen = false,
  studioInspection = false,
  readOnly = false,
  onReadOnlyRotate = null,
  onSelectWish = null,
  autoRotate = false,
  onRendererReady = null,
  placementArmed = false,
  dropPlacementRef = null,
}) {
  const dispatch = useAppDispatch();
  const activeUser = useAppSelector(selectCurrentUser);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const useCloudShared = Boolean(
    isFirebaseConfigured &&
      isAuthenticated &&
      activeUser?.id &&
      !activeUser?.isPreviewSession
  );
  const currentActorId =
    activeUser?.id || (!isFirebaseConfigured ? SIMULATED_CURRENT_USER.id : null);
  const controlsRef = useRef(null);
  const sceneContainerRef = useRef(null);
  const [graphicsTierOverride, setGraphicsTierOverride] = useState(null);
  const graphics = useMemo(
    () => getAdaptiveGraphicsProfile(graphicsTierOverride),
    [graphicsTierOverride]
  );
  const [isPageVisible, setIsPageVisible] = useState(() =>
    typeof document !== 'undefined' ? document.visibilityState !== 'hidden' : true
  );
  const [webglContextLost, setWebglContextLost] = useState(false);
  const [canvasMountKey, setCanvasMountKey] = useState(0);
  const webglCleanupRef = useRef(null);
  const [isDraggingOrnament, setIsDraggingOrnament] = useState(false);
  const [isDraggingTree, setIsDraggingTree] = useState(false);
  const [treeViewZoom, setTreeViewZoom] = useState(1);
  const treeViewZoomRef = useRef(1);
  const isDraggingOrnamentRef = useRef(false);
  const zoomPointerPositionsRef = useRef(new Map());
  const pinchZoomRef = useRef(null);
  const zoomScope = sharedTree?.id || sharedTree?.sharedTreeId || 'personal';

  const applyTreeViewZoom = useCallback((nextZoom) => {
    const zoom = Math.max(TREE_ZOOM_MIN, Math.min(TREE_ZOOM_MAX, nextZoom));
    treeViewZoomRef.current = zoom;
    setTreeViewZoom(zoom);
  }, []);

  useEffect(() => {
    const container = sceneContainerRef.current;
    if (!container) return undefined;

    const handleTreeZoomWheel = (e) => {
      if (isDraggingOrnamentRef.current || !Number.isFinite(e.deltaY) || e.deltaY === 0) {
        return;
      }
      if (e.cancelable) {
        e.preventDefault();
      }
      const delta =
        e.deltaY *
        (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? window.innerHeight : 1);
      applyTreeViewZoom(
        treeViewZoomRef.current * Math.pow(0.95, (delta * 0.85) / 100)
      );
    };

    container.addEventListener('wheel', handleTreeZoomWheel, { passive: false });
    return () => {
      container.removeEventListener('wheel', handleTreeZoomWheel);
    };
  }, [applyTreeViewZoom]);

  useEffect(() => {
    treeViewZoomRef.current = 1;
    setTreeViewZoom(1);
    pinchZoomRef.current = null;
    zoomPointerPositionsRef.current.clear();
  }, [zoomScope]);

  useEffect(() => {
    const onVisibilityChange = () => {
      setIsPageVisible(document.visibilityState !== 'hidden');
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      webglCleanupRef.current?.();
      webglCleanupRef.current = null;
    };
  }, []);
  const isDraggingTreeRef = useRef(false);
  const autoRotateResumeAtRef = useRef(0);
  const treeDragRef = useRef(null);
  const activePointersRef = useRef(new Set());
  const reduxPreset = useAppSelector(selectEnvironmentPreset);
  const reduxRotationY = useAppSelector(selectTreeRotation);
  const preset = sharedTree?.themeId || reduxPreset;
  const activeRotationY = sharedTree
    ? (sharedTree.treeConfiguration?.rotationY ?? 0)
    : reduxRotationY;
  const rotationRef = useRef(activeRotationY);
  const canRotateShared =
    !sharedTree ||
    !readOnly ||
    Boolean(currentActorId && sharedTree.ownerId === currentActorId) ||
    Boolean(onReadOnlyRotate);
  const onReadOnlyRotateRef = useRef(onReadOnlyRotate);
  useEffect(() => {
    onReadOnlyRotateRef.current = onReadOnlyRotate;
  }, [onReadOnlyRotate]);
  const latestCommitContextRef = useRef({
    currentActorId,
    sharedOwnerId: sharedTree?.ownerId || null,
    useCloudShared,
  });
  useEffect(() => {
    latestCommitContextRef.current = {
      currentActorId,
      sharedOwnerId: sharedTree?.ownerId || null,
      useCloudShared,
    };
  }, [currentActorId, sharedTree?.ownerId, useCloudShared]);
  const themeCfg = THEME_LIGHTING[preset] || THEME_LIGHTING['classic-red'];

  useEffect(() => {
    isDraggingOrnamentRef.current = isDraggingOrnament;
    if (!isDraggingOrnament && typeof document !== 'undefined') {
      document.body.style.cursor = '';
    }
  }, [isDraggingOrnament]);

  useEffect(() => {
    if (!isDraggingTreeRef.current) {
      rotationRef.current = activeRotationY;
    }
  }, [activeRotationY]);

  const handleFrontRotationSettled = (targetRot) => {
    rotationRef.current = targetRot;
    if (readOnly && onReadOnlyRotateRef.current) {
      onReadOnlyRotateRef.current(targetRot);
      return;
    }
    const {
      currentActorId: actorId,
      sharedOwnerId,
      useCloudShared: cloudShared,
    } = latestCommitContextRef.current;
    if (sharedTree) {
      if (sharedTree.id && actorId && sharedOwnerId === actorId) {
        const payload = {
          sharedTreeId: sharedTree.id,
          actorId,
          treeConfiguration: {
            ...(sharedTree.treeConfiguration || {}),
            rotationY: targetRot,
          },
        };
        if (cloudShared) {
          dispatch(updateCloudSharedTreeConfig(payload));
        } else {
          dispatch(updateSharedTreeConfig(payload));
        }
      }
    } else {
      dispatch(setTreeRotation(targetRot));
    }
  };

  useEffect(() => {
    const commitRotation = (drag) => {
      if (!drag || !drag.hasMoved) return;
      const nextRot = drag.currentRotation;
      const {
        currentActorId: actorId,
        sharedOwnerId,
        useCloudShared: cloudShared,
      } = latestCommitContextRef.current;
      if (drag.isReadOnlyVisitor) {
        onReadOnlyRotateRef.current?.(nextRot);
      } else if (drag.isShared) {
        if (drag.sharedTreeId && actorId && sharedOwnerId === actorId) {
          const payload = {
            sharedTreeId: drag.sharedTreeId,
            actorId,
            treeConfiguration: {
              ...(drag.sharedTreeConfig || {}),
              rotationY: nextRot,
            },
          };
          if (cloudShared) {
            dispatch(updateCloudSharedTreeConfig(payload));
          } else {
            dispatch(updateSharedTreeConfig(payload));
          }
        }
      } else {
        dispatch(setTreeRotation(nextRot));
        dispatch(commitHistoryTransaction());
      }
    };

    const handlePointerEnd = (e) => {
      zoomPointerPositionsRef.current.delete(e.pointerId);
      if (zoomPointerPositionsRef.current.size < 2) {
        pinchZoomRef.current = null;
      }
      activePointersRef.current.delete(e.pointerId);
      const drag = treeDragRef.current;
      if (!drag || e.pointerId !== drag.pointerId) return;
      isDraggingTreeRef.current = false;
      setIsDraggingTree(false);
      if (drag.hasMoved) {
        autoRotateResumeAtRef.current = performance.now() + 1500;
      }
      commitRotation(drag);
      treeDragRef.current = null;
    };

    const handlePointerMove = (e) => {
      const zoomPointer = zoomPointerPositionsRef.current.get(e.pointerId);
      if (zoomPointer) {
        zoomPointer.x = e.clientX;
        zoomPointer.y = e.clientY;
        const pinch = pinchZoomRef.current;
        if (pinch && zoomPointerPositionsRef.current.size >= 2) {
          const [first, second] = [...zoomPointerPositionsRef.current.values()];
          const distance = Math.hypot(first.x - second.x, first.y - second.y);
          if (pinch.distance > 0) {
            applyTreeViewZoom(pinch.zoom * (distance / pinch.distance));
          }
          return;
        }
      }

      const drag = treeDragRef.current;
      if (!drag || e.pointerId !== drag.pointerId) return;

      if (e.pointerType === 'mouse' && e.buttons === 0) {
        handlePointerEnd(e);
        return;
      }

      if (isDraggingOrnamentRef.current) {
        if (drag.hasMoved && !drag.isShared) {
          dispatch(commitHistoryTransaction());
        }
        isDraggingTreeRef.current = false;
        setIsDraggingTree(false);
        treeDragRef.current = null;
        return;
      }

      const totalDx = e.clientX - drag.startX;
      if (!drag.hasMoved) {
        if (Math.abs(totalDx) < TREE_DRAG_DEADZONE_PX) return;
        drag.hasMoved = true;
        isDraggingTreeRef.current = true;
        setIsDraggingTree(true);
        drag.lastX = e.clientX;
        if (!drag.isShared) {
          dispatch(beginHistoryTransaction());
        }
        return;
      }

      const dx = e.clientX - drag.lastX;
      if (dx === 0) return;
      drag.lastX = e.clientX;

      const nextRot =
        (((drag.currentRotation + dx * TREE_DRAG_SENSITIVITY) % TWO_PI) +
          TWO_PI) %
        TWO_PI;
      drag.currentRotation = nextRot;
      // Update ref directly during drag so 3D pivot rotates at 60fps with zero React re-renders
      rotationRef.current = nextRot;
    };

    const handleWindowBlur = () => {
      activePointersRef.current.clear();
      zoomPointerPositionsRef.current.clear();
      pinchZoomRef.current = null;
      isDraggingTreeRef.current = false;
      if (treeDragRef.current) {
        commitRotation(treeDragRef.current);
        treeDragRef.current = null;
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerEnd);
    window.addEventListener('pointercancel', handlePointerEnd);
    window.addEventListener('blur', handleWindowBlur);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerEnd);
      window.removeEventListener('pointercancel', handlePointerEnd);
      window.removeEventListener('blur', handleWindowBlur);
      isDraggingTreeRef.current = false;
      zoomPointerPositionsRef.current.clear();
      pinchZoomRef.current = null;
      if (treeDragRef.current?.hasMoved && !treeDragRef.current.isShared) {
        dispatch(commitHistoryTransaction());
      }
      treeDragRef.current = null;
      activePointersRef.current.clear();
    };
  }, [applyTreeViewZoom, dispatch]);

  const handleCanvasPointerDown = (e) => {
    if (e.pointerType === 'touch') {
      zoomPointerPositionsRef.current.set(e.pointerId, {
        x: e.clientX,
        y: e.clientY,
      });
      if (zoomPointerPositionsRef.current.size >= 2) {
        const [first, second] = [...zoomPointerPositionsRef.current.values()];
        pinchZoomRef.current = {
          distance: Math.hypot(first.x - second.x, first.y - second.y),
          zoom: treeViewZoomRef.current,
        };
      }
    }
    if (e.pointerType === 'mouse') {
      activePointersRef.current.clear();
      if (e.button !== 0) return;
    }
    activePointersRef.current.add(e.pointerId);
    if (activePointersRef.current.size > 1) {
      if (treeDragRef.current?.hasMoved && !treeDragRef.current.isShared) {
        dispatch(commitHistoryTransaction());
      }
      isDraggingTreeRef.current = false;
      treeDragRef.current = null;
      return;
    }
    const isVisitorRotate = readOnly && Boolean(onReadOnlyRotateRef.current);
    if ((readOnly && !isVisitorRotate) || isDraggingOrnamentRef.current || !canRotateShared) return;

    treeDragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      lastX: e.clientX,
      currentRotation: rotationRef.current,
      hasMoved: false,
      isReadOnlyVisitor: isVisitorRotate,
      isShared: Boolean(sharedTree),
      sharedTreeId: sharedTree?.id || null,
      sharedTreeConfig: sharedTree?.treeConfiguration || null,
    };
  };

  const isVisitorRotate = Boolean(readOnly && onReadOnlyRotate);
  const canRotateScene = Boolean(!readOnly || isVisitorRotate);
  const sceneCursorClass = placementArmed
    ? 'cursor-crosshair'
    : isDraggingOrnament || isDraggingTree
      ? 'cursor-grabbing'
      : canRotateScene
        ? 'cursor-grab'
        : 'cursor-default';

  return (
    <div
      ref={sceneContainerRef}
      className={`relative h-full w-full overflow-hidden ${sceneCursorClass} ${
        studioInspection ? 'bg-[#D9D5CC]' : 'bg-[#061522]'
      }`}
    >
      {studioInspection ? (
        <div className="pointer-events-none absolute inset-0 bg-[#D9D5CC]" />
      ) : (
        <>
          {/* Stationary snowy Alpine village background with theme color grading */}
          <img
            src={christmasVillageBg}
            alt="Snowy Alpine Christmas village"
            decoding="async"
            fetchPriority="low"
            style={{ filter: themeCfg.imgFilter }}
            className="pointer-events-none absolute inset-0 h-full w-full select-none object-cover object-center transition-all duration-700"
            draggable={false}
          />

          {/* Theme atmosphere radial glow & gradient */}
          <div
            style={{ backgroundImage: themeCfg.bgGlow }}
            className="pointer-events-none absolute inset-0 transition-opacity duration-700"
          />
          <div
            className={`pointer-events-none absolute inset-0 bg-gradient-to-b transition-colors duration-700 ${themeCfg.overlayClass}`}
          />
        </>
      )}

      {/* Interactive 3D tree layer */}
      <Canvas
        key={canvasMountKey}
        frameloop={isPageVisible ? 'always' : 'demand'}
        shadows={graphics.shadows}
        dpr={graphics.dpr}
        camera={{ position: DEFAULT_CAMERA_POSITION, fov: 40, near: 0.1, far: 100 }}
        gl={{ alpha: true, antialias: graphics.antialias, powerPreference: 'high-performance' }}
        onCreated={({ gl }) => {
          webglCleanupRef.current?.();
          const domElement = gl.domElement;
          const handleContextLost = (e) => {
            e.preventDefault();
            setWebglContextLost(true);
          };
          const handleContextRestored = () => {
            setWebglContextLost(false);
          };
          domElement.addEventListener('webglcontextlost', handleContextLost, false);
          domElement.addEventListener('webglcontextrestored', handleContextRestored, false);
          webglCleanupRef.current = () => {
            domElement.removeEventListener('webglcontextlost', handleContextLost, false);
            domElement.removeEventListener('webglcontextrestored', handleContextRestored, false);
          };
        }}
        onPointerDown={handleCanvasPointerDown}
        style={{ touchAction: 'none' }}
        className="relative z-10"
      >
        {studioInspection ? (
          <StudioInspectionLighting />
        ) : (
          <ThemeLighting
            preset={preset}
            shadowMapSize={graphics.shadowMapSize}
            shadowsEnabled={Boolean(graphics.shadows)}
          />
        )}
        <CameraController
          controlsRef={controlsRef}
          cameraAction={cameraAction}
        />
        <ViewportCenterController
          rightPanelRef={rightPanelRef}
          rightPanelOpen={rightPanelOpen}
        />
        <RendererBridge onRendererReady={onRendererReady} />
        <FramePerformanceAdapter
          currentTier={graphics.id}
          onStepDown={setGraphicsTierOverride}
        />

        <ModelErrorBoundary onError={onError}>
          <Suspense fallback={null}>
            <ChristmasTree
              onLoaded={onReady}
              viewZoomScale={treeViewZoom}
              sharedTree={sharedTree}
              selectedSharedDecorationId={selectedSharedDecorationId}
              onSelectSharedDecoration={onSelectSharedDecoration}
              onOrnamentSelected={onOrnamentSelected}
              onPlaceSharedDecoration={onPlaceSharedDecoration}
              onPlacementRejected={onPlacementRejected}
              onDraggingChange={setIsDraggingOrnament}
              onSelectWish={onSelectWish}
              liveRotationRef={rotationRef}
              autoRotate={autoRotate}
              isDraggingTreeRef={isDraggingTreeRef}
              autoRotateResumeAtRef={autoRotateResumeAtRef}
              onRotationSettled={handleFrontRotationSettled}
              cameraAction={cameraAction}
              readOnly={readOnly}
              dropPlacementRef={dropPlacementRef}
            />
          </Suspense>
        </ModelErrorBoundary>

        {!studioInspection && themeCfg.snowParticles && (
          <Sparkles
            count={graphics.sparklesCount}
            scale={[9, 6, 9]}
            position={[0, 2.6, 0]}
            size={1.6}
            speed={0.25}
            opacity={0.45}
            color="#e0f2fe"
            raycast={() => null}
          />
        )}

        <SnowContactGround studioInspection={studioInspection} />

        <OrbitControls
          ref={controlsRef}
          makeDefault
          enabled={!isDraggingOrnament}
          enableRotate={false}
          enablePan={false}
          enableZoom={false}
          zoomSpeed={0.85}
          enableDamping
          dampingFactor={0.06}
          target={DEFAULT_CAMERA_TARGET}
          minDistance={3.0}
          maxDistance={12.0}
          minPolarAngle={0.22}
          maxPolarAngle={Math.PI / 2 - 0.05}
        />
      </Canvas>

      {webglContextLost && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#041410]/85 px-5 backdrop-blur-md">
          <div className="max-w-xs rounded-2xl border border-[#D6AD43]/40 bg-[#071C16]/95 p-5 text-center shadow-2xl">
            <p className="font-editorial text-lg font-semibold text-[#F5D78E]">
              Restoring 3D Tree View
            </p>
            <p className="mt-1.5 text-xs text-[#F7F3E9]/80">
              Your browser paused WebGL graphics while in the background. Tap below if it does not resume automatically.
            </p>
            <button
              type="button"
              onClick={() => {
                setWebglContextLost(false);
                setCanvasMountKey((k) => k + 1);
              }}
              className="mt-4 inline-flex items-center justify-center rounded-full border border-[#D6AD43]/60 bg-[#0B3B2B] px-4 py-2 text-xs font-semibold text-[#F7F3E9] transition-colors hover:border-[#D6AD43] hover:bg-[#114D39]"
            >
              Reload 3D View
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
