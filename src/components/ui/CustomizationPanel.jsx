import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ChevronDown, ChevronRight, Sparkles, Users } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { selectActiveSection } from '../../features/configurator/configuratorSlice';
import {
  removeCloudTreeMember,
  revokeCloudInvitation,
  revokeInvitation,
  selectPendingInvitations,
} from '../../features/savedTrees/savedTreesSlice';
import {
  selectCurrentUser,
  selectIsAuthenticated,
} from '../../features/auth/authSlice';
import { isFirebaseConfigured } from '../../services/firebase/firebase';
import { SIMULATED_CURRENT_USER } from '../../data/mockSharedTreesData';
import SharedGroupMembers from '../shared/SharedGroupMembers';
import CreateTreePanel from './panels/CreateTreePanel';
import ThemePanel from './panels/ThemePanel';
import DecoratePanel from './panels/DecoratePanel';
import GiftsPanel from './panels/GiftsPanel';
import LightsPanel from './panels/LightsPanel';
import TopperPanel from './panels/TopperPanel';
import WishesPanel from './panels/WishesPanel';

const FUTURE_INFO = {
  wishes: {
    title: 'Holiday Wishes',
    desc: 'Friend wish messages and ornament notes arrive in a later phase.',
  },
};

function FuturePhasePanel({ sectionId, onCollapse }) {
  const info = FUTURE_INFO[sectionId] || FUTURE_INFO.wishes;
  return (
    <div className="p-5">
      <div className="mb-4 flex items-center justify-between border-b border-[#F7F3E9]/8 pb-3">
        <h2 className="font-editorial text-xl font-semibold text-[#F7F3E9]">
          {info.title}
        </h2>
        {onCollapse && (
          <button
            type="button"
            onClick={onCollapse}
            aria-label="Collapse panel"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-[#8BA399] hover:bg-white/5 hover:text-[#F7F3E9]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="flex flex-col items-center rounded-2xl border border-[#D6AD43]/20 bg-[#051816]/80 p-6 text-center">
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-[#D6AD43]/30 bg-[#0B291F]">
          <Sparkles className="h-5 w-5 text-[#D6AD43]" />
        </div>
        <p className="text-xs leading-relaxed text-[#F7F3E9]/70">
          {info.desc}
        </p>
        <span className="mt-4 rounded-full border border-[#D6AD43]/30 bg-[#D6AD43]/10 px-3 py-0.5 text-[9.5px] font-semibold tracking-[0.16em] uppercase text-[#D6AD43]">
          Phase 05+
        </span>
      </div>
    </div>
  );
}

export default function CustomizationPanel({
  onCollapse,
  sharedTree = null,
  selectedSharedDecorationId = null,
  onSelectSharedDecoration = null,
  onOpenShare = null,
  isMobileCompact = false,
  onExpandMobile = null,
}) {
  const dispatch = useAppDispatch();
  const activeSection = useAppSelector(selectActiveSection);
  const pendingInvitations = useAppSelector(selectPendingInvitations);
  const [membersOpen, setMembersOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const panelRef = useRef(null);
  const prevSectionRef = useRef(activeSection);

  useEffect(() => {
    if (prevSectionRef.current === activeSection || !panelRef.current) {
      prevSectionRef.current = activeSection;
      return;
    }
    prevSectionRef.current = activeSection;

    gsap.fromTo(
      panelRef.current,
      { opacity: 0, y: 8 },
      { opacity: 1, y: 0, duration: 0.25, ease: 'power2.out' }
    );
  }, [activeSection]);

  const activeUser = useAppSelector(selectCurrentUser);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const useCloudShared = Boolean(
    isFirebaseConfigured &&
      isAuthenticated &&
      activeUser?.id &&
      !activeUser?.isPreviewSession
  );
  const actorId =
    activeUser?.id || (!isFirebaseConfigured ? SIMULATED_CURRENT_USER.id : null);

  const renderPanel = () => {
    if (activeSection === 'tree') {
      return (
        <CreateTreePanel
          onCollapse={onCollapse}
          sharedTree={sharedTree}
          isMobileCompact={isMobileCompact}
          onExpandMobile={onExpandMobile}
        />
      );
    }
    if (activeSection === 'themes' || activeSection === 'environment') {
      return <ThemePanel onCollapse={onCollapse} sharedTree={sharedTree} />;
    }
    if (activeSection === 'decorate') {
      return (
        <DecoratePanel
          onCollapse={onCollapse}
          sharedTree={sharedTree}
          selectedSharedDecorationId={selectedSharedDecorationId}
          onSelectSharedDecoration={onSelectSharedDecoration}
        />
      );
    }
    if (activeSection === 'gifts' || activeSection === 'ornaments') {
      return (
        <GiftsPanel
          onCollapse={onCollapse}
          sharedTree={sharedTree}
          selectedSharedDecorationId={selectedSharedDecorationId}
          onSelectSharedDecoration={onSelectSharedDecoration}
        />
      );
    }
    if (activeSection === 'lights') {
      return <LightsPanel onCollapse={onCollapse} sharedTree={sharedTree} />;
    }
    if (activeSection === 'topper') {
      return <TopperPanel onCollapse={onCollapse} sharedTree={sharedTree} />;
    }
    if (activeSection === 'wishes') {
      return (
        <WishesPanel
          onCollapse={onCollapse}
          sharedTree={sharedTree}
          onOpenShare={onOpenShare}
        />
      );
    }
    return <FuturePhasePanel sectionId={activeSection} onCollapse={onCollapse} />;
  };

  return (
    <div ref={panelRef} className="ct-scroll flex-1 overflow-y-auto">
      {sharedTree && (
        <div className="border-b border-[#D6AD43]/20 bg-[#051816]/90 px-4 py-2.5 lg:py-3">
          <button
            type="button"
            onClick={() => setMembersOpen((v) => !v)}
            aria-expanded={membersOpen}
            className="flex w-full items-center justify-between gap-2 text-left"
          >
            <span className="flex min-w-0 items-center gap-1.5 text-xs font-semibold text-[#F5D78E]">
              <Users className="h-3.5 w-3.5 shrink-0 text-[#D6AD43]" />
              <span className="truncate">{sharedTree.groupName}</span>
            </span>
            <span className="flex shrink-0 items-center gap-2 text-[10.5px] text-[#8BA399]">
              <span className="rounded-full border border-[#D6AD43]/25 bg-[#0B291F] px-2 py-0.5 text-[#F7F3E9]/85">
                {sharedTree.members?.length || 1} members ·{' '}
                {sharedTree.decorations?.length || 0} decor
              </span>
              <ChevronDown
                className={`h-4 w-4 text-[#8BA399] transition-transform ${
                  membersOpen ? 'rotate-180' : ''
                }`}
              />
            </span>
          </button>
          {membersOpen && (
            <div className="mt-3">
              <SharedGroupMembers
                sharedTree={sharedTree}
                pendingInvitations={pendingInvitations}
                onRevokeInvitation={async (id) => {
                  if (!actorId) return;
                  if (useCloudShared) {
                    await dispatch(revokeCloudInvitation({ id, actorId }));
                  } else {
                    dispatch(revokeInvitation({ id, actorId }));
                  }
                }}
                onRemoveMember={async (member) => {
                  if (!actorId || !useCloudShared || !member?.id) return;
                  await dispatch(
                    removeCloudTreeMember({
                      treeId: sharedTree.id,
                      memberUid: member.id,
                      actorUid: actorId,
                    })
                  );
                }}
                compact
              />
            </div>
          )}
        </div>
      )}
      {renderPanel()}
    </div>
  );
}
