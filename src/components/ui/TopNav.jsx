import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  ChevronDown,
  Compass,
  Heart,
  Image,
  LogIn,
  LogOut,
  Settings,
  TreePine,
  User,
  Users,
} from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import {
  selectCurrentUser,
  selectIsAuthenticated,
  selectUnreadNotificationCount,
  signOut,
} from '../../features/auth/authSlice';
import { resetPersonalTreesSession } from '../../features/personalTrees/personalTreesSlice';
import { logoutUser } from '../../services/firebase/authService';

export default function TopNav() {
  const dispatch = useAppDispatch();
  const location = useLocation();
  const navigate = useNavigate();
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const currentUser = useAppSelector(selectCurrentUser);
  const unreadCount = useAppSelector(selectUnreadNotificationCount);
  const [profileOpen, setProfileOpen] = useState(false);
  const menuRef = useRef(null);

  const isCreate = location.pathname === '/create';
  const isMyTrees = location.pathname === '/my-trees';
  const isExplore = location.pathname === '/explore';
  const isMemories = location.pathname === '/memories';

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
    };
  }, []);

  return (
    <header className="relative z-40 flex h-13 shrink-0 items-center justify-between border-b border-[#D6AD43]/15 bg-[#061812]/95 px-3 backdrop-blur-2xl sm:px-6">
      {/* Left: Brand */}
      <Link to="/" className="flex min-w-0 items-center gap-1.5 sm:gap-2.5">
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#D6AD43]/35 bg-[#0B291F] sm:h-8 sm:w-8">
          <TreePine className="h-3.5 w-3.5 text-[#D6AD43] sm:h-4 sm:w-4" />
        </div>
        <span className="truncate font-editorial text-[15px] font-semibold tracking-wide text-[#F7F3E9] sm:text-lg">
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

        <Link
          to="/memories"
          className={`flex items-center gap-1.5 rounded-full px-3.5 py-1 text-[11px] font-medium transition-colors ${
            isMemories
              ? 'border border-[#D6AD43]/50 bg-[#D6AD43]/12 text-[#F7F3E9]'
              : 'text-[#8BA399] hover:bg-white/5 hover:text-[#F7F3E9]'
          }`}
        >
          <Image className={`h-3.5 w-3.5 ${isMemories ? 'text-[#D6AD43]' : ''}`} />
          <span>Memories</span>
        </Link>
      </nav>

      {/* Right: Notifications & Profile Dropdown */}
      <div className="flex shrink-0 items-center gap-1 sm:gap-2">
        <Link
          to="/my-trees"
          className="md:hidden shrink-0 rounded-full border border-[#D6AD43]/30 bg-[#0B291F] px-2 py-1 text-[10px] font-medium text-[#D6AD43] sm:px-2.5"
        >
          My Trees
        </Link>

        <Link
          to="/notifications"
          aria-label="Notifications"
          className="relative flex h-8 w-8 items-center justify-center rounded-full border border-[#F7F3E9]/10 bg-[#0B291F]/70 text-[#8BA399] transition-colors hover:border-[#D6AD43]/40 hover:text-[#F7F3E9]"
        >
          <Bell className="h-3.5 w-3.5" />
          {unreadCount > 0 && (
            <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-[#D6AD43]" />
          )}
        </Link>

        {/* Profile Dropdown */}
        {!isAuthenticated ? (
          <Link
            to="/login"
            className="flex h-8 items-center gap-1.5 rounded-full border border-[#D6AD43]/40 bg-[#D6AD43]/15 px-3 text-[11px] font-semibold text-[#F5D78E] transition-colors hover:bg-[#D6AD43]/25"
          >
            <LogIn className="h-3.5 w-3.5 text-[#D6AD43]" />
            <span>Sign In</span>
          </Link>
        ) : (
          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => setProfileOpen((o) => !o)}
              aria-expanded={profileOpen}
              aria-haspopup="menu"
              className="flex h-8 items-center gap-1.5 rounded-full border border-[#D6AD43]/25 bg-[#0B291F]/80 px-2.5 text-[11px] font-medium text-[#F7F3E9]/85 transition-colors hover:border-[#D6AD43]/55"
            >
              <User className="h-3.5 w-3.5 text-[#D6AD43]" />
              <span className="hidden max-w-[90px] truncate sm:inline">
                {currentUser?.name || 'Profile'}
              </span>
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
                  onClick={() => {
                    setProfileOpen(false);
                    navigate('/profile');
                  }}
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
                    navigate('/memories');
                  }}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs text-[#F7F3E9]/80 transition-colors hover:bg-white/5 hover:text-[#F7F3E9]"
                >
                  <Heart className="h-3.5 w-3.5 text-[#8BA399]" />
                  <span>Memories &amp; Wishes</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setProfileOpen(false);
                    navigate('/settings');
                  }}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs text-[#F7F3E9]/80 transition-colors hover:bg-white/5 hover:text-[#F7F3E9]"
                >
                  <Settings className="h-3.5 w-3.5 text-[#8BA399]" />
                  <span>Settings</span>
                </button>

                <div className="my-1 h-px bg-[#F7F3E9]/10" />

                <button
                  type="button"
                  role="menuitem"
                  onClick={async () => {
                    setProfileOpen(false);
                    try {
                      await logoutUser();
                    } catch {
                      // Ensure local auth state still clears cleanly
                    }
                    dispatch(signOut());
                    dispatch(resetPersonalTreesSession());
                    navigate('/', { replace: true });
                  }}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs text-rose-300 transition-colors hover:bg-rose-500/10"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Log Out</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
