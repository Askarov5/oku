"use client";

import { Dialog } from "@oku/ui/dialog";
import type { ChangeEvent, ReactElement } from "react";
import { useId, useRef, useState } from "react";
import { QuizLaunchSurface } from "@/components/lessons/quiz-launch-surface";
import { SlideFilmstrip } from "@/components/lessons/slide-filmstrip";
import { SlideInspector } from "@/components/lessons/slide-inspector";
import { SlidePrintPages } from "@/components/slides";
import type {
  LessonAccess,
  LessonSlide,
  QuizLeaderboardEntry,
  StudioFigure,
} from "@/lib/lesson-studio";
import {
  convertSlideLayout,
  createBlankSlide,
  type SlideLayout,
  type TeachingSlide,
} from "@/lib/slides";

interface LessonSlidesPanelProps {
  slides: LessonSlide[];
  lessonId: string;
  lessonTitle: string;
  shareCode: string;
  access: LessonAccess;
  figures?: StudioFigure[];
  hasQuiz?: boolean;
  leaderboard?: QuizLeaderboardEntry[];
  readOnly?: boolean;
  dirty?: boolean;
  saving?: boolean;
  justSaved?: boolean;
  selectedIndex?: number;
  onSelectedIndexChange?: (index: number) => void;
  onChangeSlides: (slides: LessonSlide[]) => void;
  onAccessChange?: (access: LessonAccess) => void;
  onSave?: () => void;
  onStartTeaching: (startIndex: number) => void;
}

const readImageDataUrl = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("Read failed"));
    reader.readAsDataURL(file);
  });

export const LessonSlidesPanel = ({
  slides,
  lessonId,
  lessonTitle,
  shareCode,
  access,
  figures = [],
  hasQuiz = false,
  leaderboard = [],
  readOnly = false,
  dirty = false,
  saving = false,
  justSaved = false,
  selectedIndex: controlledIndex,
  onSelectedIndexChange,
  onChangeSlides,
  onAccessChange,
  onSave,
  onStartTeaching,
}: LessonSlidesPanelProps): ReactElement => {
  const notesHintId = useId();
  const quizDialogTitleId = useId();
  const [uncontrolledIndex, setUncontrolledIndex] = useState(0);
  const [quizOpen, setQuizOpen] = useState(false);
  const selectedIndex =
    controlledIndex !== undefined ? controlledIndex : uncontrolledIndex;
  const setSelectedIndex = (index: number): void => {
    if (onSelectedIndexChange) onSelectedIndexChange(index);
    if (controlledIndex === undefined) setUncontrolledIndex(index);
  };
  const uploadRef = useRef<HTMLInputElement | null>(null);

  const safeIndex = Math.min(
    Math.max(0, selectedIndex),
    Math.max(0, slides.length - 1),
  );
  const activeSlide = slides[safeIndex] ?? null;

  const updateSlide = (next: TeachingSlide): void => {
    const copy = [...slides];
    copy[safeIndex] = next;
    onChangeSlides(copy);
  };

  const patchActive = (patch: Partial<TeachingSlide>): void => {
    if (!activeSlide) return;
    updateSlide({ ...activeSlide, ...patch } as TeachingSlide);
  };

  const moveSlide = (direction: -1 | 1): void => {
    const target = safeIndex + direction;
    if (target < 0 || target >= slides.length) return;
    const copy = [...slides];
    const [removed] = copy.splice(safeIndex, 1);
    if (!removed) return;
    copy.splice(target, 0, removed);
    onChangeSlides(copy);
    setSelectedIndex(target);
  };

  const deleteSlide = (index: number): void => {
    if (slides.length <= 1) return;
    const copy = slides.filter((_, i) => i !== index);
    onChangeSlides(copy);
    setSelectedIndex(Math.min(index, copy.length - 1));
  };

  const addBlankSlide = (): void => {
    const next = [...slides, createBlankSlide()];
    onChangeSlides(next);
    setSelectedIndex(next.length - 1);
  };

  const uploadSlideFiles = async (
    event: ChangeEvent<HTMLInputElement>,
  ): Promise<void> => {
    const files = Array.from(event.target.files ?? []);
    if (files.length === 0) return;

    const uploaded: TeachingSlide[] = [];
    for (const file of files) {
      if (!file.type.startsWith("image/")) continue;
      const form = new FormData();
      form.set("kind", "image");
      form.set("name", file.name);
      form.set("includeAsSlide", "false");
      form.set("useInAi", "false");
      form.set("file", file);
      try {
        const res = await fetch(`/api/lessons/${lessonId}/assets`, {
          method: "POST",
          body: form,
        });
        if (!res.ok) continue;
        const data = (await res.json()) as {
          lesson?: {
            attachments?: Array<{ url?: string | null; name: string }>;
          };
          asset?: { url?: string | null; name?: string };
        };
        const asset =
          data.asset ??
          data.lesson?.attachments?.[data.lesson.attachments.length - 1];
        const imageUrl = asset?.url;
        if (!imageUrl) {
          const dataUrl = await readImageDataUrl(file);
          uploaded.push({
            id: `slide-up-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            layout: "figure",
            lessonNumber: 1,
            title: file.name.replace(/\.[^.]+$/, ""),
            imageUrl: dataUrl,
            caption: file.name,
            pageRef: null,
            speakerNotes: "Explain this uploaded visual before advancing.",
            source: "teacher",
          });
          continue;
        }
        uploaded.push({
          id: `slide-up-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          layout: "figure",
          lessonNumber: 1,
          title: file.name.replace(/\.[^.]+$/, ""),
          imageUrl,
          caption: file.name,
          pageRef: null,
          speakerNotes: "Explain this uploaded visual before advancing.",
          source: "teacher",
        });
      } catch {
        const dataUrl = await readImageDataUrl(file);
        uploaded.push({
          id: `slide-up-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          layout: "figure",
          lessonNumber: 1,
          title: file.name.replace(/\.[^.]+$/, ""),
          imageUrl: dataUrl,
          caption: file.name,
          pageRef: null,
          speakerNotes: "Explain this uploaded visual before advancing.",
          source: "teacher",
        });
      }
    }

    if (uploaded.length === 0) {
      event.target.value = "";
      return;
    }

    const next = [...slides, ...uploaded];
    onChangeSlides(next);
    setSelectedIndex(next.length - uploaded.length);
    event.target.value = "";
  };

  const changeLayout = (layout: SlideLayout): void => {
    if (!activeSlide || activeSlide.layout === layout) return;
    updateSlide(convertSlideLayout(activeSlide, layout));
  };

  const availableFigures = figures.filter(
    (fig): fig is StudioFigure & { url: string } => Boolean(fig.url),
  );

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
      <SlidePrintPages slides={slides} lessonTitle={lessonTitle} />

      <SlideFilmstrip
        slides={slides}
        selectedIndex={safeIndex}
        readOnly={readOnly}
        uploadRef={uploadRef}
        onSelect={setSelectedIndex}
        onUpload={(event) => void uploadSlideFiles(event)}
        onAddBlank={addBlankSlide}
      />

      {activeSlide ? (
        <SlideInspector
          activeSlide={activeSlide}
          safeIndex={safeIndex}
          slideCount={slides.length}
          readOnly={readOnly}
          dirty={dirty}
          saving={saving}
          justSaved={justSaved}
          hasQuiz={hasQuiz}
          notesHintId={notesHintId}
          availableFigures={availableFigures}
          onMove={moveSlide}
          onDelete={() => deleteSlide(safeIndex)}
          onStartQuiz={() => setQuizOpen(true)}
          onStartTeaching={() => onStartTeaching(safeIndex)}
          onSave={onSave}
          onChangeLayout={changeLayout}
          updateSlide={updateSlide}
          patchActive={patchActive}
        />
      ) : null}

      {quizOpen && hasQuiz && !readOnly ? (
        <Dialog
          titleId={quizDialogTitleId}
          title="Student quiz"
          maxWidth="5xl"
          onClose={() => setQuizOpen(false)}
        >
          <div className="max-h-[min(40rem,calc(100dvh-8rem))] overflow-y-auto">
            <QuizLaunchSurface
              lessonId={lessonId}
              shareCode={shareCode}
              access={access}
              initialLeaderboard={leaderboard}
              onAccessChange={onAccessChange}
              onClose={() => setQuizOpen(false)}
            />
          </div>
        </Dialog>
      ) : null}
    </div>
  );
};
