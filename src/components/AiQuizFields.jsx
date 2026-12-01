import { useLanguage } from "../context/LanguageContext";

// Change these two numbers to widen or narrow what the teacher may enter.
export const AI_QUIZ_LIMITS = { maxQuestions: 50, maxMinutes: 180, maxTotalMark: 1000 };

// Form state is kept as strings (that is what <input> gives us).
export const EMPTY_AI_QUIZ = {
  questionsCount: "",
  durationMinutes: "",
  totalMark: "",
};

// Saved quiz settings -> form state.
export function toDraft(quiz) {
  if (!quiz) return EMPTY_AI_QUIZ;
  return {
    questionsCount: String(quiz.questionsCount ?? ""),
    durationMinutes: String(quiz.durationMinutes ?? ""),
    totalMark: String(quiz.totalMark ?? ""),
  };
}

const clean = (value) => String(value ?? "").trim();
const isWhole = (value) => /^\d+$/.test(value);

// Returns "" when valid, otherwise the i18n key of the error message.
// All fields empty is valid: it simply means "no AI quiz for this chapter".
export function validateAiQuiz(draft) {
  const questions = clean(draft?.questionsCount);
  const minutes = clean(draft?.durationMinutes);
  const mark = clean(draft?.totalMark);
  if (!questions && !minutes && !mark) return "";
  if (!questions || !minutes || !mark) return "aiQuizBothRequired";
  if (!isWhole(questions) || !isWhole(minutes) || !isWhole(mark)) {
    return "aiQuizInvalid";
  }
  const q = Number(questions);
  const m = Number(minutes);
  const k = Number(mark);
  if (q < 1 || q > AI_QUIZ_LIMITS.maxQuestions) return "aiQuizInvalid";
  if (m < 1 || m > AI_QUIZ_LIMITS.maxMinutes) return "aiQuizInvalid";
  if (k < 1 || k > AI_QUIZ_LIMITS.maxTotalMark) return "aiQuizInvalid";
  return "";
}

// Form state -> the object stored on the chapter (or null when empty/invalid).
// This is the only data that is sent to the AI: number of questions, minutes, total mark.
export function normalizeAiQuiz(draft) {
  if (validateAiQuiz(draft) || !clean(draft?.questionsCount)) return null;
  return {
    questionsCount: Number(clean(draft.questionsCount)),
    durationMinutes: Number(clean(draft.durationMinutes)),
    totalMark: Number(clean(draft.totalMark)),
  };
}

// The two inputs shown to the teacher.
export default function AiQuizFields({ value, onChange }) {
  const { t } = useLanguage();
  const quiz = value || EMPTY_AI_QUIZ;
  const setField = (key) => (event) =>
    onChange({ ...quiz, [key]: event.target.value });

  return (
    <div className="form-field ai-quiz-box">
      <div className="ai-quiz-head">
        <span className="ai-quiz-badge">AI</span>
        <span className="form-label">{t("aiQuizTitle")}</span>
      </div>
      <p className="ai-quiz-hint">{t("aiQuizHint")}</p>
      <div className="ai-quiz-fields">
        <label className="ai-quiz-field">
          <span className="form-label">{t("aiQuizQuestions")}</span>
          <input
            type="number"
            inputMode="numeric"
            min="1"
            max={AI_QUIZ_LIMITS.maxQuestions}
            step="1"
            className="form-input"
            placeholder={`1 - ${AI_QUIZ_LIMITS.maxQuestions}`}
            value={quiz.questionsCount}
            onChange={setField("questionsCount")}
          />
        </label>
        <label className="ai-quiz-field">
          <span className="form-label">{t("aiQuizMinutes")}</span>
          <input
            type="number"
            inputMode="numeric"
            min="1"
            max={AI_QUIZ_LIMITS.maxMinutes}
            step="1"
            className="form-input"
            placeholder={`1 - ${AI_QUIZ_LIMITS.maxMinutes}`}
            value={quiz.durationMinutes}
            onChange={setField("durationMinutes")}
          />
        </label>
        <label className="ai-quiz-field">
          <span className="form-label">{t("aiQuizTotalMark")}</span>
          <input
            type="number"
            inputMode="numeric"
            min="1"
            max={AI_QUIZ_LIMITS.maxTotalMark}
            step="1"
            className="form-input"
            placeholder={`1 - ${AI_QUIZ_LIMITS.maxTotalMark}`}
            value={quiz.totalMark}
            onChange={setField("totalMark")}
          />
        </label>
      </div>
    </div>
  );
}

// Read-only line showing the saved settings (no questions are shown to the teacher).
export function AiQuizSummary({ quiz }) {
  const { t } = useLanguage();
  if (!quiz?.questionsCount || !quiz?.durationMinutes) return null;
  return (
    <p className="ai-quiz-summary">
      <span className="ai-quiz-badge">AI</span>
      <strong>{t("aiQuizTitle")}:</strong>
      <span>
        {quiz.questionsCount} {t("aiQuizQuestionsUnit")} · {quiz.durationMinutes}{" "}
        {t("aiQuizMinutesUnit")}
        {quiz.totalMark ? ` · ${t("aiQuizTotalMark")}: ${quiz.totalMark}` : ""}
      </span>
    </p>
  );
}
