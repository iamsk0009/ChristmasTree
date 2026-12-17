import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_TOAST_DURATIONS,
  TOAST_FADE_OUT_MS,
  createToastTimerController,
  resolveToastDuration,
} from '../src/utils/toastTimers.js';

test('FestiveToast variant durations and 300ms fade-out timing', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });

  const cases = [
    ['success', 3000],
    ['info', 4000],
    ['warning', 5000],
    ['error', 5000],
  ];

  for (const [variant, expectedMs] of cases) {
    assert.equal(DEFAULT_TOAST_DURATIONS[variant], expectedMs);
    assert.equal(resolveToastDuration(variant), expectedMs);

    let exits = 0;
    let dismissed = 0;
    const controller = createToastTimerController({
      onStartExit: () => {
        exits += 1;
      },
      onFinishDismiss: () => {
        dismissed += 1;
      },
    });

    controller.schedule(variant, undefined);
    t.mock.timers.tick(expectedMs - 1);
    assert.equal(exits, 0);
    assert.equal(dismissed, 0);

    t.mock.timers.tick(1);
    assert.equal(exits, 1);
    assert.equal(dismissed, 0);

    t.mock.timers.tick(TOAST_FADE_OUT_MS - 1);
    assert.equal(dismissed, 0);

    t.mock.timers.tick(1);
    assert.equal(dismissed, 1);
  }
});

test('FestiveToast preserves duration=0, prevents duplicate dismisses, and clears stale timers', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });

  let exits = 0;
  let dismissed = 0;
  const controller = createToastTimerController({
    onStartExit: () => {
      exits += 1;
    },
    onFinishDismiss: () => {
      dismissed += 1;
    },
  });

  // duration=0 requires manual dismissal
  controller.schedule('warning', 0);
  t.mock.timers.tick(10000);
  assert.equal(exits, 0);
  assert.equal(dismissed, 0);

  // Manual trigger + duplicate click only dismisses once after 300ms
  controller.triggerDismiss();
  controller.triggerDismiss();
  assert.equal(exits, 1);
  t.mock.timers.tick(TOAST_FADE_OUT_MS);
  assert.equal(dismissed, 1);

  // Replacing toast clears previous timer and restarts full duration
  controller.schedule('success', undefined);
  t.mock.timers.tick(2000);
  controller.schedule('error', undefined);
  t.mock.timers.tick(3000);
  assert.equal(exits, 1);
  t.mock.timers.tick(2000);
  assert.equal(exits, 2);
  t.mock.timers.tick(TOAST_FADE_OUT_MS);
  assert.equal(dismissed, 2);

  // Unmount cleanup cancels pending timers
  controller.schedule('info', undefined);
  controller.clearAll();
  t.mock.timers.tick(10000);
  assert.equal(exits, 2);
  assert.equal(dismissed, 2);
});
