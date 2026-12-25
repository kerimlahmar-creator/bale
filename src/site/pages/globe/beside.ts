// What stands beside the film. The numbers are typed in, because the front page should not have to load the scores and the
// model for three sentences. tests/story.test.ts works each of them out again.

/** Whose film it is, and whose code. */
export const WHO =
  "Kerim Lahmar explains what happened in Rwanda, and what the model says about Kenya. Bale is Kerim’s project, and Claude, an AI model, wrote the code and the model.";

/** What 41 seconds had no room for. The film asks whether the model is right, and the answer is here. */
export const LEFT_OUT = [
  {
    bold: "The fall started from a peak, and it didn’t last.",
    text: "June 2016 is the highest of the 48 months we have. In 2022 Rwanda brought in almost as much as in 2015.",
    link: "See every year",
    to: "./rwanda/",
  },
  {
    bold: "Only Rwanda’s records say that it went on to Congo.",
    text: "DR Congo’s own have less than 5% of it. The film uses Rwanda’s, so its totals are not quite those of this page.",
    link: "What the records can’t say",
    to: "./rwanda/#unknown",
  },
  {
    bold: "61% is the middle of a range.",
    text: "The model says that Kenya would buy between 38% and 78% less. Where in between is a guess about buyers.",
    link: "Try it yourself",
    to: "./lab/",
  },
  {
    bold: "Pakistan and Angola are the least sure part.",
    text: "Pakistan sells used clothes to Kenya too, so it may need less, not more. Angola’s number hangs on one weight that looks too high. By its own customs, it bought less than half as much in 2022.",
    link: "What can be wrong with a weight",
    to: "./method/#data",
  },
  {
    bold: "The model has not been shown to work.",
    text: "It was tested on 9 real tariff changes. 8 of them can’t be judged, because trade often moves that much by itself, and it was wrong about the other one.",
    link: "See the tests",
    to: "./scorecard/",
  },
];
