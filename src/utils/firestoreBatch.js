export const DEFAULT_FIRESTORE_BATCH_CHUNK_SIZE = 400;

/**
 * Splits an array of items into sequential chunks safe for Firestore's
 * 500-operation writeBatch limit.
 */
export function chunkItems(items = [], chunkSize = DEFAULT_FIRESTORE_BATCH_CHUNK_SIZE) {
  if (!Array.isArray(items) || items.length === 0) return [];
  const size = Math.max(1, Math.min(450, Number(chunkSize) || DEFAULT_FIRESTORE_BATCH_CHUNK_SIZE));
  const chunks = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

/**
 * Executes an ordered list of batch operation descriptors ({ type: 'set' | 'update' | 'delete', ref, data?, options? })
 * across sequential Firestore writeBatch commits of at most `chunkSize` operations each.
 * Multiple batches are sequential (not a single atomic transaction); partial failures report
 * committedCount, failedChunkIndex, totalOperations, and remainingOperations for safe retry.
 */
export async function commitChunkedBatchOperations(
  firestoreDb,
  createBatch,
  operations = [],
  chunkSize = DEFAULT_FIRESTORE_BATCH_CHUNK_SIZE
) {
  const deduped = [];
  const seenDeletePaths = new Set();
  for (const op of operations) {
    if (!op || !op.ref) continue;
    if (op.type === 'delete' && typeof op.ref?.path === 'string') {
      if (seenDeletePaths.has(op.ref.path)) continue;
      seenDeletePaths.add(op.ref.path);
    }
    deduped.push(op);
  }

  const chunks = chunkItems(deduped, chunkSize);
  let committedCount = 0;
  for (let i = 0; i < chunks.length; i += 1) {
    const batch = createBatch(firestoreDb);
    for (const op of chunks[i]) {
      if (op.type === 'set') {
        if (op.options) batch.set(op.ref, op.data, op.options);
        else batch.set(op.ref, op.data);
      } else if (op.type === 'update') {
        batch.update(op.ref, op.data);
      } else if (op.type === 'delete') {
        batch.delete(op.ref);
      }
    }
    try {
      await batch.commit();
      committedCount += chunks[i].length;
    } catch (err) {
      const wrapped = new Error(
        `Firestore batch chunk ${i + 1}/${chunks.length} failed after committing ${committedCount} operations: ${err?.message || 'Unknown error'}`
      );
      wrapped.code = err?.code;
      wrapped.committedCount = committedCount;
      wrapped.failedChunkIndex = i;
      wrapped.totalOperations = deduped.length;
      wrapped.totalChunks = chunks.length;
      wrapped.remainingOperations = deduped.slice(committedCount);
      throw wrapped;
    }
  }
  return committedCount;
}
