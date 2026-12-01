import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { getInitialWordWrap, initWordWrapToggle } from '../src/word-wrap.js';

function withGlobals(overrides, fn) {
  const previous = new Map();
  for (const [key, val] of Object.entries(overrides)) {
    previous.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    Object.defineProperty(globalThis, key, { value: val, configurable: true, writable: true });
  }
  return Promise.resolve()
    .then(fn)
    .finally(() => {
      for (const [key, desc] of previous.entries()) {
        if (desc) Object.defineProperty(globalThis, key, desc);
        else delete globalThis[key];
      }
    });
}

function createFakeEnv(initialValue = null) {
  const store = new Map();
  if (initialValue !== null) store.set('minimalist-code.wordWrap', initialValue);
  const windowListeners = new Map();
  const buttonListeners = new Map();
  const buttonAttrs = new Map();
  const editorOptions = [];
  const actions = [];
  let editorFocused = 0;

  const button = {
    title: '',
    setAttribute: (k, v) => buttonAttrs.set(k, v),
    getAttribute: (k) => buttonAttrs.get(k),
    addEventListener: (type, fn) => buttonListeners.set(type, fn)
  };

  const editor = {
    updateOptions: (opts) => editorOptions.push(opts),
    addAction: (action) => actions.push(action),
    focus: () => { editorFocused += 1; }
  };

  const monaco = {
    KeyMod: { Alt: 512 },
    KeyCode: { KeyZ: 56 }
  };

  const win = {
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v))
    },
    addEventListener: (type, fn) => {
      if (!windowListeners.has(type)) windowListeners.set(type, []);
      windowListeners.get(type).push(fn);
    }
  };

  return {
    store,
    windowListeners,
    buttonListeners,
    buttonAttrs,
    editorOptions,
    actions,
    button,
    editor,
    monaco,
    win,
    getEditorFocused: () => editorFocused
  };
}

describe('getInitialWordWrap', () => {
  test('defaults to off and restores saved on/off value', async () => {
    const envDefault = createFakeEnv(null);
    await withGlobals({ window: envDefault.win }, () => {
      assert.equal(getInitialWordWrap(), 'off');
    });

    const envSaved = createFakeEnv('on');
    await withGlobals({ window: envSaved.win }, () => {
      assert.equal(getInitialWordWrap(), 'on');
    });

    const envInvalid = createFakeEnv('bogus');
    await withGlobals({ window: envInvalid.win }, () => {
      assert.equal(getInitialWordWrap(), 'off');
    });
  });
});

describe('initWordWrapToggle', () => {
  test('toggles via button click, persists setting, and returns focus on mouse click', async () => {
    const env = createFakeEnv(null);
    const toggled = [];

    await withGlobals({ window: env.win }, () => {
      initWordWrapToggle(env.monaco, env.editor, env.button, {
        onToggle: (enabled) => toggled.push(enabled)
      });

      assert.deepEqual(env.editorOptions, [{ wordWrap: 'off' }]);
      assert.equal(env.buttonAttrs.get('aria-pressed'), 'false');

      env.buttonListeners.get('click')({ detail: 1 });
      assert.deepEqual(env.editorOptions, [{ wordWrap: 'off' }, { wordWrap: 'on' }]);
      assert.equal(env.store.get('minimalist-code.wordWrap'), 'on');
      assert.equal(env.buttonAttrs.get('aria-pressed'), 'true');
      assert.equal(env.getEditorFocused(), 1);
      assert.deepEqual(toggled, [true]);
    });
  });

  test('registers Command Palette action and handles Alt+Z keybinding', async () => {
    const env = createFakeEnv('off');
    const toggled = [];

    await withGlobals({ window: env.win }, () => {
      initWordWrapToggle(env.monaco, env.editor, env.button, {
        onToggle: (enabled) => toggled.push(enabled)
      });

      assert.equal(env.actions.length, 1);
      assert.equal(env.actions[0].id, 'workbench.action.toggleWordWrap');
      assert.deepEqual(env.actions[0].keybindings, [512 | 56]);

      const keydown = env.windowListeners.get('keydown')[0];
      let prevented = false;
      let stopped = false;

      // Ignore modified combos like Ctrl+Alt+Z
      keydown({
        isComposing: false,
        ctrlKey: true,
        metaKey: false,
        shiftKey: false,
        altKey: true,
        code: 'KeyZ',
        key: 'z',
        preventDefault: () => { prevented = true; },
        stopPropagation: () => { stopped = true; }
      });
      assert.equal(prevented, false);
      assert.deepEqual(toggled, []);

      // Handle Alt+Z (including macOS Option+Z where key is 'Ω' but code is 'KeyZ')
      keydown({
        isComposing: false,
        ctrlKey: false,
        metaKey: false,
        shiftKey: false,
        altKey: true,
        code: 'KeyZ',
        key: 'Ω',
        preventDefault: () => { prevented = true; },
        stopPropagation: () => { stopped = true; }
      });
      assert.equal(prevented, true);
      assert.equal(stopped, true);
      assert.deepEqual(toggled, [true]);
      assert.equal(env.store.get('minimalist-code.wordWrap'), 'on');
    });
  });
});
