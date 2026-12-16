import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Eye, Gift, Lock, Mail, Sparkles, X } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import {
  addWish,
  createCloudWish,
  updateCloudWish,
  updateWish,
} from '../../features/wishes/wishesSlice';
import {
  selectCurrentUser,
  selectIsAuthenticated,
} from '../../features/auth/authSlice';
import { isFirebaseConfigured } from '../../services/firebase/firebase';
import { isPersonalWishTreeId } from '../../services/firebase/wishService';
import { getNextChristmasRevealAt } from '../../utils/christmasReveal';
import { generateWishId, validateWishInput } from '../../utils/wishHelpers';
import WishMessageInput from './WishMessageInput';
import WishSenderInput from './WishSenderInput';
import WishPreview from './WishPreview';
import WishSuccess from './WishSuccess';

export default function WishEditor({
  isOpen,
  sharedTree,
  currentUser,
  wishCount = 0,
  editingWish = null,
  onClose,
  closeOnSuccess = false,
}) {
  const dispatch = useAppDispatch();
  const authUser = useAppSelector(selectCurrentUser);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const useCloudWishes = Boolean(
    isFirebaseConfigured && isAuthenticated && authUser?.id && !authUser?.isPreviewSession
  );

  const [step, setStep] = useState('compose'); // 'compose' | 'preview' | 'success'
  const [message, setMessage] = useState('');
  const [senderName, setSenderName] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [pendingWishId, setPendingWishId] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isLockedEditing = Boolean(
    editingWish && !editingWish.isRevealed && editingWish.message === null
  );

  useEffect(() => {
    if (!isOpen) return;
    setStep('compose');
    setErrors({});
    setSubmitError('');
    setPendingWishId(editingWish ? null : generateWishId());
    setIsSubmitting(false);

    if (editingWish) {
      setMessage(editingWish.message || '');
      setIsAnonymous(Boolean(editingWish.isAnonymous));
      setSenderName(
        editingWish.isAnonymous
          ? currentUser?.name || ''
          : editingWish.publicSenderName || currentUser?.name || ''
      );
    } else {
      setMessage('');
      setIsAnonymous(false);
      setSenderName(currentUser?.name && currentUser.name !== 'You' ? currentUser.name : '');
    }
  }, [isOpen, editingWish, currentUser]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !isSubmitting) onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen || !sharedTree) return null;

  const treeId = sharedTree.sharedTreeId || sharedTree.id;
  const isPersonalWish = Boolean(sharedTree.isPersonalWishes || isPersonalWishTreeId(treeId));
  const treeTitle = sharedTree.groupName || (isPersonalWish ? 'Personal Wishes' : 'Shared Christmas Tree');

  const handleGoToPreview = (e) => {
    e?.preventDefault();
    if (isLockedEditing) return;
    const result = validateWishInput({ message, senderName, isAnonymous });
    if (!result.valid) {
      setErrors(result.errors);
      return;
    }
    setErrors({});
    setMessage(result.sanitized.message);
    if (!isAnonymous) setSenderName(result.sanitized.senderName);
    setStep('preview');
  };

  const handleSendWish = async () => {
    if (isSubmitting || isLockedEditing) return;
    const result = validateWishInput({ message, senderName, isAnonymous });
    if (!result.valid) {
      setErrors(result.errors);
      setStep('compose');
      return;
    }

    setIsSubmitting(true);
    setSubmitError('');

    if (editingWish) {
      if (useCloudWishes) {
        try {
          await dispatch(
            updateCloudWish({
              treeId,
              wishId: editingWish.id,
              message: result.sanitized.message,
              senderName: result.sanitized.senderName,
              isAnonymous,
              ornamentId: null,
            })
          ).unwrap();
          setIsSubmitting(false);
          onClose?.();
        } catch (err) {
          setSubmitError(
            typeof err === 'string' ? err : err?.message || 'Could not update your wish.'
          );
          setIsSubmitting(false);
        }
        return;
      }

      dispatch(
        updateWish({
          id: editingWish.id,
          actorId: currentUser.id,
          message: result.sanitized.message,
          senderName: result.sanitized.senderName,
          isAnonymous,
          ornamentId: null,
        })
      );
      setIsSubmitting(false);
      onClose?.();
      return;
    }

    const newWishId = pendingWishId || generateWishId();
    if (useCloudWishes) {
      try {
        await dispatch(
          createCloudWish({
            treeId,
            wishId: newWishId,
            senderName: result.sanitized.senderName,
            senderPhotoURL: authUser?.photoURL || null,
            isAnonymous,
            message: result.sanitized.message,
            ornamentId: null,
          })
        ).unwrap();
        setIsSubmitting(false);
        if (closeOnSuccess) onClose?.();
        else setStep('success');
      } catch (err) {
        setSubmitError(
          typeof err === 'string' ? err : err?.message || 'Could not save your wish.'
        );
        setIsSubmitting(false);
      }
      return;
    }

    dispatch(
      addWish({
        id: newWishId,
        treeId,
        senderId: currentUser.id,
        senderName: result.sanitized.senderName,
        isAnonymous,
        message: result.sanitized.message,
        ornamentId: null,
        visibility: isPersonalWish ? 'private' : 'friends',
        revealAt: getNextChristmasRevealAt(),
        status: 'locked',
        createdAt: new Date().toISOString(),
      })
    );

    setIsSubmitting(false);
    if (closeOnSuccess) onClose?.();
    else setStep('success');
  };

  const handleWriteAnother = () => {
    setMessage('');
    setErrors({});
    setSubmitError('');
    setPendingWishId(generateWishId());
    setIsSubmitting(false);
    setStep('compose');
  };

  const liveValidation = validateWishInput({ message, senderName, isAnonymous });

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Christmas Wish Studio"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) onClose?.();
      }}
      className="fixed inset-0 z-[120] flex items-stretch justify-center bg-[#020A0C]/60 md:items-center md:p-4"
    >
      <div className="ct-wishes-glass relative flex h-dvh w-full flex-col overflow-hidden text-[#F7F3E9] md:h-auto md:max-h-[90vh] md:max-w-[576px] md:rounded-3xl">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-[#D6AD43]/18 bg-white/[0.025] px-5 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#D6AD43]/30 bg-[#D6AD43]/12 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]">
              <Gift className="h-4 w-4 text-[#D6AD43]" />
            </span>
            <div>
              <h2 className="font-editorial text-lg font-semibold leading-tight text-[#F7F3E9]">
                {editingWish ? 'Edit Your Wish' : 'Text Wish Studio'}
              </h2>
              <p className="text-[11px] text-[#B8CEC4]">
                {treeTitle} · {isPersonalWish ? 'Private Christmas wish' : 'Friends-only Christmas reveal'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close wish studio"
            className="ct-wishes-glass-control flex h-8 w-8 items-center justify-center rounded-full text-[#B8CEC4] transition-colors hover:border-[#D6AD43]/35 hover:text-[#F7F3E9]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="ct-scroll flex-1 overflow-y-auto px-5 py-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:px-6 sm:py-5">
          {isLockedEditing ? (
            <div className="space-y-4 rounded-2xl border border-amber-400/25 bg-amber-500/10 p-5 text-xs text-amber-100">
              <div className="flex items-center gap-2 font-semibold text-[#F5D78E]">
                <Lock className="h-4 w-4 text-[#D6AD43]" />
                Wish Locked Until December 25
              </div>
              <p className="leading-relaxed text-[#F7F3E9]/85">
                Sealed wishes cannot be edited while their message is locked before
                the December 25 reveal.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="inline-flex min-h-[40px] items-center justify-center rounded-xl bg-[#D6AD43] px-4 py-2 text-xs font-semibold text-[#061812] hover:bg-[#E7C66E]"
              >
                Close
              </button>
            </div>
          ) : (
            <>
              {step === 'compose' && (
                <form onSubmit={handleGoToPreview} className="space-y-4">
                  <WishMessageInput
                    value={message}
                    onChange={(val) => {
                      setMessage(val);
                      if (errors.message) setErrors((prev) => ({ ...prev, message: undefined }));
                    }}
                    error={errors.message}
                  />

                  <WishSenderInput
                    senderName={senderName}
                    onSenderNameChange={(val) => {
                      setSenderName(val);
                      if (errors.senderName) setErrors((prev) => ({ ...prev, senderName: undefined }));
                    }}
                    isAnonymous={isAnonymous}
                    onAnonymousChange={(checked) => {
                      setIsAnonymous(checked);
                      if (checked) setErrors((prev) => ({ ...prev, senderName: undefined }));
                    }}
                    error={errors.senderName}
                  />

                  {/* Compact Glass Live Card Preview */}
                  <div className="relative overflow-hidden rounded-2xl border border-[#D6AD43]/22 bg-gradient-to-br from-[#0B4D3A]/35 via-[#04271F]/45 to-[#06342D]/38 p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
                    <div className="flex items-start gap-3">
                      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#D6AD43]/30 bg-[#D6AD43]/12 text-[#D6AD43]">
                        <Mail className="h-4 w-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="mb-1 flex items-center justify-between gap-2 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#D6AD43]">
                          <span className="inline-flex items-center gap-1">
                            <Sparkles className="h-3 w-3" />
                            Live Card Preview
                          </span>
                          <span className="truncate font-medium normal-case tracking-normal text-[#E7C35B]">
                            {isAnonymous ? 'Anonymous' : senderName.trim() || 'Your Name'}
                          </span>
                        </div>
                        <p className="line-clamp-2 text-xs italic leading-relaxed text-[#E3EFE9]/85">
                          {message.trim()
                            ? `“${message.trim()}”`
                            : 'Your holiday message will appear here on a sealed Christmas card...'}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col-reverse gap-2.5 pt-1 sm:flex-row sm:justify-between">
                    <button
                      type="button"
                      onClick={onClose}
                      className="ct-wishes-glass-control inline-flex min-h-[44px] items-center justify-center rounded-xl px-4 py-2.5 text-xs font-medium text-[#CBE0D6] transition-colors hover:border-[#D6AD43]/35 hover:text-[#F7F3E9]"
                    >
                      Cancel
                    </button>

                    <button
                      type="submit"
                      className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-xs font-semibold transition-all ${
                        liveValidation.valid
                          ? 'bg-gradient-to-r from-[#D6AD43] to-[#E6C35C] text-[#061812] shadow-[0_8px_24px_rgba(214,173,67,0.22)] hover:brightness-105'
                          : 'border border-[#D6AD43]/40 bg-[#D6AD43]/18 text-[#F5D78E] hover:bg-[#D6AD43]/28'
                      }`}
                    >
                      <Eye className="h-4 w-4" />
                      Preview Wish
                    </button>
                  </div>
                </form>
              )}

              {step === 'preview' && (
                <>
                  {submitError && (
                    <div className="mb-3 rounded-xl border border-rose-400/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                      {submitError}
                    </div>
                  )}
                  <WishPreview
                    message={message}
                    senderName={senderName}
                    isAnonymous={isAnonymous}
                    treeTitle={treeTitle}
                    isSubmitting={isSubmitting}
                    isEditing={Boolean(editingWish)}
                    onEdit={() => {
                      setSubmitError('');
                      setStep('compose');
                    }}
                    onSend={handleSendWish}
                  />
                </>
              )}

              {step === 'success' && (
                <WishSuccess
                  treeTitle={treeTitle}
                  wishCount={wishCount}
                  onBackToTree={onClose}
                  onWriteAnother={handleWriteAnother}
                />
              )}
            </>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
