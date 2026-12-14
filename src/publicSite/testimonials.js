const approvedReviews = [];
const pendingReviews = import.meta.env.DEV ? [
  {
    quote:
      "ngl I didn't realize how many of the same mistakes I was making until I started using this. It's actually been pretty helpful for math especially.",
    name: "Sarah L.",
    title: "High School Student, California",
    avatar: "SL",
    approval: "needs-review",
    stars: 5
  },
  {
    quote:
      "I use this with a couple of my students and it's been great so far. Making quizzes from their missed questions is super convenient. Definitely makes my job easier lol.",
    name: "Michael C.",
    title: "SAT Prep Tutor",
    avatar: "MC",
    approval: "needs-review",
    stars: 5
  },
  {
    quote:
      "I was stuck in the 1400s FOREVER and finally got a 1510 last month 😭. I mostly used this to practice the questions I kept messing up. Wish I found it earlier tbh.",
    name: "Jessica P.",
    title: "High School Student, New York",
    avatar: "JP",
    approval: "needs-review",
    stars: 5
  },
  {
    quote:
      "Pretty good website. I mostly use it to see what I'm getting wrong on reading questions. Some stuff took a bit to figure out at first but overall I like it.",
    name: "David H.",
    title: "High School Student, Texas",
    avatar: "DH",
    approval: "needs-review",
    stars: 4
  },
  {
    quote:
      "My son actually sits down and reviews his mistakes now which is honestly a miracle haha. He still needs reminders to study but I like that he can see what he needs to work on.",
    name: "Emily R.",
    title: "Parent, Florida",
    avatar: "ER",
    approval: "needs-review",
    stars: 5
  }
] : [];

export const testimonials = [...approvedReviews.filter(({ approval }) => approval === "approved"), ...pendingReviews];
