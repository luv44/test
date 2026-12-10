// Build target helpers. In Vite builds __TARGET__ is replaced by "web" or "youtube"; in Node tests it is undefined (-> web).
export const isYouTube = () => typeof __TARGET__ !== 'undefined' && __TARGET__ === 'youtube';
