import { hanziSvgPathsQuery, libraryPayloadQuery } from "@/client/query";
import { RectButton } from "@/client/ui/RectButton";
import { Text } from "@/client/ui/Text";
import { View } from "@/client/ui/View";
import { useSoundEffect } from "@/client/ui/hooks/useSoundEffect";
import {
  gradeHanziCharacterWritingQuestion,
  createHanziCharacterWritingRatingReportJson,
} from "@/data/questions/hanziCharacterWriting";
import { computeSkillRating } from "@/data/skills";
import type {
  HanziCharacterWritingQuestion,
  MistakeType,
  UnsavedSkillRating,
} from "@/data/model";
import type { HanziCharacterWritingQuestionRating } from "@/data/questions/hanziCharacterWriting";
import { getAudioSourcesByPinyinMap } from "@/data/pinyinSoundAudio";
import { transformArphicSpaceSvgPath } from "@/util/svgFont";
import { scheduler } from "@/util/scheduler";
import type { WritingStrokePoint } from "@/util/shapeContextGrader";
import * as Sentry from "@sentry/react-native";
import { emptyArray } from "@pinyinly/lib/collections";
import { nonNullable } from "@pinyinly/lib/invariant";
import { useSuspenseQueries } from "@tanstack/react-query";
import { useState } from "react";
import { RatingReason, ratingToReason } from "@/util/fsrs";
import { HanziWritingCanvas } from "./HanziWritingCanvas";
import { QuizDeckQuestionSkeleton } from "./QuizDeckQuestionSkeleton";
import { QuizFlagText } from "./QuizFlagText";
import {
  quizTimerIdleGraceMs,
  useQuizTimer,
} from "@/client/ui/hooks/useQuizTimer";
import { useUserSettingToggle } from "@/client/ui/hooks/useUserSettingToggle";
import {
  hanziWritingIssuesUserToggleSetting,
  quizResultTooSlowUserToggleSetting,
} from "@/data/userSettings";

export function QuizDeckHanziCharacterWritingQuestion({
  question,
  onNext,
  onRating,
  onReportWrongRating,
  onChangeAnswer,
}: {
  question: HanziCharacterWritingQuestion;
  onNext: () => void;
  onRating: (
    ratings: UnsavedSkillRating[],
    mistakes: readonly MistakeType[],
  ) => void;
  onReportWrongRating?: (
    ratings: readonly UnsavedSkillRating[],
    mistakes: readonly MistakeType[],
  ) => void;
  onChangeAnswer: () => void;
}) {
  const [drawnStrokes, setDrawnStrokes] = useState<WritingStrokePoint[][]>([]);
  const [rating, setRating] =
    useState<HanziCharacterWritingQuestionRating | null>(null);
  const [hasReportedRating, setHasReportedRating] = useState(false);
  const timer = useQuizTimer();
  const { isEnabled: showTooSlow } = useUserSettingToggle(
    quizResultTooSlowUserToggleSetting,
  );
  const hanziWritingIssuesSetting = useUserSettingToggle(
    hanziWritingIssuesUserToggleSetting,
  );
  const [{ data: svgData }, { data: libraryData }] = useSuspenseQueries({
    queries: [
      hanziSvgPathsQuery(question.hanzi),
      libraryPayloadQuery(question.hanzi),
    ],
  });
  const visuallySimilar = libraryData?.visuallySimilar ?? [];
  const similarCharacterQueries = useSuspenseQueries({
    queries: visuallySimilar.map((hanzi) => hanziSvgPathsQuery(hanzi)),
  });
  const pinyinAudioSource =
    getAudioSourcesByPinyinMap().get(question.pinyin)?.[0] ?? null;
  const playPinyinSound = useSoundEffect(pinyinAudioSource);
  const medianPaths = (svgData?.medians ?? []).map(transformArphicSpaceSvgPath);
  const similarCharacterReferences = visuallySimilar.flatMap((hanzi, index) => {
    const medians = similarCharacterQueries[index]?.data?.medians;
    return medians == null || medians.length === 0
      ? []
      : [{ hanzi, medianPaths: medians.map(transformArphicSpaceSvgPath) }];
  });
  const missingSimilarCharacter =
    visuallySimilar.find(
      (_, index) =>
        (similarCharacterQueries[index]?.data?.medians?.length ?? 0) === 0,
    ) ?? null;
  const hasMissingSimilarCharacter = missingSimilarCharacter != null;
  const canGrade = medianPaths.length > 0 && !hasMissingSimilarCharacter;

  async function gradeAnswer(): Promise<void> {
    if (!canGrade) {
      return;
    }

    const durationMs = timer.getDurationMs();
    await scheduler.yield();
    const result = gradeHanziCharacterWritingQuestion(
      question,
      drawnStrokes,
      medianPaths,
      durationMs,
      similarCharacterReferences,
      showTooSlow,
    );
    setRating(result);
    onRating(result.skillRatings, emptyArray);
    await scheduler.yield();
  }

  async function handleSubmit(): Promise<void> {
    if (rating != null) {
      onNext();
      return;
    }
    await gradeAnswer();
  }

  function reportWrongRating() {
    if (rating == null || hasReportedRating) {
      return;
    }

    const reportJson = createHanziCharacterWritingRatingReportJson({
      question,
      rating,
      drawnStrokes,
    });
    Sentry.captureMessage(`User reported a handwriting rating`, {
      tags: {
        [`report-kind`]: `handwriting-rating`,
        [`handwriting-rating-error-type`]: rating.correct
          ? `false-positive`
          : `false-negative`,
      },
      extra: { [`handwriting-rating-report-json`]: reportJson },
    });

    const originalSkillRating = nonNullable(rating.skillRatings[0]);
    const correctedRating = computeSkillRating({
      skill: originalSkillRating.skill,
      correct: rating.correct ? false : true,
      durationMs: originalSkillRating.durationMs,
    });
    onReportWrongRating?.([correctedRating], emptyArray);
    setHasReportedRating(true);
    setRating({
      ...rating,
      correct: !rating.correct,
      rating: correctedRating.rating,
      ratingReason: rating.correct
        ? RatingReason.Incorrect
        : ratingToReason(correctedRating.rating, showTooSlow),
      skillRatings: [correctedRating],
      failure: rating.correct ? rating.failure : null,
    });
  }

  return (
    <QuizDeckQuestionSkeleton
      ratingReason={rating?.ratingReason ?? null}
      isUserAnswerProvided={drawnStrokes.length > 0 && canGrade}
      onSubmit={handleSubmit}
      onChangeAnswer={onChangeAnswer}
      onReportWrongRating={
        rating == null || drawnStrokes.length === 0 || hasReportedRating
          ? undefined
          : reportWrongRating
      }
      showIdkButton={canGrade}
      skill={question.skill}
    >
      <View className="mx-auto min-h-0 w-full max-w-[560px] flex-1 gap-4">
        {question.flag == null ? null : <QuizFlagText flag={question.flag} />}
        <View className="gap-1">
          <Text className="font-sans text-xl font-bold text-fg-loud">
            Write the hanzi for “{question.gloss}”
          </Text>
          <View className="mt-2 flex-row items-center gap-3">
            {pinyinAudioSource == null ? null : (
              <RectButton
                accessibilityLabel="Play pronunciation"
                color="cyanold"
                variant="filled"
                iconStart="speaker-2"
                iconSize={16}
                className="size-9 p-0"
                onPressIn={playPinyinSound}
              />
            )}
            <Text className="font-sans text-lg text-fg-loud">
              {question.pinyin}
            </Text>
          </View>
        </View>
        {medianPaths.length === 0 ? (
          <Text className="text-danger">
            Writing data is unavailable for {question.hanzi}.
          </Text>
        ) : null}
        {hasMissingSimilarCharacter ? (
          <Text className="text-danger">
            {`Writing data is unavailable for similar character ${missingSimilarCharacter}.`}
          </Text>
        ) : null}
        <View
          className="
            -mx-4 min-h-0 w-[calc(100%+2rem)] flex-1 items-center justify-center

            sm:mx-0 sm:w-full
          "
        >
          <HanziWritingCanvas
            className="
              size-full max-h-full

              sm:aspect-square sm:w-auto sm:max-w-full
            "
            disabled={rating != null}
            guidedPaths={rating == null ? undefined : medianPaths}
            animateReferencePaths={rating != null}
            drawnStrokes={drawnStrokes}
            issues={
              !hanziWritingIssuesSetting.isLoading &&
              hanziWritingIssuesSetting.isEnabled
                ? rating?.geometry.issues
                : undefined
            }
            showWritingIssues={
              !hanziWritingIssuesSetting.isLoading &&
              hanziWritingIssuesSetting.isEnabled
            }
            ratingResult={
              rating == null ? null : rating.correct ? `correct` : `incorrect`
            }
            onStrokeStart={() => {
              timer.pause();
            }}
            onStrokesChange={setDrawnStrokes}
            onStrokeEnd={() => {
              timer.resumeAfter(quizTimerIdleGraceMs);
            }}
          />
        </View>
        {rating?.failure === `shape` ? (
          <Text className="text-danger">
            The overall shape does not match closely enough yet. Review the
            guide and try again.
          </Text>
        ) : null}
        {rating?.failure === `stroke-segmentation` ? (
          <Text className="text-danger">
            Draw each reference stroke as a separate movement.
          </Text>
        ) : null}
        {rating?.failure === `contrastive` ? (
          <Text className="text-danger">
            A visually similar character matched at least as closely. Check the
            distinguishing strokes and try again.
          </Text>
        ) : null}
        {rating?.correct === false ? (
          <Text className="text-danger">
            Expected character: {question.hanzi}
          </Text>
        ) : null}
      </View>
    </QuizDeckQuestionSkeleton>
  );
}
