export const WISH_MIN_LENGTH = 3;
export const WISH_MAX_LENGTH = 500;
export const SENDER_NAME_MAX_LENGTH = 40;

export function generateWishId() {
  return `wish_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function validateWishInput({ message = '', senderName = '', isAnonymous = false }) {
  const trimmedMessage = String(message).trim();
  const trimmedSender = String(senderName).trim();
  const errors = {};

  if (!trimmedMessage) {
    errors.message = 'Please write a Christmas wish before continuing.';
  } else if (trimmedMessage.length < WISH_MIN_LENGTH) {
    errors.message = `Your wish must be at least ${WISH_MIN_LENGTH} characters.`;
  } else if (trimmedMessage.length > WISH_MAX_LENGTH) {
    errors.message = `Your wish must be ${WISH_MAX_LENGTH} characters or fewer.`;
  }

  if (!isAnonymous) {
    if (!trimmedSender) {
      errors.senderName = 'Please enter your name or enable "Hide my name".';
    } else if (trimmedSender.length > SENDER_NAME_MAX_LENGTH) {
      errors.senderName = `Name must be ${SENDER_NAME_MAX_LENGTH} characters or fewer.`;
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    sanitized: {
      message: trimmedMessage,
      senderName: isAnonymous ? 'Anonymous' : trimmedSender,
    },
  };
}

/**
 * Returns the public display label for a wish sender.
 * Never exposes the hidden sender name when isAnonymous is true.
 */
export function getPublicSenderLabel(wish) {
  if (!wish) return 'Friend';
  if (wish.isAnonymous) return 'Anonymous';
  return wish.senderName?.trim() || 'Friend';
}

/**
 * Only the original sender may edit or delete their own wish.
 * Tree owners cannot silently claim or edit another member's wish.
 */
export function canManageWish(wish, currentUserId) {
  return Boolean(wish && currentUserId && wish.senderId === currentUserId);
}

/**
 * Verifies friends-group membership on the shared tree.
 * Possession of a shared URL alone does not grant membership.
 */
export function canViewTreeWishes(tree, currentUserId) {
  if (!tree || !currentUserId) return false;
  if (tree.ownerId === currentUserId) return true;
  return (tree.members || []).some((m) => m.id === currentUserId);
}
