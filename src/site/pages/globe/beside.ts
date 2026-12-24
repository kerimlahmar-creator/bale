// What stands beside the film. The numbers are typed in, because the front page should not have to load the scores and the
// model for three sentences. tests/story.test.ts works each of them out again.

/** Whose film it is, and whose code. */
export const WHO =
  "Kerim Lahmar explains what happened in Rwanda, and what the model says about Kenya. Bale is Kerim’s project, and Claude, an AI model, wrote the code and the model.";

/** What 41 seconds had no room for. The film asks whether the model is right, and the answer is here. */
export const LEFT_OUT = [
  { bold: "The fall didn’t last.", text: "In 2022 Rwanda brought in almost as much as in 2015.", link: "See every year", to: "./rwanda/" },
  { bold: "61% is the middle of a range.", text: "The model says that Kenya would buy between 38% and 78% less.", link: "Try it yourself", to: "./lab/" },
  {
    bold: "The model has not been shown to work.",
    text: "It was tested on 9 real tariff changes. 8 of them can’t be judged, and it was wrong about the other one.",
    link: "See the tests",
    to: "./scorecard/",
  },
];
