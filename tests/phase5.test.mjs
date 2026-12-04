import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_FIRESTORE_BATCH_CHUNK_SIZE,
  chunkItems,
  commitChunkedBatchOperations,
} from '../src/utils/firestoreBatch.js';

function createMockBatchHarness({ failOnCommitNumber = null } = {}) {
  const committedBatches = [];
  let commitCalls = 0;

  const createBatch = () => {
    const ops = [];
    return {
      set(ref, data, options) {
        ops.push({ type: 'set', ref, data, options });
      },
      update(ref, data) {
        ops.push({ type: 'update', ref, data });
      },
      delete(ref) {
        ops.push({ type: 'delete', ref });
      },
      async commit() {
        commitCalls += 1;
        if (failOnCommitNumber !== null && commitCalls === failOnCommitNumber) {
          const err = new Error('Simulated chunk failure');
          err.code = 'aborted';
          throw err;
        }
        committedBatches.push(ops);
      },
    };
  };

  return { createBatch, committedBatches };
}

test('chunkItems handles empty arrays and respects max chunk bounds', () => {
  assert.deepEqual(chunkItems([]), []);
  assert.deepEqual(chunkItems(null), []);
  assert.equal(DEFAULT_FIRESTORE_BATCH_CHUNK_SIZE, 400);
});

test('commitChunkedBatchOperations handles empty operation lists without creating batches', async () => {
  const { createBatch, committedBatches } = createMockBatchHarness();
  const count = await commitChunkedBatchOperations({}, createBatch, []);
  assert.equal(count, 0);
  assert.equal(committedBatches.length, 0);
});

test('commitChunkedBatchOperations commits >500 operations across multiple chunks and preserves IDs', async () => {
  const { createBatch, committedBatches } = createMockBatchHarness();
  const operations = Array.from({ length: 850 }, (_, idx) => ({
    type: idx % 3 === 0 ? 'set' : idx % 3 === 1 ? 'update' : 'delete',
    ref: { id: `doc-${idx}`, path: `trees/t1/ornaments/doc-${idx}` },
    data: { id: `doc-${idx}` },
    options: { merge: true },
  }));

  const count = await commitChunkedBatchOperations({}, createBatch, operations);
  assert.equal(count, 850);
  assert.equal(committedBatches.length, 3);
  assert.equal(committedBatches[0].length, 400);
  assert.equal(committedBatches[1].length, 400);
  assert.equal(committedBatches[2].length, 50);
  assert.equal(committedBatches[0][0].ref.id, 'doc-0');
  assert.equal(committedBatches[2][49].ref.id, 'doc-849');
});

test('commitChunkedBatchOperations deduplicates duplicate delete paths', async () => {
  const { createBatch, committedBatches } = createMockBatchHarness();
  const operations = [
    { type: 'delete', ref: { id: 'orn-1', path: 'trees/t1/ornaments/orn-1' } },
    { type: 'delete', ref: { id: 'orn-1', path: 'trees/t1/ornaments/orn-1' } },
    { type: 'delete', ref: { id: 'orn-2', path: 'trees/t1/ornaments/orn-2' } },
  ];

  const count = await commitChunkedBatchOperations({}, createBatch, operations);
  assert.equal(count, 2);
  assert.equal(committedBatches.length, 1);
  assert.equal(committedBatches[0].length, 2);
});

test('commitChunkedBatchOperations reports partial failure accurately and supports retrying remainingOperations', async () => {
  const { createBatch, committedBatches } = createMockBatchHarness({ failOnCommitNumber: 2 });
  const operations = Array.from({ length: 850 }, (_, idx) => ({
    type: 'delete',
    ref: { id: `orn-${idx}`, path: `trees/t1/ornaments/orn-${idx}` },
  }));

  let caughtError = null;
  try {
    await commitChunkedBatchOperations({}, createBatch, operations);
  } catch (err) {
    caughtError = err;
  }

  assert.ok(caughtError, 'Expected second chunk to fail');
  assert.equal(caughtError.committedCount, 400);
  assert.equal(caughtError.failedChunkIndex, 1);
  assert.equal(caughtError.totalOperations, 850);
  assert.equal(caughtError.totalChunks, 3);
  assert.equal(caughtError.remainingOperations.length, 450);
  assert.equal(committedBatches.length, 1);

  // Retry remaining operations on a healthy harness
  const retryHarness = createMockBatchHarness();
  const retryCount = await commitChunkedBatchOperations(
    {},
    retryHarness.createBatch,
    caughtError.remainingOperations
  );
  assert.equal(retryCount, 450);
  assert.equal(retryHarness.committedBatches.length, 2);
  assert.equal(retryHarness.committedBatches[0][0].ref.id, 'orn-400');
  assert.equal(retryHarness.committedBatches[1][49].ref.id, 'orn-849');
});
