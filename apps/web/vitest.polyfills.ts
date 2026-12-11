// This runs before vitest.setup.ts, which loads React: React decides which animation event names to
// listen for when it loads, and does not listen for `animationend` unless the browser has
// AnimationEvent, which jsdom does not. Without this, onAnimationEnd handlers never run in tests.
globalThis.AnimationEvent ??= class AnimationEvent extends Event {} as unknown as typeof AnimationEvent;