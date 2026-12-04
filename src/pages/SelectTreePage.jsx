import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import gsap from 'gsap';
import { ArrowLeft, TreePine } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import {
  selectSelectedThemeId,
  selectSelectedTreeId,
  selectThemePreset,
  selectTreePreset,
  setActiveSection,
  setActiveStep,
} from '../features/configurator/configuratorSlice';
import {
  TREE_STYLE_PRESETS,
  applyTreeStylePreset,
  resetTreeAll,
} from '../features/tree/treeSlice';
import { resetOrnamentsAll } from '../features/ornaments/ornamentSlice';
import { resetTopperAll } from '../features/topper/topperSlice';
import { setEnvironmentPreset } from '../features/environment/environmentSlice';
import { selectCurrentUser } from '../features/auth/authSlice';
import {
  createCloudPersonalTree,
  setCloudSaveLocalOnly,
} from '../features/personalTrees/personalTreesSlice';
import { isFirebaseConfigured } from '../services/firebase/firebase';
import { THEME_OPTIONS, TREE_OPTIONS } from '../data/selectionCatalog';
import TreeSelectionGrid from '../components/selection/TreeSelectionGrid';
import ThemeSelectionGrid from '../components/selection/ThemeSelectionGrid';
import SelectedTreePreview from '../components/selection/SelectedTreePreview';

export default function SelectTreePage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const panelRef = useRef(null);

  const selectedTreeId = useAppSelector(selectSelectedTreeId);
  const selectedThemeId = useAppSelector(selectSelectedThemeId);
  const authUser = useAppSelector(selectCurrentUser);
  const [validationMsg, setValidationMsg] = useState('');
  const [isCreatingCloud, setIsCreatingCloud] = useState(false);
  const pendingCloudIdRef = useRef(null);

  const selectedTree = useMemo(
    () => TREE_OPTIONS.find((t) => t.id === selectedTreeId) || TREE_OPTIONS[0],
    [selectedTreeId]
  );

  const selectedTheme = useMemo(
    () =>
      THEME_OPTIONS.find((t) => t.id === selectedThemeId) || THEME_OPTIONS[0],
    [selectedThemeId]
  );

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    if (prefersReducedMotion || !panelRef.current) return undefined;

    const ctx = gsap.context(() => {
      gsap.from('.reveal-block', {
        y: 14,
        opacity: 0,
        duration: 0.55,
        stagger: 0.08,
        ease: 'power2.out',
      });
    }, panelRef);

    return () => ctx.revert();
  }, []);

  const handleSelectTree = (tree) => {
    setValidationMsg('');
    dispatch(
      selectTreePreset({
        id: tree.id,
        name: tree.name,
        preview: tree.previewImage,
      })
    );
  };

  const handleSelectTheme = (theme) => {
    setValidationMsg('');
    dispatch(
      selectThemePreset({
        id: theme.id,
        name: theme.name,
        colors: theme.colors,
      })
    );
  };

  const handleContinue = async () => {
    if (isCreatingCloud) return;
    if (!selectedTree || !selectedTheme) {
      setValidationMsg('Please select both a Christmas tree and a theme.');
      return;
    }

    dispatch(resetOrnamentsAll());
    dispatch(resetTopperAll());
    dispatch(resetTreeAll());
    dispatch(applyTreeStylePreset(selectedTree.id));
    dispatch(setEnvironmentPreset(selectedTheme.id));
    dispatch(setActiveSection('tree'));
    dispatch(setActiveStep(1));

    const stylePreset =
      TREE_STYLE_PRESETS[selectedTree.id] || TREE_STYLE_PRESETS['classic-tree'];
    const freshTreePayload = {
      type: 'classic',
      styleId: selectedTree.id,
      color: stylePreset.color,
      colorModified: Boolean(stylePreset.colorModified),
      trunkColor: stylePreset.trunkColor,
      trunkColorModified: Boolean(stylePreset.trunkColorModified),
      scale: 1,
      widthScale: stylePreset.widthScale ?? 1,
      frostAmount: stylePreset.frostAmount ?? 0,
      branchDensity: 1,
      showTrunk: true,
      rotationY: 0,
    };
    const freshOrnamentsPayload = {
      items: [],
      lights: {
        enabled: false,
        style: 'warm-white',
        customColor: '#FFF3D6',
        useCustomColor: false,
        brightness: 1.0,
        glowIntensity: 1.35,
        density: 0.75,
      },
    };
    const freshTopperPayload = {
      type: 'none',
      color: '#FACC15',
      colorModified: false,
      scale: 1,
      rotationY: 0,
      glowIntensity: 1.2,
    };
    const freshEnvPayload = {
      preset: selectedTheme.id,
      snowfallEnabled: false,
    };

    const canCreateCloud = Boolean(
      isFirebaseConfigured &&
        authUser?.id &&
        authUser?.emailVerified &&
        !authUser?.isPreviewSession
    );

    if (canCreateCloud) {
      if (!pendingCloudIdRef.current) {
        pendingCloudIdRef.current = `personal_${authUser.id.slice(0, 8)}_${Date.now().toString(36)}`;
      }
      setIsCreatingCloud(true);
      try {
        const created = await dispatch(
          createCloudPersonalTree({
            id: pendingCloudIdRef.current,
            uid: authUser.id,
            ownerName: authUser.name,
            treeName: selectedTree.name,
            tree: freshTreePayload,
            ornaments: freshOrnamentsPayload,
            topper: freshTopperPayload,
            environment: freshEnvPayload,
          })
        ).unwrap();
        pendingCloudIdRef.current = null;
        setIsCreatingCloud(false);
        navigate(`/create?treeId=${encodeURIComponent(created.id)}`, {
          state: { treeCreatedToast: true },
        });
        return;
      } catch (err) {
        dispatch(setCloudSaveLocalOnly(err));
        setIsCreatingCloud(false);
      }
    }

    navigate('/create', { state: { treeCreatedToast: true } });
  };

  return (
    <div className="relative flex min-h-screen w-full flex-col overflow-x-hidden bg-[#031214] text-[#F7F3E9]">
      {/* Subtle midnight-emerald ambient glow */}
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top,rgba(23,107,56,0.22),transparent_60%)]" />

      {/* Compact Top Header */}
      <header className="relative z-30 border-b border-[#D6AD43]/15 bg-[#041816]/85 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#D6AD43]/35 bg-[#0B291F]">
              <TreePine className="h-4 w-4 text-[#D6AD43]" />
            </div>
            <span className="font-editorial text-lg font-semibold tracking-wide text-[#F7F3E9]">
              ChristmasTree
            </span>
          </Link>

          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F7F3E9]/70 transition-colors hover:text-[#D6AD43]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back</span>
          </Link>
        </div>
      </header>

      {/* Centered Compact Configurator Panel */}
      <main
        ref={panelRef}
        className="relative z-10 mx-auto flex w-full max-w-[940px] flex-1 flex-col justify-center px-4 py-4 sm:px-6 sm:py-6"
      >
        {/* Outer gold-bordered configurator container */}
        <div className="overflow-hidden rounded-3xl border border-[#D6AD43]/35 bg-[#041816]/90 p-4 shadow-[0_24px_70px_rgba(0,0,0,0.65)] backdrop-blur-2xl sm:p-6">
          <div className="mb-4 flex items-center justify-between border-b border-[#F7F3E9]/10 pb-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#D6AD43] font-mono text-xs font-bold text-[#071C16]">
                01
              </span>
              <h1 className="font-editorial text-xl font-semibold text-[#F7F3E9] sm:text-2xl">
                Create Your Tree
              </h1>
            </div>
            <span className="text-[10px] font-medium tracking-[0.18em] uppercase text-[#D6AD43]/80">
              Tree &amp; Theme
            </span>
          </div>

          <div className="space-y-5">
            {/* Section 01: Choose Your Tree (3-card carousel) */}
            <TreeSelectionGrid
              selectedTreeId={selectedTree.id}
              onSelectTree={handleSelectTree}
            />

            {/* Section 02: Choose a Theme (4 compact cards) */}
            <ThemeSelectionGrid
              selectedThemeId={selectedTheme.id}
              onSelectTheme={handleSelectTheme}
            />
          </div>

          {/* Compact Selected Preview & Continue */}
          <SelectedTreePreview
            tree={selectedTree}
            theme={selectedTheme}
            validationMsg={validationMsg}
            onContinue={handleContinue}
          />
        </div>
      </main>
    </div>
  );
}
