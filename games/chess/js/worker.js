// Thinks for the computer off the main thread.
import { think } from './ai.js';

self.onmessage = ({ data }) => self.postMessage({ id: data.id, result: think(data.pos, data.opts) });
