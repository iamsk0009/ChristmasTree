import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  ChevronDown,
  Compass,
  Heart,
  Image,
  LogOut,
  Settings,
  TreePine,
  User,
  Users,
} from 'lucide-react';

export default function TopNav() {
  const location = useLocation();
  const navigate = useNavigate();
  const [profileOpen, setProfileOpen] = useState(false);
  const [statusNotice, setStatusNotice] = useState('');
  const menuRef = useRef(null);
  const noticeTimerRef = useRef(null);

  const isCreate = location.pathname === '/create';
  const isMyTrees = location.pathname === '/my-trees';
  const isExplore = location.pathname === '/explore';

  useEffect(() => {
    const onClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setProfileOpen(false);
    };
    document.addEventListener('mousedown', onClickOutside);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onClickOutside);
      window.removeEventListener('keydown', onKeyDown);
      clearTimeout(noticeTimerRef.current);
    };
  }, []);

  const showPlaceholderNotice = (label) => {
    setProfileOpen(false);
    setStatusNotice(`${label} coming in a future phase`);
    clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = setTimeout(() => setStatusNotice(''), 2400);
  };

  return (
    <header className="relative z-40 flex h-13 shrink-0 items-center justify-between border-b border-[#D6AD43]/15 bg-[#061812]/95 px-4 backdrop-blur-2xl sm:px-6">
      {/* Left: Brand */}
      <Link to="/" className="flex items-center gap-2.5">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#D6AD43]/35 bg-[#0B291F]">
          <TreePine className="h-4 w-4 text-[#D6AD43]" />
        </div>
        <span className="font-editorial text-lg font-semibold tracking-wide text-[#F7F3E9]">
          ChristmasTree
        </span>
      </Link>

      {/* Center: Workspace & Platform Links */}
      <nav
        aria-label="Workspace navigation"
        className="hidden md:flex items-center gap-1"
      >
        <Link
          to="/create"
          className={`flex items-center gap-1.5 rounded-full px-3.5 py-1 text-[11px] font-medium transition-colors ${
            isCreate
              ? 'border border-[#D6AD43]/50 bg-[#D6AD43]/12 text-[#F7F3E9]'
              : 'text-[#8BA399] hover:bg-white/5 hover:text-[#F7F3E9]'
          }`}
        >
          <TreePine
            className={`h-3.5 w-3.5 ${isCreate ? 'text-[#D6AD43]' : ''}`}
          />
          <span>My Tree</span>
        </Link>

        <Link
          to="/my-trees"
          className={`flex items-center gap-1.5 rounded-full px-3.5 py-1 text-[11px] font-medium transition-colors ${
            isMyTrees
              ? 'border border-[#D6AD43]/50 bg-[#D6AD43]/12 text-[#F7F3E9]'
              : 'text-[#8BA399] hover:bg-white/5 hover:text-[#F7F3E9]'
          }`}
        >
          <Users
            className={`h-3.5 w-3.5 ${isMyTrees ? 'text-[#D6AD43]' : ''}`}
          />
          <span>My Trees</span>
        </Link>

        <Link
          to="/explore"
          className={`flex items-center gap-1.5 rounded-full px-3.5 py-1 text-[11px] font-medium transition-colors ${
            isExplore
              ? 'border border-[#D6AD43]/50 bg-[#D6AD43]/12 text-[#F7F3E9]'
              : 'text-[#8BA399] hover:bg-white/5 hover:text-[#F7F3E9]'
          }`}
        >
          <Compass className={`h-3.5 w-3.5 ${isExplore ? 'text-[#D6AD43]' : ''}`} />
          <span>Explore</span>
        </Link>

        <span
          title="Memories gallery planned for a later phase"
          className="flex cursor-default items-center gap-1.5 rounded-full px-3.5 py-1 text-[11px] font-medium text-[#8BA399]/60"
        >
          <Image className="h-3.5 w-3.5" />
          <span>Memories</span>
        </span>
      </nav>

      {/* Right: Notifications & Profile Dropdown */}
      <div className="flex items-center gap-2">
        <Link
          to="/my-trees"
          className="md:hidden rounded-full border border-[#D6AD43]/30 bg-[#0B291F] px-3 py-1 text-[10px] font-medium text-[#D6AD43]"
        >
          My Trees
        </Link>

        <button
          type="button"
          onClick={() => showPlaceholderNotice('Notifications')}
          title="Notifications (coming in a future phase)"
          aria-label="Notifications placeholder"
          className="flex h-8 w-8 items-center justify-center rounded-full border border-[#F7F3E9]/10 bg-[#0B291F]/70 text-[#8BA399] hover:text-[#F7F3E9]"
        >
          <Bell className="h-3.5 w-3.5" />
        </button>

        {/* Profile Dropdown */}
        <div ref={menuRef} className="relative">
          <button
            type="button"
            onClick={() => setProfileOpen((o) => !o)}
            aria-expanded={profileOpen}
            aria-haspopup="menu"
            className="flex h-8 items-center gap-1.5 rounded-full border border-[#D6AD43]/25 bg-[#0B291F]/80 px-2.5 text-[11px] font-medium text-[#F7F3E9]/85 transition-colors hover:border-[#D6AD43]/55"
          >
            <User className="h-3.5 w-3.5 text-[#D6AD43]" />
            <span className="hidden sm:inline">Profile</span>
            <ChevronDown
              className={`h-3 w-3 text-[#8BA399] transition-transform duration-200 ${
                profileOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {profileOpen && (
            <div
              role="menu"
              className="absolute right-0 mt-2 w-56 overflow-hidden rounded-2xl border border-[#D6AD43]/30 bg-[#061812]/95 p-1.5 shadow-[0_20px_50px_rgba(0,0,0,0.65)] backdrop-blur-xl"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => showPlaceholderNotice('My Profile')}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs text-[#F7F3E9]/80 transition-colors hover:bg-white/5 hover:text-[#F7F3E9]"
              >
                <User className="h-3.5 w-3.5 text-[#8BA399]" />
                <span>My Profile</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setProfileOpen(false);
                  navigate('/my-trees');
                }}
                className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium transition-colors ${
                  isMyTrees
                    ? 'bg-[#D6AD43]/15 text-[#D6AD43]'
                    : 'text-[#F7F3E9] hover:bg-[#D6AD43]/10 hover:text-[#D6AD43]'
                }`}
              >
                <Users className="h-3.5 w-3.5 text-[#D6AD43]" />
                <span>My Shared Trees</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setProfileOpen(false);
                  navigate('/my-trees');
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs text-[#F7F3E9]/80 transition-colors hover:bg-white/5 hover:text-[#F7F3E9]"
              >
                <Heart className="h-3.5 w-3.5 text-[#8BA399]" />
                <span>Saved Trees</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => showPlaceholderNotice('Settings')}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs text-[#F7F3E9]/80 transition-colors hover:bg-white/5 hover:text-[#F7F3E9]"
              >
                <Settings className="h-3.5 w-3.5 text-[#8BA399]" />
                <span>Settings</span>
              </button>

              <div className="my-1 h-px bg-[#F7F3E9]/10" />

              <button
                type="button"
                role="menuitem"
                onClick={() => showPlaceholderNotice('Authentication')}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs text-[#8BA399] transition-colors hover:bg-white/5 hover:text-[#F7F3E9]"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Log Out</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {statusNotice && (
        <div className="pointer-events-none fixed right-4 top-16 z-50 rounded-full border border-[#D6AD43]/35 bg-[#061812]/95 px-4 py-1.5 text-[11px] text-[#D6AD43] shadow-xl backdrop-blur-md">
          {statusNotice}
        </div>
      )}
    </header>
  );
}
