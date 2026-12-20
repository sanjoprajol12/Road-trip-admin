// The only module the portal imports from src/preview/. A normal build aliases it to entry.off.ts
// (vite.config.ts), so no preview screen, fixture or text enters the module graph.
export { previewNav } from './nav';
export { previewRoutes } from './routes';
export const previewSection: string | null = 'Product preview';
