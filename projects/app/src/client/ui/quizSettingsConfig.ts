import {
  practiceMeaningUserToggleSetting,
  practicePronunciationUserToggleSetting,
  practiceWritingUserToggleSetting,
  studyBookmarksUserToggleSetting,
  studyHsk1UserToggleSetting,
  studyHsk2UserToggleSetting,
  studyHsk3UserToggleSetting,
  studyHsk4UserToggleSetting,
} from "@/data/userSettings";

export const practiceCategorySettings = [
  {
    title: `Meaning`,
    description: `Practice remembering what Hanzi words mean.`,
    entity: practiceMeaningUserToggleSetting,
  },
  {
    title: `Pronunciation`,
    description: `Practice remembering how Hanzi words are pronounced.`,
    entity: practicePronunciationUserToggleSetting,
  },
  {
    title: `Writing`,
    description: `Practice writing individual Hanzi characters.`,
    entity: practiceWritingUserToggleSetting,
  },
] as const;

export const studySourceSettings = [
  { title: `Bookmarks`, entity: studyBookmarksUserToggleSetting },
  { title: `HSK 1`, entity: studyHsk1UserToggleSetting },
  { title: `HSK 2`, entity: studyHsk2UserToggleSetting },
  { title: `HSK 3`, entity: studyHsk3UserToggleSetting },
  { title: `HSK 4`, entity: studyHsk4UserToggleSetting },
] as const;
