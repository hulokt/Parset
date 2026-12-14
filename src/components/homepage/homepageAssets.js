const root = `${import.meta.env.BASE_URL}images/homepage/`;

const local = (file, alt, width, height, position = "center", rights = {}) => ({
  src: `${root}${file}`, alt, width, height, position, ...rights,
});
const screenshot = { source: "Pesco product preview with sample content", license: "Pesco site asset" };
const unsplash = "https://unsplash.com/license";
const libraryFocus = {
  author: "Ashutosh Gupta",
  source: "https://unsplash.com/photos/focused-student-studying-at-a-library-table-with-a-laptop-NASjMHJ9OhI",
  license: unsplash,
};
// Keep each baked setting and replaceable dashboard screenshot independent.
function galleryView(key, alt, x, y, width, height) {
  return {
    ...local("pesco-view-" + key + ".webp", alt, width, height, "center", screenshot),
    backdrop: local("plate-" + key + ".webp", "", 1100, 645, "center", screenshot),
    frame: { x, y, width, height },
  };
}

const productGallery = {
  bank: galleryView("bank", "Question bank with section, domain, and difficulty filters", 82, 151, 975, 428),
  review: galleryView("review", "Mistake review with saved questions and practice filters", 151, 130, 840, 449),
  explanations: galleryView("explain", "Quiz review showing answer explanations", 84, 115, 971, 464),
  analytics: galleryView("analytics", "Analytics with accuracy by section and recent quizzes", 127, 136, 887, 443),
  calendar: galleryView("calendar", "Study calendar with practice sessions and daily notes", 81, 115, 959, 464),
};

export const homepageAssets = {
  hero: {
    ...local("library-focus.webp", "A student working under a reading lamp at a library table", 1920, 1169, "64% 48%", libraryFocus),
    avif: `${root}library-focus-1120.avif 1120w, ${root}library-focus-1640.avif 1640w`,
    mobile: local("library-focus-mobile.webp", "A student working under a reading lamp at a library table", 840, 1120, "53% 52%", libraryFocus),
    mobileAvif: `${root}library-focus-480.avif 480w, ${root}library-focus-840.avif 840w`,
  },
  studyLoop: {
    practice: productGallery.bank,
    review: productGallery.review,
    understand: productGallery.explanations,
    analyze: productGallery.analytics,
    plan: productGallery.calendar,
  },
  productGallery,
  previewFrames: { studyTools: 2.12, gettingStarted: 2.34 },
  gettingStarted: {
    bank: local("guide-bank-preview.webp", "Question bank search and filters", 1473, 573, "center", screenshot),
    log: local("guide-log-preview.webp", "Fields for recording a missed question", 1436, 590, "center", screenshot),
    quiz: local("guide-quiz.webp", "Timed quiz review screen", 1647, 580, "center", screenshot),
    progress: local("guide-progress.webp", "Quiz accuracy and performance breakdowns", 1393, 544, "center", screenshot),
    plan: local("guide-plan.webp", "Monthly study calendar", 1493, 591, "center", screenshot),
  },
  academic: {
    library: local("academic-library.webp", "The stone arch and wooden window of a university library", 900, 603, "50% 46%", {
      frameRatio: 1.9,
      author: "T (tanyabarrow)", license: unsplash,
      source: "https://unsplash.com/photos/university-library-stone-archway-P0fCeHF0ZDU",
    }),
    study: local("academic-study.webp", "Overhead view of someone writing in a notebook beside a laptop", 1420, 835, "54% 49%", {
      frameRatio: 1.15,
      mobileFrameRatio: 1.55,
      author: "MJ Duford", license: unsplash,
      source: "https://unsplash.com/photos/person-is-working-on-a-laptop-and-writing-in-a-notebook-45u1mboQtQE",
    }),
  },
};
