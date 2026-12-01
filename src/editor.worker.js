// Local entry point so Vite's ?worker plugin wraps it during `vite dev`
// instead of pre-bundling the bare `monaco-vs/...?worker` import into .vite/deps.
import 'monaco-vs/editor/editor.worker.js';
