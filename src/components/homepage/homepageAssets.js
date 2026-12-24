const root = `${import.meta.env.BASE_URL}images/homepage/`;
const srcSet = (name, widths) => widths.map(width => `${root}${name}-${width}.avif ${width}w`).join(', ');

// CC0. The photo fills the screen and is cropped, so on a tall screen it is drawn wider than the screen: height x its own shape.
export const heroPhoto = {
  src: `${root}hero-library.webp`, avif: srcSet('hero-library', [1280, 1600, 1920, 2560]),
  mobile: `${root}hero-library-mobile.webp`, mobileAvif: srcSet('hero-library-mobile', [480, 960]),
  // The same picture without the sides, which a screen narrower than this never shows.
  tallAvif: srcSet('hero-library-tall', [832]), tallScreen: '(max-width: 700px) and (max-aspect-ratio: 59/100)',
  sizes: 'max(100vw, 156.4svh)', mobileSizes: 'max(100vw, 68.6svh)',
  alt: 'A tall library hall with iron galleries, full bookshelves and a glass roof',
  author: 'Will van Wingerden', source: 'https://commons.wikimedia.org/wiki/File:Rijksmuseum,_Amsterdam,_Netherlands_(Unsplash).jpg',
};

export const academicPhotos = {
  library: { src: `${root}academic-library.webp`, srcSet: `${root}academic-library-480.webp 480w, ${root}academic-library.webp 900w`, sizes: '(max-width: 640px) 64vw, 380px', alt: 'The stone arch and wooden window of a university library', width: 900, height: 603, author: 'T (tanyabarrow)', source: 'https://unsplash.com/photos/university-library-stone-archway-P0fCeHF0ZDU' },
  study: { src: `${root}academic-study.webp`, srcSet: `${root}academic-study-800.webp 800w, ${root}academic-study.webp 1420w`, sizes: '(max-width: 900px) 100vw, 56vw', alt: 'Overhead view of someone writing in a notebook beside a laptop', width: 1420, height: 835, author: 'MJ Duford', source: 'https://unsplash.com/photos/person-is-working-on-a-laptop-and-writing-in-a-notebook-45u1mboQtQE' },
};
