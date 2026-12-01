const LANGUAGE_FILE_TYPES = {
  plaintext: { ext: 'txt', mime: 'text/plain', description: 'Plain Text' },
  markdown: { ext: 'md', mime: 'text/markdown', description: 'Markdown' },
  log: { ext: 'log', mime: 'text/plain', description: 'Log File' },
  sql: { ext: 'sql', mime: 'application/sql', description: 'SQL' },
  json: { ext: 'json', mime: 'application/json', description: 'JSON' },
  java: { ext: 'java', mime: 'text/x-java-source', description: 'Java' },
  python: { ext: 'py', mime: 'text/x-python', description: 'Python' },
  javascript: { ext: 'js', mime: 'text/javascript', description: 'JavaScript' },
  html: { ext: 'html', mime: 'text/html', description: 'HTML' }
};

export function getFileTypeInfo(languageId) {
  return LANGUAGE_FILE_TYPES[languageId] ?? LANGUAGE_FILE_TYPES.plaintext;
}

export function suggestedFileName(languageId) {
  return `notes.${getFileTypeInfo(languageId).ext}`;
}

function downloadAsFile(content, filename, mimeType) {
  const blob = new Blob([content], { type: `${mimeType};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  try {
    link.click();
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

/**
 * Saves the active editor document to disk using the File System Access API when
 * available, falling back to a browser file download otherwise.
 * @param {import('monaco-editor').editor.IStandaloneCodeEditor} editor
 * @param {{ onSaved?: (filename: string) => void, onError?: (message: string) => void }} [callbacks]
 */
export async function saveNotesAsFile(editor, { onSaved, onError } = {}) {
  const model = editor.getModel();
  if (!model) return;

  const content = model.getValue();
  const languageId = model.getLanguageId();
  const { ext, mime, description } = getFileTypeInfo(languageId);
  const filename = suggestedFileName(languageId);

  if (typeof window.showSaveFilePicker === 'function') {
    try {
      const handle = await window.showSaveFilePicker({
        suggestedName: filename,
        types: [{ description, accept: { [mime]: [`.${ext}`] } }]
      });
      const writable = await handle.createWritable();
      await writable.write(content);
      await writable.close();
      onSaved?.(handle.name || filename);
      return;
    } catch (err) {
      if (err?.name === 'AbortError') return;
      if (err?.name !== 'SecurityError' && err?.name !== 'NotAllowedError') {
        console.error(err);
        onError?.('Could not save file.');
        return;
      }
      // Fall through to Blob download if the picker is blocked (e.g. iframe context).
    }
  }

  try {
    downloadAsFile(content, filename, mime);
    onSaved?.(filename);
  } catch (err) {
    console.error(err);
    onError?.('Could not save file.');
  }
}

/**
 * Wires the status bar save button, Ctrl/Cmd+S shortcut, and Command Palette action.
 * @param {typeof import('monaco-editor')} monaco
 * @param {import('monaco-editor').editor.IStandaloneCodeEditor} editor
 * @param {HTMLButtonElement} button
 * @param {{ onSaved?: (filename: string) => void, onError?: (message: string) => void }} [callbacks]
 */
export function initSaveFile(monaco, editor, button, callbacks = {}) {
  let saving = false;

  const isMac = /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent);
  button.title = `Save notes as file (${isMac ? 'Cmd+S' : 'Ctrl+S'})`;

  const save = async () => {
    if (saving) return;
    saving = true;
    try {
      await saveNotesAsFile(editor, callbacks);
    } finally {
      saving = false;
    }
  };

  button.addEventListener('click', (event) => {
    save();
    // Mouse users go straight back to typing; keyboard users keep focus on the button.
    if (event.detail > 0) editor.focus();
  });

  editor.addAction({
    id: 'workbench.action.files.saveAs',
    label: 'File: Save Notes as File',
    keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS],
    run: save
  });

  // Prevent the browser's "Save Page As" dialog on Ctrl/Cmd+S anywhere in the window.
  window.addEventListener('keydown', (e) => {
    if (e.isComposing || !(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey) return;
    if (e.code === 'KeyS' || e.key.toLowerCase() === 's') {
      e.preventDefault();
      e.stopPropagation();
      save();
    }
  }, { capture: true });
}
