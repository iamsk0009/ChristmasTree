import { useState } from 'react';
import { Award, CheckCircle2, Loader2, Lock } from 'lucide-react';
import { useAppDispatch } from '../../app/hooks';
import { toggleCloudLeaderboardOptIn } from '../../features/savedTrees/savedTreesSlice';

export default function LeaderboardOptInToggle({
  tree,
  currentUserId,
  useCloudShared = true,
  compact = false,
}) {
  const dispatch = useAppDispatch();
  const [isSaving, setIsSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState(null);
  const [errorMessage, setErrorMessage] = useState(null);

  if (!tree || tree.ownerId !== currentUserId) {
    return null;
  }

  const isPublic = tree.visibility === 'public';
  const isReconciled = tree.countersReconciled === true;
  const isOptedIn = isPublic && isReconciled && tree.leaderboardOptIn === true;
  const canToggle = Boolean(useCloudShared && isPublic && isReconciled && !isSaving);

  let helperText =
    'Opting in makes this group publicly discoverable on the Friends Group Leaderboard and Explore.';
  if (!useCloudShared) {
    helperText = 'Sign in with a verified account to manage public leaderboard participation.';
  } else if (!isReconciled) {
    helperText =
      'Leaderboard participation is currently unavailable for this legacy tree until its counters are verified.';
  } else if (!isPublic) {
    helperText = 'Switch tree visibility to Public to enable leaderboard participation.';
  }

  const handleToggle = async () => {
    if (!canToggle) return;
    const nextOptIn = !isOptedIn;
    setIsSaving(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      await dispatch(
        toggleCloudLeaderboardOptIn({
          id: tree.id,
          actorId: currentUserId,
          nextOptIn,
        })
      ).unwrap();
      setStatusMessage(
        nextOptIn
          ? 'Joined the Public Leaderboard.'
          : 'Removed from the Public Leaderboard.'
      );
    } catch (err) {
      setErrorMessage(
        typeof err === 'string'
          ? err
          : err?.message || 'Could not update leaderboard setting.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className={`rounded-xl border border-[#D6AD43]/20 bg-[#041411]/85 ${
        compact ? 'p-2.5' : 'p-3.5'
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#F7F3E9]">
            {isPublic && isReconciled ? (
              <Award className="h-3.5 w-3.5 shrink-0 text-[#D6AD43]" />
            ) : (
              <Lock className="h-3.5 w-3.5 shrink-0 text-[#8BA399]" />
            )}
            <span>Join Public Leaderboard</span>
          </div>
          <p className="mt-0.5 text-[10.5px] leading-snug text-[#8BA399]">
            {helperText}
          </p>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={isOptedIn}
          aria-label="Join Public Leaderboard"
          disabled={!canToggle}
          onClick={handleToggle}
          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors focus:outline-none focus:ring-2 focus:ring-[#D6AD43]/50 ${
            isOptedIn
              ? 'border-[#D6AD43] bg-[#D6AD43]/90'
              : 'border-[#F7F3E9]/20 bg-[#08221C]'
          } ${!canToggle ? 'cursor-not-allowed opacity-45' : 'cursor-pointer'}`}
        >
          <span
            className={`inline-flex h-4 w-4 transform items-center justify-center rounded-full bg-[#041411] transition-transform ${
              isOptedIn ? 'translate-x-6' : 'translate-x-1'
            }`}
          >
            {isSaving && <Loader2 className="h-2.5 w-2.5 animate-spin text-[#D6AD43]" />}
          </span>
        </button>
      </div>

      {statusMessage && (
        <p
          role="status"
          className="mt-2 flex items-center gap-1 text-[10.5px] font-medium text-emerald-300"
        >
          <CheckCircle2 className="h-3 w-3 shrink-0" />
          <span>{statusMessage}</span>
        </p>
      )}
      {errorMessage && (
        <p role="alert" className="mt-2 text-[10.5px] font-medium text-rose-300">
          {errorMessage}
        </p>
      )}
    </div>
  );
}
