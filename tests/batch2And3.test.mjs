import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  deletePersonalWorkspaceSnapshot,
  loadPersonalWorkspaceSnapshot,
  migrateLegacyGlobalPersonalStorage,
  savePersonalWorkspaceSnapshot,
} from '../src/utils/personalWorkspaceStorage.js';
import {
  chunkItems,
  commitChunkedBatchOperations,
} from '../src/utils/firestoreBatch.js';

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem(k) {
      return map.has(k) ? map.get(k) : null;
    },
    setItem(k, v) {
      map.set(k, String(v));
    },
    removeItem(k) {
      map.delete(k);
    },
  };
}

describe('Batch 3: Personal Tree Storage Isolation & Migration', () => {
  it('isolates Personal Tree A and Personal Tree B without cross-overwrites', () => {
    const storage = createMemoryStorage();
    savePersonalWorkspaceSnapshot(
      'personal_A',
      {
        tree: { styleId: 'classic-tree', scale: 1.1 },
        ornaments: { items: [{ id: 'orn-a1', catalogId: 'classic-bauble' }], lights: {} },
        topper: { type: 'golden-star' },
        environment: { preset: 'classic-red' },
      },
      storage
    );
    savePersonalWorkspaceSnapshot(
      'personal_B',
      {
        tree: { styleId: 'snowy-tree', scale: 0.9 },
        ornaments: { items: [{ id: 'orn-b1', catalogId: 'golden-bell' }], lights: {} },
        topper: { type: 'none' },
        environment: { preset: 'winter-snow' },
      },
      storage
    );

    const loadedA = loadPersonalWorkspaceSnapshot('personal_A', storage);
    const loadedB = loadPersonalWorkspaceSnapshot('personal_B', storage);
    assert.equal(loadedA.tree.styleId, 'classic-tree');
    assert.equal(loadedA.ornaments.items[0].id, 'orn-a1');
    assert.equal(loadedB.tree.styleId, 'snowy-tree');
    assert.equal(loadedB.ornaments.items[0].id, 'orn-b1');

    deletePersonalWorkspaceSnapshot('personal_A', storage);
    assert.equal(loadPersonalWorkspaceSnapshot('personal_A', storage), null);
    assert.equal(loadPersonalWorkspaceSnapshot('personal_B', storage).tree.styleId, 'snowy-tree');
  });

  it('migrates legacy global keys only to the owning tree ID and never overwrites existing per-tree data', () => {
    const storage = createMemoryStorage({
      christmastree_active_personal_id_v1: 'personal_A',
      christmastree_tree_v1: JSON.stringify({ styleId: 'luxury-tree', scale: 1.2 }),
      christmastree_ornaments_v1: JSON.stringify({ items: [{ id: 'legacy-1' }], lights: {} }),
    });

    // Non-owning tree B must not receive A's legacy data
    assert.equal(migrateLegacyGlobalPersonalStorage('personal_B', storage), null);
    assert.ok(storage.getItem('christmastree_tree_v1'));

    // Owning tree A receives migration and clears legacy keys after verification
    const migratedA = migrateLegacyGlobalPersonalStorage('personal_A', storage);
    assert.equal(migratedA.tree.styleId, 'luxury-tree');
    assert.equal(migratedA.ornaments.items[0].id, 'legacy-1');
    assert.equal(storage.getItem('christmastree_tree_v1'), null);
  });
});

describe('Batch 3: Firestore Batch Chunking (>500 Operations)', () => {
  it('chunks 520 operations into 400 + 120 and commits sequentially', async () => {
    const ops = Array.from({ length: 520 }, (_, idx) => ({
      type: idx % 2 === 0 ? 'set' : 'delete',
      ref: { id: `orn-${idx}` },
      data: { id: `orn-${idx}` },
    }));

    const chunks = chunkItems(ops, 400);
    assert.equal(chunks.length, 2);
    assert.equal(chunks[0].length, 400);
    assert.equal(chunks[1].length, 120);

    const committedBatches = [];
    const total = await commitChunkedBatchOperations(
      {},
      () => {
        const batchOps = [];
        return {
          set(ref, data) {
            batchOps.push({ type: 'set', ref, data });
          },
          delete(ref) {
            batchOps.push({ type: 'delete', ref });
          },
          async commit() {
            committedBatches.push(batchOps.length);
          },
        };
      },
      ops
    );

    assert.equal(total, 520);
    assert.deepEqual(committedBatches, [400, 120]);
  });

  it('reports partial failure clearly with committedCount and failedChunkIndex', async () => {
    const ops = Array.from({ length: 450 }, (_, idx) => ({
      type: 'delete',
      ref: { id: `orn-${idx}` },
    }));
    let batchNum = 0;

    await assert.rejects(
      () =>
        commitChunkedBatchOperations(
          {},
          () => {
            batchNum += 1;
            const current = batchNum;
            return {
              set() {},
              delete() {},
              async commit() {
                if (current === 2) {
                  throw new Error('Simulated chunk 2 failure');
                }
              },
            };
          },
          ops
        ),
      (err) => {
        assert.equal(err.committedCount, 400);
        assert.equal(err.failedChunkIndex, 1);
        assert.match(err.message, /batch chunk 2\/2 failed after committing 400 operations/i);
        return true;
      }
    );
  });
});
