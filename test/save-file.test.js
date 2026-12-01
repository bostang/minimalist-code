import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { getFileTypeInfo, suggestedFileName, saveNotesAsFile } from '../src/save-file.js';

const fakeEditor = (value, languageId) => ({
  getModel: () => (value === null ? null : {
    getValue: () => value,
    getLanguageId: () => languageId
  })
});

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

describe('getFileTypeInfo & suggestedFileName', () => {
  test('maps known languages to expected extensions and falls back to plaintext', () => {
    assert.equal(suggestedFileName('plaintext'), 'notes.txt');
    assert.equal(suggestedFileName('markdown'), 'notes.md');
    assert.equal(suggestedFileName('python'), 'notes.py');
    assert.equal(suggestedFileName('javascript'), 'notes.js');
    assert.equal(suggestedFileName('unknown-lang'), 'notes.txt');
    assert.equal(getFileTypeInfo('json').mime, 'application/json');
  });
});

describe('saveNotesAsFile', () => {
  test('uses showSaveFilePicker when available and reports chosen filename', async () => {
    let written = null;
    let closed = false;
    let pickerOptions = null;
    const saved = [];

    await withGlobals(
      {
        window: {
          showSaveFilePicker: async (opts) => {
            pickerOptions = opts;
            return {
              name: 'my-notes.md',
              createWritable: async () => ({
                write: async (data) => { written = data; },
                close: async () => { closed = true; }
              })
            };
          }
        }
      },
      async () => {
        await saveNotesAsFile(fakeEditor('# Hello', 'markdown'), {
          onSaved: (name) => saved.push(name)
        });
      }
    );

    assert.equal(pickerOptions.suggestedName, 'notes.md');
    assert.deepEqual(pickerOptions.types[0].accept, { 'text/markdown': ['.md'] });
    assert.equal(written, '# Hello');
    assert.equal(closed, true);
    assert.deepEqual(saved, ['my-notes.md']);
  });

  test('ignores AbortError when user cancels the file picker', async () => {
    const saved = [];
    const errors = [];

    await withGlobals(
      {
        window: {
          showSaveFilePicker: async () => {
            const err = new Error('User cancelled');
            err.name = 'AbortError';
            throw err;
          }
        }
      },
      async () => {
        await saveNotesAsFile(fakeEditor('draft', 'plaintext'), {
          onSaved: (name) => saved.push(name),
          onError: (msg) => errors.push(msg)
        });
      }
    );

    assert.deepEqual(saved, []);
    assert.deepEqual(errors, []);
  });

  test('falls back to Blob download when showSaveFilePicker is absent', async () => {
    const clicked = [];
    const revoked = [];
    const saved = [];
    const fakeLink = {
      href: '',
      download: '',
      style: {},
      click() { clicked.push({ href: this.href, download: this.download }); },
      remove() {}
    };

    await withGlobals(
      {
        window: {},
        document: {
          createElement: () => fakeLink,
          body: { appendChild: () => {} }
        },
        URL: {
          createObjectURL: () => 'blob:mock-url',
          revokeObjectURL: (url) => revoked.push(url)
        }
      },
      async () => {
        await saveNotesAsFile(fakeEditor('{"ok":true}', 'json'), {
          onSaved: (name) => saved.push(name)
        });
      }
    );

    assert.deepEqual(clicked, [{ href: 'blob:mock-url', download: 'notes.json' }]);
    assert.deepEqual(saved, ['notes.json']);
  });

  test('falls back to Blob download on SecurityError from picker', async () => {
    const clicked = [];
    const saved = [];
    const fakeLink = {
      href: '',
      download: '',
      style: {},
      click() { clicked.push(this.download); },
      remove() {}
    };

    await withGlobals(
      {
        window: {
          showSaveFilePicker: async () => {
            const err = new Error('Blocked');
            err.name = 'SecurityError';
            throw err;
          }
        },
        document: {
          createElement: () => fakeLink,
          body: { appendChild: () => {} }
        },
        URL: {
          createObjectURL: () => 'blob:fallback',
          revokeObjectURL: () => {}
        }
      },
      async () => {
        await saveNotesAsFile(fakeEditor('hello', 'plaintext'), {
          onSaved: (name) => saved.push(name)
        });
      }
    );

    assert.deepEqual(clicked, ['notes.txt']);
    assert.deepEqual(saved, ['notes.txt']);
  });
});
