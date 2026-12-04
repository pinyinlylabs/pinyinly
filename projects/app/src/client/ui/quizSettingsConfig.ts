import {
  practiceMeaningUserToggleSetting,
  practicePronunciationUserToggleSetting,
  practiceWritingUserToggleSetting,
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
