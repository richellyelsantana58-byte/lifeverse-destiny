import { createRoot } from 'react-dom/client';
import { App } from './App';
import './ui/styles.css';
import './ui/hud.css';

// Faz o GLTFLoader decodificar texturas via <img>, permitido em páginas com CSP restrita.
(window as unknown as { createImageBitmap?: unknown }).createImageBitmap = undefined;

createRoot(document.getElementById('root')!).render(<App />);
