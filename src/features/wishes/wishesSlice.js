import { createSelector, createSlice } from '@reduxjs/toolkit';
import { DEFAULT_CHRISTMAS_REVEAL_AT, getWishDisplayStatus, isWishRevealed } from '../../utils/christmasReveal';
import { canViewTreeWishes, generateWishId, getPublicSenderLabel } from '../../utils/wishHelpers';

const WISHES_STORAGE_KEY = 'christmastree_wishes_v1';

const SEEDED_WISHES = [
  {
    id: 'wish_seed_evergreen_01',
    treeId: 'shared-evergreen-circle',
    senderId: 'shared-evergreen-circle-user-001',
    senderName: 'Olivia',
    isAnonymous: false,
    message: 'Wishing everyone in our Evergreen Circle a warm, joyful holiday!',
    ornamentId: null,
    visibility: 'friends',
    revealAt: DEFAULT_CHRISTMAS_REVEAL_AT,
    status: 'locked',
    createdAt: '2026-11-18T14:20:00.000Z',
  },
  {
    id: 'wish_seed_evergreen_02',
    treeId: 'shared-evergreen-circle',
    senderId: 'shared-evergreen-circle-user-002',
    senderName: 'Mason',
    isAnonymous: true,
    message: 'Thankful for all the memories we made together this year.',
    ornamentId: null,
    visibility: 'friends',
    revealAt: DEFAULT_CHRISTMAS_REVEAL_AT,
    status: 'locked',
    createdAt: '2026-11-20T09:15:00.000Z',
  },
  {
    id: 'wish_seed_squad_01',
    treeId: 'shared-christmas-squad',
    senderId: 'shared-christmas-squad-user-002',
    senderName: 'Maya',
    isAnonymous: false,
    message: 'Here is to cozy hot cocoa nights and a bright New Year ahead!',
    ornamentId: null,
    visibility: 'friends',
    revealAt: DEFAULT_CHRISTMAS_REVEAL_AT,
    status: 'locked',
    createdAt: '2026-11-19T18:05:00.000Z',
  },
];

function loadPersistedWishes() {
  try {
    const raw = localStorage.getItem(WISHES_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function persistWishes(wishes) {
  try {
    localStorage.setItem(WISHES_STORAGE_KEY, JSON.stringify(wishes));
  } catch {
    // Ignore storage quota / private-mode errors
  }
}

const initialState = {
  items: loadPersistedWishes() || SEEDED_WISHES,
};

const wishesSlice = createSlice({
  name: 'wishes',
  initialState,
  reducers: {
    addWish(state, action) {
      const payload = action.payload || {};
      const treeId = payload.treeId;
      const senderId = payload.senderId;
      const message = String(payload.message || '').trim();
      if (!treeId || !senderId || message.length < 3) return;

      const id = payload.id || generateWishId();
      if (state.items.some((w) => w.id === id)) return;

      // Guard against rapid duplicate submissions of identical text by the same sender
      const nowMs = Date.now();
      const duplicateRecent = state.items.some(
        (w) =>
          w.treeId === treeId &&
          w.senderId === senderId &&
          w.message === message &&
          nowMs - Date.parse(w.createdAt || 0) < 2000
      );
      if (duplicateRecent) return;

      const isAnonymous = Boolean(payload.isAnonymous);
      const revealAt = payload.revealAt || DEFAULT_CHRISTMAS_REVEAL_AT;

      const newWish = {
        id,
        treeId,
        senderId,
        senderName: isAnonymous ? 'Anonymous' : String(payload.senderName || 'Friend').trim(),
        isAnonymous,
        message,
        ornamentId: payload.ornamentId ?? null,
        visibility: 'friends',
        revealAt,
        status: payload.status || 'locked',
        createdAt: payload.createdAt || new Date().toISOString(),
      };

      state.items.unshift(newWish);
      persistWishes(state.items);
    },
    updateWish(state, action) {
      const { id, actorId, message, senderName, isAnonymous, ornamentId } = action.payload || {};
      const wish = state.items.find((w) => w.id === id);
      if (!wish || !actorId || wish.senderId !== actorId) return;

      if (typeof message === 'string') {
        const trimmed = message.trim();
        if (trimmed.length >= 3 && trimmed.length <= 500) {
          wish.message = trimmed;
        }
      }
      if (typeof isAnonymous === 'boolean') {
        wish.isAnonymous = isAnonymous;
        wish.senderName = isAnonymous
          ? 'Anonymous'
          : String(senderName || wish.senderName || 'Friend').trim();
      } else if (typeof senderName === 'string' && !wish.isAnonymous) {
        const trimmedName = senderName.trim();
        if (trimmedName) wish.senderName = trimmedName;
      }
      if (ornamentId !== undefined) {
        wish.ornamentId = ornamentId;
      }

      persistWishes(state.items);
    },
    deleteWish(state, action) {
      const { id, actorId } = action.payload || {};
      const wish = state.items.find((w) => w.id === id);
      if (!wish || !actorId || wish.senderId !== actorId) return;

      state.items = state.items.filter((w) => w.id !== id);
      persistWishes(state.items);
    },
    updateWishStatus(state, action) {
      const { id, status } = action.payload || {};
      const wish = state.items.find((w) => w.id === id);
      if (!wish || !status) return;
      wish.status = status;
      persistWishes(state.items);
    },
  },
});

export const { addWish, updateWish, deleteWish, updateWishStatus } = wishesSlice.actions;

export const selectAllWishes = (state) => state.wishes?.items || [];

export const makeSelectTreeWishes = () =>
  createSelector(
    [selectAllWishes, (_state, treeId) => treeId],
    (items, treeId) => {
      if (!treeId) return [];
      return items.filter((w) => w.treeId === treeId);
    }
  );

/**
 * Returns sanitized wishes ONLY when the current user is a member of the tree's friends group.
 * Before December 25, message text is masked as null; anonymous sender names are never exposed.
 */
export function selectAuthorizedTreeWishes(state, tree, currentUserId, now = new Date()) {
  if (!tree || !canViewTreeWishes(tree, currentUserId)) {
    return [];
  }
  const treeId = tree.sharedTreeId || tree.id;
  const items = selectAllWishes(state).filter((w) => w.treeId === treeId);

  return items.map((wish) => {
    const revealed = isWishRevealed(wish, now);
    return {
      id: wish.id,
      treeId: wish.treeId,
      senderId: wish.senderId,
      publicSenderName: getPublicSenderLabel(wish),
      isAnonymous: Boolean(wish.isAnonymous),
      message: revealed ? wish.message : null,
      ornamentId: wish.ornamentId ?? null,
      visibility: wish.visibility || 'friends',
      revealAt: wish.revealAt || DEFAULT_CHRISTMAS_REVEAL_AT,
      status: getWishDisplayStatus(wish, now),
      isRevealed: revealed,
      createdAt: wish.createdAt,
    };
  });
}

const EMPTY_WISHES = [];

export const makeSelectAuthorizedTreeWishes = () =>
  createSelector(
    [
      selectAllWishes,
      (_state, tree) => tree,
      (_state, _tree, currentUserId) => currentUserId,
    ],
    (items, tree, currentUserId) => {
      if (!tree || !canViewTreeWishes(tree, currentUserId)) {
        return EMPTY_WISHES;
      }
      const treeId = tree.sharedTreeId || tree.id;
      const now = new Date();
      return items
        .filter((w) => w.treeId === treeId)
        .map((wish) => {
          const revealed = isWishRevealed(wish, now);
          return {
            id: wish.id,
            treeId: wish.treeId,
            senderId: wish.senderId,
            publicSenderName: getPublicSenderLabel(wish),
            isAnonymous: Boolean(wish.isAnonymous),
            message: revealed ? wish.message : null,
            ornamentId: wish.ornamentId ?? null,
            visibility: wish.visibility || 'friends',
            revealAt: wish.revealAt || DEFAULT_CHRISTMAS_REVEAL_AT,
            status: getWishDisplayStatus(wish, now),
            isRevealed: revealed,
            createdAt: wish.createdAt,
          };
        });
    }
  );

export function selectWishCountForTree(state, tree) {
  if (!tree) return 0;
  const treeId = tree.sharedTreeId || tree.id;
  return selectAllWishes(state).filter((w) => w.treeId === treeId).length;
}

export default wishesSlice.reducer;
