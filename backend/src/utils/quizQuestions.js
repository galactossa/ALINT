const optionLetters = ["A", "B", "C", "D"];

export const shuffle = (items) => {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled;
};

export const getPublicQuizQuestions = (questions, type) => {
  const orderedQuestions = [...questions].sort(
    (left, right) => left.order_index - right.order_index,
  );
  const selectedQuestions = type === "mini_quiz"
    ? shuffle(orderedQuestions).slice(0, 5)
    : orderedQuestions;

  return selectedQuestions.map((question) => {
    const item = typeof question.toJSON === "function" ? question.toJSON() : question;
    const publicQuestion = {
      id: item.id,
      quiz_id: item.quiz_id,
      question_text: item.question_text,
      option_a: item.option_a,
      option_b: item.option_b,
      option_c: item.option_c,
      option_d: item.option_d,
      example_similar: item.example_similar,
      order_index: item.order_index,
      target_chapter_id: item.target_chapter_id ?? null,
      target_subchapter_id: item.target_subchapter_id ?? null,
    };

    if (type !== "mini_quiz") return publicQuestion;

    const shuffledOptions = shuffle(optionLetters);
    const optionMapping = {};
    shuffledOptions.forEach((sourceLetter, index) => {
      const displayLetter = optionLetters[index];
      publicQuestion[`option_${displayLetter.toLowerCase()}`] =
        item[`option_${sourceLetter.toLowerCase()}`];
      optionMapping[displayLetter] = sourceLetter;
    });
    return { ...publicQuestion, option_mapping: optionMapping };
  });
};
