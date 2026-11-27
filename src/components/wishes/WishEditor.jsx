import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, ArrowRight, Eye, Sparkles, X } from 'lucide-react';
import { useAppDispatch } from '../../app/hooks';
import { addWish, updateWish } from '../../features/wishes/wishesSlice';
import {
  addWishOrnament,
  updateWishOrnament,
} from '../../features/savedTrees/savedTreesSlice';
import { ORNAMENT_ITEMS } from '../../data/decorationCatalog';
import { DEFAULT_CHRISTMAS_REVEAL_AT } from '../../utils/christmasReveal';
import { generateWishId, validateWishInput } from '../../utils/wishHelpers';
import { placeWishOrnamentOnTree } from '../../utils/wishOrnamentPlacement';
import WishMessageInput from './WishMessageInput';
import WishSenderInput from './WishSenderInput';
import WishOrnamentPicker from './WishOrnamentPicker';
import WishPreview from './WishPreview';
import WishSuccess from './WishSuccess';

export default function WishEditor({
  isOpen,
  sharedTree,
  currentUser,
  wishCount = 0,
  editingWish = null,
  onClose,
}) {
  const dispatch = useAppDispatch();

  const [step, setStep] = useState('ornament'); // 'ornament' | 'compose' | 'preview' | 'success'
  const [message, setMessage] = useState('');
  const [senderName, setSenderName] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [selectedOrnamentId, setSelectedOrnamentId] = useState(null);
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setStep('ornament');
    setErrors({});
    setIsSubmitting(false);

    if (editingWish) {
      setMessage(editingWish.message || '');
      setIsAnonymous(Boolean(editingWish.isAnonymous));
      setSelectedOrnamentId(editingWish.ornamentId || null);
      setSenderName(
        editingWish.isAnonymous
          ? currentUser?.name || ''
          : editingWish.publicSenderName || currentUser?.name || ''
      );
    } else {
      setMessage('');
      setIsAnonymous(false);
      setSelectedOrnamentId(null);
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
  const treeTitle = sharedTree.groupName || 'Shared Christmas Tree';

  const handleGoToCompose = () => {
    if (!selectedOrnamentId || !ORNAMENT_ITEMS.some((o) => o.id === selectedOrnamentId)) {
      setErrors((prev) => ({
        ...prev,
        ornament: 'Please select one free ornament for the shared tree.',
      }));
      return;
    }
    setErrors((prev) => ({ ...prev, ornament: undefined }));
    setStep('compose');
  };

  const handleGoToPreview = (e) => {
    e?.preventDefault();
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

  const handleSendWish = () => {
    if (isSubmitting) return;
    const result = validateWishInput({ message, senderName, isAnonymous });
    if (!result.valid) {
      setErrors(result.errors);
      setStep('compose');
      return;
    }
    const chosenOrnament = ORNAMENT_ITEMS.find((o) => o.id === selectedOrnamentId);
    if (!chosenOrnament) {
      setErrors((prev) => ({
        ...prev,
        ornament: 'Please select one free ornament for the shared tree.',
      }));
      setStep('ornament');
      return;
    }

    setIsSubmitting(true);

    const existingAll = [
      ...(sharedTree.decorations || []),
      ...(sharedTree.wishDecorations || []),
    ];

    if (editingWish) {
      dispatch(
        updateWish({
          id: editingWish.id,
          actorId: currentUser.id,
          message: result.sanitized.message,
          senderName: result.sanitized.senderName,
          isAnonymous,
          ornamentId: chosenOrnament.id,
        })
      );

      const hasExistingOrnament = (sharedTree.wishDecorations || []).some(
        (wd) => wd.wishId === editingWish.id
      );

      if (hasExistingOrnament) {
        dispatch(
          updateWishOrnament({
            sharedTreeId: treeId,
            wishId: editingWish.id,
            updates: {
              ornamentId: chosenOrnament.id,
              decorationType: chosenOrnament.shape,
              shape: chosenOrnament.shape,
              name: chosenOrnament.name,
              color: chosenOrnament.defaultColor,
              metalness: chosenOrnament.metalness,
              roughness: chosenOrnament.roughness,
              contributorName: isAnonymous ? 'Anonymous' : result.sanitized.senderName,
            },
          })
        );
      } else {
        const wishDecoration = {
          ...placeWishOrnamentOnTree({
            wishId: editingWish.id,
            treeId,
            ornamentId: chosenOrnament.id,
            contributorId: currentUser.id,
            existingDecorations: existingAll,
            widthScale: sharedTree.treeConfiguration?.widthScale ?? 1,
          }),
          contributorName: isAnonymous ? 'Anonymous' : result.sanitized.senderName,
        };
        dispatch(addWishOrnament({ sharedTreeId: treeId, wishDecoration }));
      }

      setIsSubmitting(false);
      onClose?.();
      return;
    }

    const newWishId = generateWishId();
    const wishDecoration = {
      ...placeWishOrnamentOnTree({
        wishId: newWishId,
        treeId,
        ornamentId: chosenOrnament.id,
        contributorId: currentUser.id,
        existingDecorations: existingAll,
        widthScale: sharedTree.treeConfiguration?.widthScale ?? 1,
      }),
      contributorName: isAnonymous ? 'Anonymous' : result.sanitized.senderName,
    };

    dispatch(
      addWish({
        id: newWishId,
        treeId,
        senderId: currentUser.id,
        senderName: result.sanitized.senderName,
        isAnonymous,
        message: result.sanitized.message,
        ornamentId: chosenOrnament.id,
        visibility: 'friends',
        revealAt: DEFAULT_CHRISTMAS_REVEAL_AT,
        status: 'locked',
        createdAt: new Date().toISOString(),
      })
    );

    dispatch(addWishOrnament({ sharedTreeId: treeId, wishDecoration }));

    setIsSubmitting(false);
    setStep('success');
  };

  const handleWriteAnother = () => {
    setMessage('');
    setSelectedOrnamentId(null);
    setErrors({});
    setIsSubmitting(false);
    setStep('ornament');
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
      className="fixed inset-0 z-[120] flex items-stretch justify-center bg-[#030D10]/85 md:items-center md:p-4"
    >
      <div className="relative flex h-dvh w-full flex-col overflow-hidden bg-[#071C16] text-[#F7F3E9] md:h-auto md:max-h-[90vh] md:max-w-2xl md:rounded-3xl md:border md:border-[#D6AD43]/30 md:shadow-[0_28px_70px_rgba(0,0,0,0.65)]">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-[#F7F3E9]/10 bg-[#061812]/95 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#D6AD43]/35 bg-[#D6AD43]/12">
              <Sparkles className="h-4 w-4 text-[#D6AD43]" />
            </span>
            <div>
              <h2 className="font-editorial text-lg font-semibold leading-tight text-[#F7F3E9]">
                {editingWish ? 'Edit Your Wish' : 'Text Wish Studio'}
              </h2>
              <p className="text-[11px] text-[#8BA399]">
                {treeTitle} · Friends-only Christmas reveal
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close wish studio"
            className="flex h-8 w-8 items-center justify-center rounded-full text-[#8BA399] transition-colors hover:bg-white/10 hover:text-[#F7F3E9]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="ct-scroll flex-1 overflow-y-auto px-5 py-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:px-6">
          {step === 'ornament' && (
            <div className="space-y-5">
              <WishOrnamentPicker
                selectedOrnamentId={selectedOrnamentId}
                onSelectOrnament={(id) => {
                  setSelectedOrnamentId(id);
                  if (errors.ornament) setErrors((prev) => ({ ...prev, ornament: undefined }));
                }}
                error={errors.ornament}
              />

              <div className="flex flex-col-reverse gap-2.5 pt-1 sm:flex-row sm:justify-between">
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#F7F3E9]/15 px-4 py-2.5 text-xs font-medium text-[#8BA399] transition-colors hover:text-[#F7F3E9]"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={handleGoToCompose}
                  className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-xs font-semibold transition-all ${
                    selectedOrnamentId
                      ? 'bg-[#D6AD43] text-[#061812] hover:bg-[#E7C66E]'
                      : 'border border-[#D6AD43]/40 bg-[#D6AD43]/20 text-[#F5D78E] hover:bg-[#D6AD43]/30'
                  }`}
                >
                  <span>Write Wish</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {step === 'compose' && (
            <form onSubmit={handleGoToPreview} className="space-y-5">
              <WishMessageInput
                value={message}
                onChange={(val) => {
                  setMessage(val);
                  if (errors.message) setErrors((prev) => ({ ...prev, message: undefined }));
                }}
                error={errors.message}
                ornamentId={selectedOrnamentId}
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

              {/* Compact Live Preview Strip */}
              <div className="rounded-xl border border-[#F7F3E9]/10 bg-[#051816]/75 p-3.5">
                <div className="mb-1.5 flex items-center justify-between text-[10.5px] uppercase tracking-[0.14em] text-[#D6AD43]">
                  <span>Live Card Preview</span>
                  <span>{isAnonymous ? 'Anonymous' : senderName.trim() || 'Your Name'}</span>
                </div>
                <p className="line-clamp-2 text-xs italic text-[#F7F3E9]/75">
                  {message.trim()
                    ? `“${message.trim()}”`
                    : 'Your holiday message will appear here on a sealed Christmas card...'}
                </p>
              </div>

              <div className="flex flex-col-reverse gap-2.5 pt-1 sm:flex-row sm:justify-between">
                <button
                  type="button"
                  onClick={() => setStep('ornament')}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#F7F3E9]/15 px-4 py-2.5 text-xs font-medium text-[#F7F3E9] transition-colors hover:border-[#D6AD43]/40"
                >
                  <ArrowLeft className="h-4 w-4 text-[#D6AD43]" />
                  Change Ornament
                </button>

                <button
                  type="submit"
                  className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-xs font-semibold transition-all ${
                    liveValidation.valid
                      ? 'bg-[#D6AD43] text-[#061812] hover:bg-[#E7C66E]'
                      : 'border border-[#D6AD43]/40 bg-[#D6AD43]/20 text-[#F5D78E] hover:bg-[#D6AD43]/30'
                  }`}
                >
                  <Eye className="h-4 w-4" />
                  Preview Wish
                </button>
              </div>
            </form>
          )}

          {step === 'preview' && (
            <WishPreview
              message={message}
              senderName={senderName}
              isAnonymous={isAnonymous}
              ornamentId={selectedOrnamentId}
              treeTitle={treeTitle}
              isSubmitting={isSubmitting}
              isEditing={Boolean(editingWish)}
              onEdit={() => setStep('compose')}
              onSend={handleSendWish}
            />
          )}

          {step === 'success' && (
            <WishSuccess
              treeTitle={treeTitle}
              wishCount={wishCount}
              ornamentId={selectedOrnamentId}
              onBackToTree={onClose}
              onWriteAnother={handleWriteAnother}
            />
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
