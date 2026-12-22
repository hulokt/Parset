const root = `${import.meta.env.BASE_URL}images/homepage/`;
const srcSet = (name, widths) => widths.map(width => `${root}${name}-${width}.avif ${width}w`).join(', ');

// CC0. Keep the sizes in step with the preload in index.html.
export const heroPhoto = {
  src: `${root}hero-library.webp`, avif: srcSet('hero-library', [1280, 1920, 2560]),
  mobile: `${root}hero-library-mobile.webp`, mobileAvif: srcSet('hero-library-mobile', [480, 960]),
  alt: 'A tall library hall with iron galleries, full bookshelves and a glass roof',
  author: 'Will van Wingerden', source: 'https://commons.wikimedia.org/wiki/File:Rijksmuseum,_Amsterdam,_Netherlands_(Unsplash).jpg',
};

export const academicPhotos = {
  library: { src: `${root}academic-library.webp`, alt: 'The stone arch and wooden window of a university library', width: 900, height: 603, author: 'T (tanyabarrow)', source: 'https://unsplash.com/photos/university-library-stone-archway-P0fCeHF0ZDU' },
  study: { src: `${root}academic-study.webp`, alt: 'Overhead view of someone writing in a notebook beside a laptop', width: 1420, height: 835, author: 'MJ Duford', source: 'https://unsplash.com/photos/person-is-working-on-a-laptop-and-writing-in-a-notebook-45u1mboQtQE' },
};
