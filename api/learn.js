// LearnPath LMS backend — /api/learn
// GET                                  -> courses with lessons
// GET ?quiz=1                          -> quiz questions WITHOUT correct answers
// POST { action:"quiz", answers:[i,...] }                 -> server-side grading
// POST { action:"teachback", lessonId, text }             -> Feynman keyword score

const { cors, readBody, query, bad, notFound, methodNotAllowed } = require("./_lib");

const COURSES = [
  {
    id: "web-basics",
    title: "Web Development Basics",
    level: "Beginner",
    lessons: [
      { id: "html-structure", title: "HTML Structure", keywords: ["html", "tag", "element", "head", "body", "semantic"] },
      { id: "css-styling", title: "CSS Styling", keywords: ["css", "selector", "color", "layout", "flexbox", "margin"] },
      { id: "js-intro", title: "JavaScript Intro", keywords: ["javascript", "variable", "function", "event", "dom"] },
      { id: "responsive", title: "Responsive Design", keywords: ["responsive", "mobile", "media query", "viewport", "flexible"] },
    ],
  },
  {
    id: "python-start",
    title: "Python for Beginners",
    level: "Beginner",
    lessons: [
      { id: "py-variables", title: "Variables & Types", keywords: ["variable", "string", "integer", "float", "boolean"] },
      { id: "py-loops", title: "Loops", keywords: ["loop", "for", "while", "iteration", "range"] },
      { id: "py-functions", title: "Functions", keywords: ["function", "parameter", "return", "argument", "def"] },
      { id: "py-lists", title: "Lists & Dicts", keywords: ["list", "dictionary", "index", "key", "value"] },
    ],
  },
  {
    id: "business-gst",
    title: "GST for Small Business",
    level: "Intermediate",
    lessons: [
      { id: "gst-intro", title: "What is GST", keywords: ["gst", "tax", "goods", "services", "invoice"] },
      { id: "gst-cgst-sgst", title: "CGST, SGST & IGST", keywords: ["cgst", "sgst", "igst", "state", "central"] },
      { id: "gst-registration", title: "GST Registration", keywords: ["registration", "gstin", "turnover", "threshold"] },
      { id: "gst-returns", title: "Filing Returns", keywords: ["return", "gstr", "filing", "monthly", "deadline"] },
    ],
  },
];

// Correct answers stay server-side only.
const QUIZ = [
  { question: "Which tag creates a hyperlink in HTML?", options: ["<link>", "<a>", "<href>", "<url>"], answer: 1 },
  { question: "In Python, which keyword defines a function?", options: ["func", "define", "def", "function"], answer: 2 },
  { question: "GST on a sale within the same state is split into:", options: ["IGST only", "CGST + SGST", "VAT + CST", "No tax"], answer: 1 },
  { question: "Which CSS property makes a flex container?", options: ["display: flex", "position: flex", "float: flex", "flex: on"], answer: 0 },
  { question: "A GSTIN has how many characters?", options: ["10", "12", "15", "18"], answer: 2 },
];

module.exports = (req, res) => {
  if (cors(req, res)) return;
  const q = query(req);

  if (req.method === "GET") {
    if (q.quiz) {
      return res.status(200).json({
        quiz: QUIZ.map(({ question, options }) => ({ question, options })),
        note: "Answers are graded server-side and never sent to the client.",
      });
    }
    return res.status(200).json({
      courses: COURSES.map((c) => ({
        id: c.id,
        title: c.title,
        level: c.level,
        lessons: c.lessons.map(({ id, title }) => ({ id, title })),
      })),
    });
  }
  if (req.method !== "POST") return methodNotAllowed(res, "GET, POST");

  const body = readBody(req);
  if (!body) return bad(res, "Invalid JSON body");

  if (body.action === "quiz") {
    const { answers } = body;
    if (!Array.isArray(answers) || answers.length !== QUIZ.length) {
      return bad(res, "answers must be an array of " + QUIZ.length + " option indexes");
    }
    if (answers.some((a, i) => !Number.isInteger(a) || a < 0 || a >= QUIZ[i].options.length)) {
      return bad(res, "Each answer must be a valid option index for its question");
    }
    const results = QUIZ.map((item, i) => ({
      question: item.question,
      yourAnswer: item.options[answers[i]],
      correct: answers[i] === item.answer,
    }));
    const score = results.filter((r) => r.correct).length;
    return res.status(200).json({ score, total: QUIZ.length, percent: Math.round((score / QUIZ.length) * 100), results });
  }

  if (body.action === "teachback") {
    const { lessonId, text } = body;
    if (!lessonId || typeof lessonId !== "string") return bad(res, "lessonId (string) is required");
    if (!text || typeof text !== "string" || text.trim().length < 20) {
      return bad(res, "text must explain the lesson in at least 20 characters, in your own words");
    }
    let lesson = null;
    for (const course of COURSES) {
      lesson = course.lessons.find((l) => l.id === lessonId) || lesson;
    }
    if (!lesson) return notFound(res, "Unknown lesson id: " + lessonId);
    const lower = text.toLowerCase();
    const covered = lesson.keywords.filter((k) => lower.includes(k));
    const missed = lesson.keywords.filter((k) => !lower.includes(k));
    const score = Math.round((covered.length / lesson.keywords.length) * 100);
    return res.status(200).json({
      lessonId,
      lessonTitle: lesson.title,
      feynmanScore: score,
      coveredConcepts: covered,
      missedConcepts: missed,
      feedback:
        score >= 80 ? "You can teach this. Strong understanding." :
        score >= 50 ? "Good start — revisit the missed concepts and explain again." :
        "Read the lesson once more, then explain it like you are teaching a friend.",
    });
  }

  return bad(res, 'action must be "quiz" or "teachback"');
};
