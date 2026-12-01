import { readSetting, writeSetting, onSettingChangedElsewhere } from './storage.js';

const SETTING = 'wordWrap';
const isWordWrap = (value) => value === 'on' || value === 'off';

export const getInitialWordWrap = () => {
  const value = readSetting(SETTING);
  return isWordWrap(value) ? value : 'off';
};

/**
 * Wires the status bar toggle button, Alt+Z shortcut, and Command Palette action
 * to toggle editor word wrap.
 * @param {typeof import('monaco-editor')} monaco
 * @param {import('monaco-editor').editor.IStandaloneCodeEditor} editor
 * @param {HTMLButtonElement} button
 * @param {{ onToggle?: (enabled: boolean) => void }} [callbacks]
 */
export function initWordWrapToggle(monaco, editor, button, { onToggle } = {}) {
  let current = getInitialWordWrap();

  const apply = (mode) => {
    current = mode;
    editor.updateOptions({ wordWrap: mode });
    const enabled = mode === 'on';
    button.setAttribute('aria-pressed', String(enabled));
    const label = enabled ? 'Disable word wrap' : 'Enable word wrap';
    button.setAttribute('aria-label', label);
    button.title = `${label} (Alt+Z)`;
  };

  const toggle = () => {
    const next = current === 'on' ? 'off' : 'on';
    writeSetting(SETTING, next);
    apply(next);
    onToggle?.(next === 'on');
  };

  apply(current);

  button.addEventListener('click', (event) => {
    toggle();
    // Mouse users go straight back to typing; keyboard users keep focus on the button.
    if (event.detail > 0) editor.focus();
  });

  editor.addAction({
    id: 'workbench.action.toggleWordWrap',
    label: 'View: Toggle Word Wrap',
    keybindings: [monaco.KeyMod.Alt | monaco.KeyCode.KeyZ],
    run: toggle
  });

  // Ensure Alt+Z toggles word wrap even when focus is outside the editor (and prevents Option+Z Ω on macOS).
  window.addEventListener('keydown', (e) => {
    if (e.isComposing || e.ctrlKey || e.metaKey || e.shiftKey || !e.altKey) return;
    if (e.code === 'KeyZ' || e.key.toLowerCase() === 'z') {
      e.preventDefault();
      e.stopPropagation();
      toggle();
    }
  }, { capture: true });

  onSettingChangedElsewhere(SETTING, () => apply(getInitialWordWrap()));
}
