/**
 * Coalesces rapid updates for the same entity and persists them sequentially.
 * Each caller settles with the combined payload that was actually persisted.
 */
export function createCoalescedUpdateQueue(delayMs = 100) {
  const entries = new Map();

  const schedule = (key, entry, delay = delayMs) => {
    if (entry.timer !== null) clearTimeout(entry.timer);
    entry.timer = setTimeout(() => {
      entry.timer = null;
      void flush(key, entry);
    }, delay);
  };

  const flush = async (key, entry) => {
    if (entry.inFlight || !entry.next) return;
    const batch = entry.next;
    entry.next = null;
    entry.inFlight = true;
    try {
      await batch.persist({ ...batch.payload, updates: batch.updates });
      batch.waiters.forEach((waiter) =>
        waiter.resolve({ ...batch.payload, updates: batch.updates })
      );
    } catch (error) {
      batch.waiters.forEach((waiter) => waiter.reject(error));
    } finally {
      entry.inFlight = false;
      if (entry.next) {
        // Updates queued during an in-flight write form the next persisted state.
        schedule(key, entry, 0);
      } else {
        entries.delete(key);
      }
    }
  };

  return {
    enqueue(key, payload, persist) {
      let entry = entries.get(key);
      if (!entry) {
        entry = { timer: null, inFlight: false, next: null };
        entries.set(key, entry);
      }

      if (!entry.next) {
        entry.next = { payload, persist, updates: {}, waiters: [] };
      }
      entry.next.payload = payload;
      entry.next.persist = persist;
      entry.next.updates = { ...entry.next.updates, ...(payload.updates || {}) };

      const result = new Promise((resolve, reject) => {
        entry.next.waiters.push({ resolve, reject });
      });
      schedule(key, entry);
      return result;
    },
  };
}
