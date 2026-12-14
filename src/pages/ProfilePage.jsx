import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Mail, ShieldCheck, TreePine, User } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { selectCurrentUser, updateProfile } from '../features/auth/authSlice';
import { selectSavedTrees } from '../features/savedTrees/savedTreesSlice';
import TopNav from '../components/ui/TopNav';
import LandingFooter from '../components/landing/LandingFooter';
import villageBg from '../assets/backgrounds/christmas-village-2.webp';

const AVATAR_COLORS = ['#D6AD43', '#15803D', '#B91C1C', '#2563EB', '#7C3AED'];

export default function ProfilePage() {
  const dispatch = useAppDispatch();
  const user = useAppSelector(selectCurrentUser);
  const savedTrees = useAppSelector(selectSavedTrees);

  const [name, setName] = useState(user?.name || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [avatarColor, setAvatarColor] = useState(user?.avatarColor || '#D6AD43');
  const [savedNotice, setSavedNotice] = useState(false);

  const ownedCount = savedTrees.filter((t) => t.ownerId === user?.id).length;
  const joinedCount = savedTrees.filter(
    (t) => t.ownerId !== user?.id && (t.members || []).some((m) => m.id === user?.id)
  ).length;

  const handleSave = (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    dispatch(updateProfile({ name, bio, avatarColor }));
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2400);
  };

  return (
    <div className="relative flex min-h-dvh flex-col bg-[#041418] text-[#F7F3E9]">
      <img
        src={villageBg}
        alt=""
        aria-hidden="true"
        decoding="async"
        className="pointer-events-none fixed inset-0 h-full w-full object-cover opacity-20"
      />
      <div className="pointer-events-none fixed inset-0 bg-gradient-to-b from-[#041418]/70 via-[#041418]/88 to-[#041418]" />

      <TopNav />

      <main className="relative z-10 mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        <div className="rounded-3xl border border-[#D6AD43]/30 bg-[#061812]/90 p-6 shadow-2xl backdrop-blur-xl sm:p-8">
          {/* Profile Header */}
          <div className="flex flex-col items-start gap-5 border-b border-[#F7F3E9]/10 pb-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <div
                className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-[#D6AD43]/40 font-editorial text-2xl font-bold text-[#061812] shadow-lg"
                style={{ backgroundColor: avatarColor }}
              >
                {user?.initials || 'CT'}
              </div>
              <div>
                <h1 className="font-editorial text-2xl font-semibold text-[#F7F3E9] sm:text-3xl">
                  {user?.name || 'Decorator'}
                </h1>
                <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#8BA399]">
                  <Mail className="h-3.5 w-3.5 text-[#D6AD43]" />
                  {user?.email || 'you@christmastree.app'}
                </p>
                <span className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-[#D6AD43]/35 bg-[#D6AD43]/10 px-2.5 py-0.5 text-[10.5px] font-medium text-[#F5D78E]">
                  <ShieldCheck className="h-3 w-3 text-[#D6AD43]" />
                  Local Preview Session (Verification Pending Backend)
                </span>
              </div>
            </div>

            <div className="flex gap-3 text-center">
              <div className="rounded-2xl border border-[#F7F3E9]/10 bg-[#051816] px-4 py-2.5">
                <p className="font-editorial text-xl font-semibold text-[#D6AD43]">
                  {ownedCount}
                </p>
                <p className="text-[10px] text-[#8BA399]">Created</p>
              </div>
              <div className="rounded-2xl border border-[#F7F3E9]/10 bg-[#051816] px-4 py-2.5">
                <p className="font-editorial text-xl font-semibold text-[#D6AD43]">
                  {joinedCount}
                </p>
                <p className="text-[10px] text-[#8BA399]">Joined</p>
              </div>
            </div>
          </div>

          {/* Edit Profile Form */}
          <form onSubmit={handleSave} className="mt-6 space-y-5">
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <label className="block text-xs">
                <span className="flex items-center gap-1.5 font-medium text-[#C7D6CF]">
                  <User className="h-3.5 w-3.5 text-[#D6AD43]" />
                  Display Name
                </span>
                <input
                  type="text"
                  required
                  maxLength={50}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-2 w-full rounded-xl border border-[#D6AD43]/25 bg-[#041416] px-3.5 py-2.5 text-base text-[#F7F3E9] outline-none focus:border-[#D6AD43] sm:text-sm"
                />
              </label>

              <div className="text-xs">
                <span className="block font-medium text-[#C7D6CF]">
                  Avatar Accent Color
                </span>
                <div className="mt-2 flex items-center gap-2.5">
                  {AVATAR_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setAvatarColor(c)}
                      aria-label={`Select avatar color ${c}`}
                      className={`h-8 w-8 rounded-full border-2 transition-transform ${
                        avatarColor === c
                          ? 'scale-110 border-[#F7F3E9]'
                          : 'border-transparent opacity-75 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>
            </div>

            <label className="block text-xs">
              <span className="font-medium text-[#C7D6CF]">Holiday Bio</span>
              <textarea
                rows={3}
                maxLength={180}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Share a short festive note..."
                className="mt-2 w-full rounded-xl border border-[#D6AD43]/25 bg-[#041416] px-3.5 py-2.5 text-base text-[#F7F3E9] outline-none focus:border-[#D6AD43] sm:text-sm"
              />
            </label>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <Link
                to="/my-trees"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#D6AD43] hover:text-[#F5D78E]"
              >
                <TreePine className="h-4 w-4" />
                View My Trees
              </Link>

              <div className="flex items-center gap-3">
                {savedNotice && (
                  <span className="inline-flex items-center gap-1 text-xs text-emerald-300">
                    <Check className="h-3.5 w-3.5" />
                    Profile updated (local session)
                  </span>
                )}
                <button
                  type="submit"
                  className="rounded-full bg-[#D6AD43] px-5 py-2.5 text-xs font-semibold text-[#061812] shadow-lg transition-colors hover:bg-[#E7C66E]"
                >
                  Save Profile
                </button>
              </div>
            </div>
          </form>
        </div>
      </main>

      <LandingFooter />
    </div>
  );
}
