
export const markingSchemes = {
  jeeMain: {
    name: "JEE Main",
    rules: {
      correct: 4,
      incorrect: -1,
      unanswered: 0
    }
  },

  jeeAdvanced: {
    name: "JEE Advanced",
    configurable: true,
    questionTypes: {
      singleCorrect: {
        correct: 3,
        incorrect: -1,
        unanswered: 0
      },
      multipleCorrect: {
        correct: 4,
        incorrect: -2,
        unanswered: 0
      },
      numerical: {
        correct: 4,
        incorrect: 0,
        unanswered: 0
      }
    }
  }
};
