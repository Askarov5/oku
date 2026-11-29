import { eq } from "drizzle-orm";
import { createDb } from "./client.js";
import {
  lessons,
  quizQuestions,
  type LessonSlideJson,
  type QuizAnswerKeyJson,
  type QuizSpecJson,
} from "./schema.js";

const databaseUrl =
  process.env.DATABASE_URL ?? "postgresql://oku:oku@localhost:5432/oku";

const SHARE_CODE = "ek-soccer-9a";

const planBlocks = [
  {
    id: "plan-1-1",
    lessonNumber: 1,
    title: "Warm-up Hook: Why a Fast Soccer Ball Stings the Goalie's Gloves",
    minutes: 5,
    pageRef: "pp. 42–46",
    explanation:
      "Ask Grade 9 school students: a standard FIFA match ball weighs only 0.45 kg—lighter than a water bottle. Why does a gentle pass roll into your feet while a 30 m/s free kick bends the net?",
    teacherNote:
      "Hold up or sketch a 0.45 kg ball vs. a heavier futsal ball before writing any equation on the board.",
  },
  {
    id: "plan-1-2",
    lessonNumber: 1,
    title: "Core Concept: Ek = 1/2 mv^2 & Squared Kick Velocity",
    minutes: 15,
    pageRef: "pp. 42–46",
    explanation:
      "Derive kinetic energy and show that doubling shot speed multiplies energy by four.",
    teacherNote: "Write Ek = 1/2 mv^2 large; circle the v^2.",
  },
];

const slides: LessonSlideJson[] = [
  {
    id: "slide-1",
    layout: "title",
    lessonNumber: 1,
    pageRef: "pp. 42–46",
    speakerNotes: "Connect every number to the soccer ball.",
    kicker: "pp. 42–46",
    title: "Kinetic Energy of a Free Kick",
    lede: "Why a faster shot hits the goalie's gloves so much harder.",
  },
  {
    id: "slide-2",
    layout: "concept",
    lessonNumber: 1,
    pageRef: "pp. 42–46",
    speakerNotes: "Ask which change a striker should chase.",
    title: "Energy through a soccer kick",
    points: [
      "Ek = 1/2 mv^2",
      "Mass is linear; velocity is squared",
      "A 30 m/s kick stores far more energy than a gentle pass",
    ],
  },
  {
    id: "slide-3",
    layout: "steps",
    lessonNumber: 1,
    pageRef: "pp. 42–46",
    speakerNotes: "Give 30 seconds before revealing the product.",
    title: "Penalty shot calculation",
    steps: [
      "Given: m = 0.40 kg, v = 25 m/s",
      "Square velocity: v^2 = 625",
      "Multiply: Ek = 0.5 × 0.40 × 625 = 125 J",
    ],
    formula: "E_k = \\tfrac{1}{2} m v^2",
  },
  {
    id: "slide-4",
    layout: "compare",
    lessonNumber: 1,
    pageRef: "pp. 42–46",
    speakerNotes: "Leave the squared effect on screen.",
    title: "Mass vs velocity",
    left: { label: "Double mass", points: ["Energy doubles", "Linear effect"] },
    right: {
      label: "Double speed",
      points: ["Energy quadruples", "Squared effect"],
    },
  },
  {
    id: "slide-5",
    layout: "statement",
    lessonNumber: 1,
    pageRef: null,
    speakerNotes: "Students join the quiz on their devices.",
    sentence: "Kick speed matters far more than ball mass.",
    formula: "E_k \\propto v^2",
  },
];

const liveQuestions = [
  {
    kind: "multiple_choice" as const,
    prompt: "What happens to kinetic energy when shot speed doubles?",
    scenarioNote: "Same soccer ball mass.",
    requireExplanation: false,
    spec: {
      choices: [
        { id: "q1-a", shape: "triangle" as const, text: "It doubles" },
        { id: "q1-b", shape: "diamond" as const, text: "It quadruples" },
        { id: "q1-c", shape: "circle" as const, text: "It stays the same" },
        { id: "q1-d", shape: "square" as const, text: "It halves" },
      ],
    },
    answerKey: { correctChoiceId: "q1-b" },
    explanation: "Ek depends on v squared, so 2v → 4× energy.",
    timeLimitSec: 20,
    points: 1000,
  },
  {
    kind: "multiple_choice" as const,
    prompt: "Which change raises Ek more for a free kick?",
    scenarioNote: null,
    requireExplanation: false,
    spec: {
      choices: [
        { id: "q2-a", shape: "triangle" as const, text: "Doubling mass" },
        { id: "q2-b", shape: "diamond" as const, text: "Doubling speed" },
        { id: "q2-c", shape: "circle" as const, text: "Halving mass" },
        { id: "q2-d", shape: "square" as const, text: "Halving speed" },
      ],
    },
    answerKey: { correctChoiceId: "q2-b" },
    explanation: "Velocity is squared in Ek.",
    timeLimitSec: 20,
    points: 1000,
  },
];

const homeworkQuestions = [
  {
    kind: "numeric_range" as const,
    prompt: "A 0.45 kg ball moves at 20 m/s. What is its kinetic energy in J?",
    scenarioNote: "Use Ek = 1/2 mv^2.",
    requireExplanation: true,
    spec: { unit: "J" },
    answerKey: { min: 89, max: 91 },
    explanation: "0.5 × 0.45 × 400 = 90 J.",
    timeLimitSec: 60,
    points: 1000,
  },
];

const main = async (): Promise<void> => {
  const db = createDb(databaseUrl);

  const existing = await db
    .select({ id: lessons.id })
    .from(lessons)
    .where(eq(lessons.shareCode, SHARE_CODE))
    .limit(1);

  if (existing[0]) {
    const lessonId = existing[0].id;
    await db
      .update(lessons)
      .set({
        slides,
        planBlocks,
        access: "public",
        updatedAt: new Date(),
      })
      .where(eq(lessons.id, lessonId));
    await db.delete(quizQuestions).where(eq(quizQuestions.lessonId, lessonId));
    await db.insert(quizQuestions).values([
      ...liveQuestions.map((q, orderIndex) => ({
        lessonId,
        orderIndex,
        placement: "live" as const,
        kind: q.kind,
        prompt: q.prompt,
        scenarioNote: q.scenarioNote,
        requireExplanation: q.requireExplanation,
        spec: q.spec as QuizSpecJson,
        answerKey: q.answerKey as QuizAnswerKeyJson,
        explanation: q.explanation,
        timeLimitSec: q.timeLimitSec,
        points: q.points,
      })),
      ...homeworkQuestions.map((q, orderIndex) => ({
        lessonId,
        orderIndex,
        placement: "homework" as const,
        kind: q.kind,
        prompt: q.prompt,
        scenarioNote: q.scenarioNote,
        requireExplanation: q.requireExplanation,
        spec: q.spec as QuizSpecJson,
        answerKey: q.answerKey as QuizAnswerKeyJson,
        explanation: q.explanation,
        timeLimitSec: q.timeLimitSec,
        points: q.points,
      })),
    ]);
    console.log(`Updated sample lesson ${SHARE_CODE}`);
    return;
  }

  const [row] = await db
    .insert(lessons)
    .values({
      shareCode: SHARE_CODE,
      teacherId: null,
      bookId: null,
      unitKey: "sample-kinetic",
      unitTitle: "Kinetic energy",
      pageRangeLabel: "pp. 42–46",
      bookTitle: "Physics 9",
      language: "en",
      audience: "Grade 9 school students",
      amountOfLessons: 1,
      minutesPerLesson: 45,
      creativeAngle:
        "Explain kinetic energy using a soccer ball and free kicks.",
      deliverables: {
        slides: true,
        kahootTest: true,
        homework: true,
        slideCount: 5,
        quizCount: 2,
        homeworkCount: 1,
      },
      stage: "studio",
      title: "Kinetic Energy: The Physics of a Free Kick",
      planBlocks,
      slides,
      homework: [],
      grounding: null,
      conceptId: null,
      isSample: true,
      access: "public",
    })
    .returning();

  if (!row) throw new Error("Failed to insert sample lesson");

  await db.insert(quizQuestions).values([
    ...liveQuestions.map((q, orderIndex) => ({
      lessonId: row.id,
      orderIndex,
      placement: "live" as const,
      kind: q.kind,
      prompt: q.prompt,
      scenarioNote: q.scenarioNote,
      requireExplanation: q.requireExplanation,
      spec: q.spec as QuizSpecJson,
      answerKey: q.answerKey as QuizAnswerKeyJson,
      explanation: q.explanation,
      timeLimitSec: q.timeLimitSec,
      points: q.points,
    })),
    ...homeworkQuestions.map((q, orderIndex) => ({
      lessonId: row.id,
      orderIndex,
      placement: "homework" as const,
      kind: q.kind,
      prompt: q.prompt,
      scenarioNote: q.scenarioNote,
      requireExplanation: q.requireExplanation,
      spec: q.spec as QuizSpecJson,
      answerKey: q.answerKey as QuizAnswerKeyJson,
      explanation: q.explanation,
      timeLimitSec: q.timeLimitSec,
      points: q.points,
    })),
  ]);

  console.log(`Created sample lesson ${SHARE_CODE}`);
};

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
