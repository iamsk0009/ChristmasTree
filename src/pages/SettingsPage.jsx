import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, Check, LogOut, Shield, Sliders, Sparkles } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import {
  selectCurrentUser,
  selectUserPreferences,
  signOut,
  updatePreferences,
} from '../features/auth/authSlice';
import { resetPersonalTreesSession } from '../features/personalTrees/personalTreesSlice';
import { logoutUser } from '../services/firebase/authService';
import TopNav from '../components/ui/TopNav';
import LandingFooter from '../components/landing/LandingFooter';
import villageBg from '../assets/backgrounds/christmas-village-2.webp';

function ToggleRow({ label, description, checked, onChange }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl border border-[#F7F3E9]/8 bg-[#051816]/80 px-4 py-3">
      <div>
        <p className="text-xs font-medium text-[#F7F3E9]">{label}</p>
        <p className="mt-0.5 text-[11px] text-[#8BA399]">{description}</p>
      </div>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 shrink-0 rounded accent-[#D6AD43]"
      />
    </label>
  );
}

export default function SettingsPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const user = useAppSelector(selectCurrentUser);
  const prefs = useAppSelector(selectUserPreferences);
  const [savedToast, setSavedToast] = useState(false);

  const handleToggle = (key, val) => {
    dispatch(updatePreferences({ [key]: val }));
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 1800);
  };

  const handleSignOut = async () => {
    try {
      await logoutUser();
    } catch {
      // Ensure local auth state still clears cleanly
    }
    dispatch(signOut());
    dispatch(resetPersonalTreesSession());
    navigate('/', { replace: true });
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

      <main className="relative z-10 mx-auto w-full max-w-4xl flex-1 space-y-6 px-4 py-8 sm:px-6 sm:py-12">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-editorial text-3xl font-semibold text-[#F7F3E9]">
              Account Settings
            </h1>
            <p className="mt-1 text-xs text-[#8BA399]">
              Manage local preview preferences before backend sync is enabled.
            </p>
          </div>
          {savedToast && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-3 py-1 text-xs text-emerald-300">
              <Check className="h-3.5 w-3.5" />
              Preference saved
            </span>
          )}
        </div>

        {/* Notification Preferences */}
        <section className="rounded-3xl border border-[#D6AD43]/25 bg-[#061812]/90 p-5 sm:p-6">
          <h2 className="mb-4 flex items-center gap-2 font-editorial text-xl font-semibold text-[#F7F3E9]">
            <Bell className="h-4 w-4 text-[#D6AD43]" />
            Notification Preferences
          </h2>
          <div className="space-y-3">
            <ToggleRow
              label="Tree Invitation Alerts"
              description="Notify when friends invite you to collaborate on a shared tree."
              checked={prefs.inviteAlerts}
              onChange={(v) => handleToggle('inviteAlerts', v)}
            />
            <ToggleRow
              label="December 25 Wish Unlock Alerts"
              description="Show a reminder when sealed holiday wishes unlock."
              checked={prefs.wishUnlockAlerts}
              onChange={(v) => handleToggle('wishUnlockAlerts', v)}
            />
            <ToggleRow
              label="Email Summaries (Pending Backend)"
              description="Will send festive activity digests once email delivery is connected."
              checked={prefs.emailNotifications}
              onChange={(v) => handleToggle('emailNotifications', v)}
            />
          </div>
        </section>

        {/* Privacy & Appearance */}
        <section className="rounded-3xl border border-[#D6AD43]/25 bg-[#061812]/90 p-5 sm:p-6">
          <h2 className="mb-4 flex items-center gap-2 font-editorial text-xl font-semibold text-[#F7F3E9]">
            <Shield className="h-4 w-4 text-[#D6AD43]" />
            Privacy &amp; Appearance
          </h2>
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#F7F3E9]/8 bg-[#051816]/80 px-4 py-3">
              <div>
                <p className="text-xs font-medium text-[#F7F3E9]">
                  Default New Tree Visibility
                </p>
                <p className="mt-0.5 text-[11px] text-[#8BA399]">
                  Shared trees are private by default unless published by the owner.
                </p>
              </div>
              <select
                value={prefs.defaultTreeVisibility}
                onChange={(e) => handleToggle('defaultTreeVisibility', e.target.value)}
                className="rounded-xl border border-[#D6AD43]/25 bg-[#041416] px-3 py-1.5 text-base text-[#F7F3E9] outline-none sm:text-xs"
              >
                <option value="private">Private (Invite Only)</option>
                <option value="public">Public</option>
              </select>
            </div>

            <ToggleRow
              label="Display Name on Public Leaderboard"
              description="Allow your display name to appear on public trees you publish."
              checked={prefs.showProfileInExplore}
              onChange={(v) => handleToggle('showProfileInExplore', v)}
            />
            <ToggleRow
              label="Reduce Decorative Motion Effects"
              description="Prefer calmer UI transitions across studio views."
              checked={prefs.reducedEffects}
              onChange={(v) => handleToggle('reducedEffects', v)}
            />
          </div>
        </section>

        {/* Session & Account */}
        <section className="rounded-3xl border border-[#D6AD43]/25 bg-[#061812]/90 p-5 sm:p-6">
          <h2 className="mb-3 flex items-center gap-2 font-editorial text-xl font-semibold text-[#F7F3E9]">
            <Sliders className="h-4 w-4 text-[#D6AD43]" />
            Account Session
          </h2>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="text-xs text-[#8BA399]">
              <p>
                Signed in as{' '}
                <strong className="text-[#F7F3E9]">{user?.name || 'Preview User'}</strong> (
                {user?.email || 'you@christmastree.app'})
              </p>
              <p className="mt-1 flex items-center gap-1 text-[11px] text-[#D6AD43]">
                <Sparkles className="h-3 w-3" />
                Local Preview Session — real account security will use backend auth.
              </p>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/35 bg-rose-500/10 px-4 py-2 text-xs font-semibold text-rose-300 transition-colors hover:bg-rose-500/20"
            >
              <LogOut className="h-3.5 w-3.5" />
              Exit Preview Session
            </button>
          </div>
        </section>
      </main>

      <LandingFooter />
    </div>
  );
}
