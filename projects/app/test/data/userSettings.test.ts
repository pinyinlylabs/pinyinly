import {
  decodeUserSettingValue,
  encodeUserSettingStoredValue,
  getEffectiveToneSetKeyForSoundId,
  getUserSettingDefaultValue,
  getUserSettingKeyInfo,
  getToneSoundNameFromSetKey,
  getImageSettingKeyPatterns,
  pronunciationMnemonicImageSetting,
  hanziWordMeaningHintImageSetting,
  imageSettingDefs,
  pinyinSoundLocationSetting,
  actorIdentityImageSetting,
  actorModelSheetImageSetting,
  locationIdentityImageSetting,
  locationThoughtChainsJsonSetting,
  locationSetIdentityImageSetting,
  pinyinSoundImageSetting,
  newSkillLessonUserToggleSetting,
  soundEffectsUserToggleSetting,
  profileOverviewUserToggleSetting,
  soundMnemonicsUserToggleSetting,
  hanziWritingIssuesUserToggleSetting,
  quizResultTooSlowUserToggleSetting,
  libraryAiExplanationUserToggleSetting,
  characterStrokeConformanceUserToggleSetting,
  libraryPageEditingUserToggleSetting,
  practiceMeaningUserToggleSetting,
  practicePronunciationUserToggleSetting,
  practiceWritingUserToggleSetting,
  defaultMeaningWeakWordRepeatCount,
  meaningWeakWordRepeatCountSetting,
  defaultPronunciationWeakWordRepeatCount,
  pronunciationWeakWordRepeatCountSetting,
  defaultWritingWeakWordRepeatCount,
  writingWeakWordRepeatCountSetting,
  studyBookmarksUserToggleSetting,
  studyHsk1UserToggleSetting,
  studyHsk2UserToggleSetting,
  studyHsk3UserToggleSetting,
  studyHsk4UserToggleSetting,
  userDisplayNameTextSetting,
  userHanziMeaningDefs,
  userHanziMeaningGlossSetting,
  userHanziMeaningNoteSetting,
  userHanziMeaningPinyinSetting,
  userSettingDefinitions,
  userHanziSettingLike,
} from "#data/userSettings.ts";
import type { PinyinSoundId, LocationId } from "#data/model.ts";
import { describe, expect, test } from "vitest";
import { 汉 } from "./helpers";

const testSoundId = `-a` as PinyinSoundId;
const testLocationId = `place_123` as LocationId;

describe(`experimental settings`, () => {
  test(`sound effects are enabled by default and registered for syncing`, () => {
    expect(
      getUserSettingDefaultValue(soundEffectsUserToggleSetting, {}),
    ).toEqual({ enabled: true });
    expect(userSettingDefinitions).toContain(soundEffectsUserToggleSetting);
  });

  test(`new skill lesson is disabled by default and registered for syncing`, () => {
    expect(
      getUserSettingDefaultValue(newSkillLessonUserToggleSetting, {}),
    ).toEqual({ enabled: false });
    expect(userSettingDefinitions).toContain(newSkillLessonUserToggleSetting);
  });

  test(`Sound mnemonics is disabled by default and registered for syncing`, () => {
    expect(
      getUserSettingDefaultValue(soundMnemonicsUserToggleSetting, {}),
    ).toEqual({ enabled: false });
    expect(userSettingDefinitions).toContain(soundMnemonicsUserToggleSetting);
  });

  test(`Profile overview is disabled by default and registered for syncing`, () => {
    expect(
      getUserSettingDefaultValue(profileOverviewUserToggleSetting, {}),
    ).toEqual({ enabled: false });
    expect(userSettingDefinitions).toContain(profileOverviewUserToggleSetting);
  });

  test(`Hanzi writing issues is disabled by default and registered for syncing`, () => {
    expect(
      getUserSettingDefaultValue(hanziWritingIssuesUserToggleSetting, {}),
    ).toEqual({ enabled: false });
    expect(userSettingDefinitions).toContain(
      hanziWritingIssuesUserToggleSetting,
    );
  });

  test(`Too slow quiz result is disabled by default and registered for syncing`, () => {
    expect(
      getUserSettingDefaultValue(quizResultTooSlowUserToggleSetting, {}),
    ).toEqual({ enabled: false });
    expect(userSettingDefinitions).toContain(
      quizResultTooSlowUserToggleSetting,
    );
  });

  test(`Library page editing is disabled by default, registered for syncing, and keeps persisted key`, () => {
    expect(
      getUserSettingDefaultValue(libraryPageEditingUserToggleSetting, {}),
    ).toEqual({ enabled: false });
    expect(userSettingDefinitions).toContain(
      libraryPageEditingUserToggleSetting,
    );
    expect(libraryPageEditingUserToggleSetting.entity.marshalKey({})).toBe(
      `wikiPageEditing`,
    );
  });

  test(`Library AI explanation is disabled by default, registered for syncing, and keeps persisted key`, () => {
    expect(
      getUserSettingDefaultValue(libraryAiExplanationUserToggleSetting, {}),
    ).toEqual({ enabled: false });
    expect(userSettingDefinitions).toContain(
      libraryAiExplanationUserToggleSetting,
    );
    expect(libraryAiExplanationUserToggleSetting.entity.marshalKey({})).toBe(
      `wikiAiExplanation`,
    );
  });

  test(`Character stroke conformance is disabled by default and registered for syncing`, () => {
    expect(
      getUserSettingDefaultValue(
        characterStrokeConformanceUserToggleSetting,
        {},
      ),
    ).toEqual({ enabled: false });
    expect(userSettingDefinitions).toContain(
      characterStrokeConformanceUserToggleSetting,
    );
  });
});

describe(`practice category settings`, () => {
  test(`are enabled by default and registered for syncing`, () => {
    expect(
      getUserSettingDefaultValue(practiceMeaningUserToggleSetting, {}),
    ).toEqual({ enabled: true });
    expect(
      getUserSettingDefaultValue(practicePronunciationUserToggleSetting, {}),
    ).toEqual({ enabled: true });
    expect(
      getUserSettingDefaultValue(practiceWritingUserToggleSetting, {}),
    ).toEqual({ enabled: true });

    expect(userSettingDefinitions).toContain(practiceMeaningUserToggleSetting);
    expect(userSettingDefinitions).toContain(
      practicePronunciationUserToggleSetting,
    );
    expect(userSettingDefinitions).toContain(practiceWritingUserToggleSetting);
  });

  test(`study source settings preserve the existing defaults`, () => {
    expect(
      getUserSettingDefaultValue(studyBookmarksUserToggleSetting, {}),
    ).toEqual({ enabled: true });
    expect(getUserSettingDefaultValue(studyHsk1UserToggleSetting, {})).toEqual({
      enabled: true,
    });
    expect(getUserSettingDefaultValue(studyHsk2UserToggleSetting, {})).toEqual({
      enabled: true,
    });
    expect(getUserSettingDefaultValue(studyHsk3UserToggleSetting, {})).toEqual({
      enabled: true,
    });
    expect(getUserSettingDefaultValue(studyHsk4UserToggleSetting, {})).toEqual({
      enabled: true,
    });

    expect(userSettingDefinitions).toContain(studyBookmarksUserToggleSetting);
    expect(userSettingDefinitions).toContain(studyHsk1UserToggleSetting);
    expect(userSettingDefinitions).toContain(studyHsk2UserToggleSetting);
    expect(userSettingDefinitions).toContain(studyHsk3UserToggleSetting);
    expect(userSettingDefinitions).toContain(studyHsk4UserToggleSetting);
  });
});

describe(`writing weak word repeat setting`, () => {
  test(`defaults to one and is registered for syncing`, () => {
    expect(defaultWritingWeakWordRepeatCount).toBe(1);
    expect(
      getUserSettingDefaultValue(writingWeakWordRepeatCountSetting, {}),
    ).toEqual({ count: 1 });
    expect(userSettingDefinitions).toContain(writingWeakWordRepeatCountSetting);
  });
});

describe(`meaning and pronunciation weak word repeat settings`, () => {
  test(`default to one and are registered for syncing`, () => {
    expect(defaultMeaningWeakWordRepeatCount).toBe(1);
    expect(
      getUserSettingDefaultValue(meaningWeakWordRepeatCountSetting, {}),
    ).toEqual({ count: 1 });
    expect(userSettingDefinitions).toContain(meaningWeakWordRepeatCountSetting);

    expect(defaultPronunciationWeakWordRepeatCount).toBe(1);
    expect(
      getUserSettingDefaultValue(pronunciationWeakWordRepeatCountSetting, {}),
    ).toEqual({ count: 1 });
    expect(userSettingDefinitions).toContain(
      pronunciationWeakWordRepeatCountSetting,
    );
  });
});

function expectUniqueSettingKeyPaths(
  settings: readonly { entity: { _def: { keyPath: string } } }[],
) {
  const keyPaths = settings.map((setting) => setting.entity._def.keyPath);
  expect(new Set(keyPaths).size).toBe(keyPaths.length);
}

describe(`imageSettings`, () => {
  test(`contains all image setting entities`, () => {
    expect(new Set(imageSettingDefs)).toEqual(
      new Set([
        actorIdentityImageSetting,
        actorModelSheetImageSetting,
        locationIdentityImageSetting,
        locationSetIdentityImageSetting,
        pinyinSoundImageSetting,
        hanziWordMeaningHintImageSetting,
        pronunciationMnemonicImageSetting,
      ]),
    );
  });

  test(`all settings have imageId field`, () => {
    for (const setting of imageSettingDefs) {
      const valueShape = setting.entity._def.valueType._def.shape;
      expect(valueShape).toHaveProperty(`imageId`);
    }
  });

  test(`imageSettingDefs has unique entries`, () => {
    expectUniqueSettingKeyPaths(imageSettingDefs);
  });
});

describe(`getImageSettingKeyPatterns`, () => {
  test(`returns SQL LIKE patterns for all image settings`, () => {
    const patterns = getImageSettingKeyPatterns();

    expect(patterns).toMatchInlineSnapshot(`
        [
          "psai/%",
          "psams/%",
          "pspi/%",
          "pspli/%",
          "psi/%",
          "hwmhi/%",
          "hphi/%",
        ]
      `);
  });

  test(`extracts prefix before first parameter`, () => {
    const patterns = getImageSettingKeyPatterns();

    // Each pattern should end with '%' for SQL LIKE matching
    for (const pattern of patterns) {
      expect(pattern).toMatch(/%$/u);
    }

    // Each pattern should have extracted the prefix before '[' correctly
    for (const pattern of patterns) {
      expect(pattern).not.toContain(`[`);
    }
  });
});

describe(`getEffectiveToneSetKeyForSoundId`, () => {
  test(`returns default set key for tone sound when setting is missing`, () => {
    expect(getEffectiveToneSetKeyForSoundId(`1` as PinyinSoundId, null)).toBe(
      `entrance`,
    );
  });

  test(`returns configured set key when value is valid`, () => {
    expect(
      getEffectiveToneSetKeyForSoundId(`5` as PinyinSoundId, `backRoom`),
    ).toBe(`backRoom`);
  });

  test(`falls back to default key when configured value is invalid`, () => {
    expect(
      getEffectiveToneSetKeyForSoundId(`4` as PinyinSoundId, `notASet`),
    ).toBe(`bathroom`);
  });

  test(`returns null for non-tone sound IDs`, () => {
    expect(
      getEffectiveToneSetKeyForSoundId(`-ang` as PinyinSoundId, `entrance`),
    ).toBeNull();
  });
});

describe(`getToneSoundNameFromSetKey`, () => {
  test(`returns canonical display names for configured set keys`, () => {
    expect(
      getToneSoundNameFromSetKey(`5` as PinyinSoundId, `hiddenCloset`),
    ).toMatchInlineSnapshot(`"hidden closet"`);
    expect(
      getToneSoundNameFromSetKey(`2` as PinyinSoundId, `backRoom`),
    ).toMatchInlineSnapshot(`"back room"`);
  });

  test(`uses default set key name when stored key is missing or invalid`, () => {
    expect(
      getToneSoundNameFromSetKey(`3` as PinyinSoundId, null),
    ).toMatchInlineSnapshot(`"basement"`);
    expect(
      getToneSoundNameFromSetKey(`1` as PinyinSoundId, `badKey`),
    ).toMatchInlineSnapshot(`"entrance"`);
  });

  test(`returns null for non-tone sound IDs`, () => {
    expect(
      getToneSoundNameFromSetKey(`zh-` as PinyinSoundId, `entrance`),
    ).toBeNull();
  });
});

describe(`getUserSettingKeyInfo`, () => {
  test(`returns marshaled key metadata for keyed settings`, () => {
    const keyInfo = getUserSettingKeyInfo(pinyinSoundLocationSetting, {
      soundId: testSoundId,
    });

    expect(keyInfo.settingKey).toBe(`pfsps/-a`);
    expect(keyInfo.keyParamAliases).toEqual([`s`]);
    expect(keyInfo.keyParamMarshaled).toEqual({ s: `-a` });
  });

  test(`returns empty key metadata for keyless settings`, () => {
    const keyInfo = getUserSettingKeyInfo(userDisplayNameTextSetting, {});

    expect(keyInfo.settingKey).toBe(`userName`);
    expect(keyInfo.keyParamAliases).toEqual([]);
    expect(keyInfo.keyParamMarshaled).toEqual({});
  });
});

describe(`decodeUserSettingValue`, () => {
  test(`decodes keyed setting when stored value omits key fields`, () => {
    const decoded = decodeUserSettingValue(
      pinyinSoundLocationSetting,
      { soundId: testSoundId },
      { p: testLocationId },
    );

    expect(decoded).toEqual({
      soundId: testSoundId,
      locationId: testLocationId,
    });
  });

  test(`returns null when stored value is null`, () => {
    const decoded = decodeUserSettingValue(
      pinyinSoundLocationSetting,
      { soundId: testSoundId },
      null,
    );

    expect(decoded).toBeNull();
  });

  test(`returns null when stored object cannot be decoded`, () => {
    const decoded = decodeUserSettingValue(
      pinyinSoundLocationSetting,
      { soundId: testSoundId },
      { notPlace: `x` },
    );

    expect(decoded).toBeNull();
  });

  test(`decodes keyless setting values directly`, () => {
    const decoded = decodeUserSettingValue(
      userDisplayNameTextSetting,
      {},
      { t: `Brad` },
    );

    expect(decoded).toEqual({ text: `Brad` });
  });

  test(`decodes location thought chains setting with json payload`, () => {
    const decoded = decodeUserSettingValue(
      locationThoughtChainsJsonSetting,
      { locationId: testLocationId },
      {
        j: {
          "-ong": [
            {
              path: [
                { anchor: `-ong` },
                { anchor: `gong`, reason: `close pronunciation` },
                { anchor: `Temple`, reason: `belongs in temple` },
              ],
              score: 90,
              strengths: [],
              weaknesses: [],
            },
          ],
        },
      },
    );

    expect(decoded).toMatchInlineSnapshot(`
        {
          "locationId": "place_123",
          "value": {
            "-ong": [
              {
                "path": [
                  {
                    "anchor": "-ong",
                  },
                  {
                    "anchor": "gong",
                    "reason": "close pronunciation",
                  },
                  {
                    "anchor": "Temple",
                    "reason": "belongs in temple",
                  },
                ],
                "score": 90,
                "strengths": [],
                "weaknesses": [],
              },
            ],
          },
        }
      `);
  });
});

describe(`encodeUserSettingStoredValue`, () => {
  test(`strips key-path fields from keyed setting stored values`, () => {
    const encoded = encodeUserSettingStoredValue(
      pinyinSoundLocationSetting,
      { soundId: testSoundId },
      {
        soundId: testSoundId,
        locationId: testLocationId,
      },
    );

    expect(encoded).toEqual({ p: testLocationId });
  });

  test(`keeps all marshaled fields for keyless settings`, () => {
    const encoded = encodeUserSettingStoredValue(
      userDisplayNameTextSetting,
      {},
      {
        text: `Brad`,
      },
    );

    expect(encoded).toEqual({ t: `Brad` });
  });

  test(`returns null when value is null`, () => {
    const encoded = encodeUserSettingStoredValue(
      userDisplayNameTextSetting,
      {},
      null,
    );

    expect(encoded).toBeNull();
  });

  test(`stores only json payload for location thought chains setting`, () => {
    const encoded = encodeUserSettingStoredValue(
      locationThoughtChainsJsonSetting,
      { locationId: testLocationId },
      {
        locationId: testLocationId,
        value: {
          "-ong": [
            {
              path: [
                { anchor: `-ong` },
                { anchor: `gong`, reason: `close pronunciation` },
                { anchor: `Temple`, reason: `belongs in temple` },
              ],
              score: 80,
              strengths: [],
              weaknesses: [],
            },
          ],
        },
      },
    );

    expect(encoded).toEqual({
      j: {
        "-ong": [
          {
            path: [
              { anchor: `-ong` },
              { anchor: `gong`, reason: `close pronunciation` },
              { anchor: `Temple`, reason: `belongs in temple` },
            ],
            score: 80,
            strengths: [],
            weaknesses: [],
          },
        ],
      },
    });
  });
});

describe(`userHanziMeaningDefs`, () => {
  test(`all user hanzi meaning entities follow uhm/[hanzi]/ convention`, () => {
    const hanziPrefix = `uhm/`;

    expect(userHanziMeaningDefs.length).toBeGreaterThan(2);
    for (const setting of userHanziMeaningDefs) {
      expect(setting.entity.keyPrefix).toBe(hanziPrefix);
    }
  });

  test(`all user hanzi meaning entities have hanzi and meaningKey parameters`, () => {
    const keyPaths = userHanziMeaningDefs.map((x) => x.entity._def.keyPath);

    expect(keyPaths).toContain(`uhm/[hanzi]/[meaningKey]/g`);
    expect(keyPaths).toContain(`uhm/[hanzi]/[meaningKey]/p`);
    expect(keyPaths).toContain(`uhm/[hanzi]/[meaningKey]/n`);

    for (const keyPath of keyPaths) {
      expect(keyPath.startsWith(`uhm/[hanzi]/[meaningKey]/`)).toBe(true);
    }
  });

  test(`userHanziMeaningDefs has unique entries`, () => {
    expectUniqueSettingKeyPaths(userHanziMeaningDefs);
  });
});

describe(`userSettingDefinitions`, () => {
  test(`has unique entries`, () => {
    expectUniqueSettingKeyPaths(userSettingDefinitions);
  });
});

describe(`userHanziSettingLike`, () => {
  test(`returns SQL LIKE pattern for querying by hanzi`, () => {
    const hanzi = 汉`好`;
    const pattern = userHanziSettingLike(hanzi);
    const expectedPattern = `${userHanziMeaningGlossSetting.entity.keyPrefix}${hanzi}/%`;

    expect(pattern).toBe(expectedPattern);
  });

  test(`pattern matches all three user meaning types (g, p, n)`, () => {
    const hanzi = 汉`测试`;
    const meaningKey = `u_abc123def456`;
    const pattern = userHanziSettingLike(hanzi);

    // Build concrete keys from entity keyPath definitions
    const fillKeyPath = (keyPath: string) =>
      keyPath.replace(`[hanzi]`, hanzi).replace(`[meaningKey]`, meaningKey);

    const glossKey = fillKeyPath(
      userHanziMeaningGlossSetting.entity._def.keyPath,
    );
    const pinyinKey = fillKeyPath(
      userHanziMeaningPinyinSetting.entity._def.keyPath,
    );
    const noteKey = fillKeyPath(
      userHanziMeaningNoteSetting.entity._def.keyPath,
    );

    const keyParams = { hanzi, meaningKey };
    const marshaledGlossKey =
      userHanziMeaningGlossSetting.entity.marshalKey(keyParams);
    const marshaledPinyinKey =
      userHanziMeaningPinyinSetting.entity.marshalKey(keyParams);
    const marshaledNoteKey =
      userHanziMeaningNoteSetting.entity.marshalKey(keyParams);

    // Validate pattern format
    expect(pattern).toMatch(/^uhm\/.*\/%$/u);

    // Ensure keyPath-derived keys and marshalKey keys agree
    expect(glossKey).toBe(marshaledGlossKey);
    expect(pinyinKey).toBe(marshaledPinyinKey);
    expect(noteKey).toBe(marshaledNoteKey);

    // Check that keys would match this pattern format (basic validation)
    const patternBase = pattern.slice(0, -1); // Remove '%'
    expect(glossKey.startsWith(patternBase)).toBe(true);
    expect(pinyinKey.startsWith(patternBase)).toBe(true);
    expect(noteKey.startsWith(patternBase)).toBe(true);
  });

  test(`pattern has no parameter placeholders`, () => {
    const pattern = userHanziSettingLike(汉`好`);

    expect(pattern).not.toContain(`[`);
    expect(pattern).not.toContain(`]`);
  });
});
