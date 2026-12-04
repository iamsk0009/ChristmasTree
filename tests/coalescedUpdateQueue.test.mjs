import assert from 'node:assert/strict';
import test from 'node:test';
import { createCoalescedUpdateQueue } from '../src/utils/coalescedUpdateQueue.js';

const tick = (ms = 5) => new Promise((resolve) => setTimeout(resolve, ms));

test('coalesces rapid position updates and settles callers with the persisted final payload', async () => {
  const queue = createCoalescedUpdateQueue(5);
  const persisted = [];
  const persist = async ({ updates }) => persisted.push(updates);
  const base = { treeId: 'tree-1', decorationId: 'orn-1' };

  const first = queue.enqueue('tree-1:orn-1', {
    ...base,
    updates: { position: [1, 0, 0] },
  }, persist);
  const last = queue.enqueue('tree-1:orn-1', {
    ...base,
    updates: { position: [2, 0, 0], rotation: [0, 1, 0] },
  }, persist);

  const [firstResult, lastResult] = await Promise.all([first, last]);
  assert.equal(persisted.length, 1);
  assert.deepEqual(persisted[0], {
    position: [2, 0, 0],
    rotation: [0, 1, 0],
  });
  assert.deepEqual(firstResult.updates, persisted[0]);
  assert.deepEqual(lastResult.updates, persisted[0]);
});

test('serializes updates queued during an active write and persists the latest value afterward', async () => {
  const queue = createCoalescedUpdateQueue(0);
  const persisted = [];
  let releaseFirst;
  const firstWrite = new Promise((resolve) => {
    releaseFirst = resolve;
  });
  const persist = async ({ updates }) => {
    persisted.push(updates.position[0]);
    if (persisted.length === 1) await firstWrite;
  };
  const base = { treeId: 'tree-1', decorationId: 'orn-1' };

  const first = queue.enqueue('tree-1:orn-1', {
    ...base,
    updates: { position: [1, 0, 0] },
  }, persist);
  await tick();
  const second = queue.enqueue('tree-1:orn-1', {
    ...base,
    updates: { position: [2, 0, 0] },
  }, persist);
  const third = queue.enqueue('tree-1:orn-1', {
    ...base,
    updates: { position: [3, 0, 0] },
  }, persist);

  releaseFirst();
  await Promise.all([first, second, third]);
  assert.deepEqual(persisted, [1, 3]);
});

test('propagates persistence failures to every caller in a coalesced batch', async () => {
  const queue = createCoalescedUpdateQueue(0);
  const failure = new Error('write failed');
  const persist = async () => {
    throw failure;
  };
  const base = { treeId: 'tree-1', decorationId: 'orn-1' };
  const first = queue.enqueue('tree-1:orn-1', { ...base, updates: { position: [1, 0, 0] } }, persist);
  const second = queue.enqueue('tree-1:orn-1', { ...base, updates: { position: [2, 0, 0] } }, persist);

  await assert.rejects(first, failure);
  await assert.rejects(second, failure);
});
