import { projectRoot } from "#bin/util/paths.ts";
import {
  characterJsonSchema,
  hanziStrokeTypeSchema,
  hanziStrokeTypesSpecSchema,
} from "#data/model.ts";
import { loadCncharStrokeOrderJian } from "#test/data/cncharOrder.ts";
import {
  formatHanziStrokeTypes,
  getHanziStrokeSegments,
  getHanziStrokeTypeDetail,
  hanziStrokeTypeDetails,
  parseHanziStrokeTypes,
  parseMedianPolyline,
  resolveAndVerifyCharacterStrokeTypes,
  resolveCncharStrokeType,
  verifyStrokeTypeAgainstMedian,
} from "#util/strokeType.ts";
import { readFileSync } from "@pinyinly/lib/fs";
import { nonNullable } from "@pinyinly/lib/invariant";
import path from "node:path";
import { describe, expect, test } from "vitest";

const strokeOrderJian = loadCncharStrokeOrderJian();

function loadCharacterMedians(character: string): string[] {
  const filePath = path.join(
    projectRoot,
    `src/client/wiki`,
    character,
    `character.json`,
  );
  const parsed = characterJsonSchema.parse(
    JSON.parse(readFileSync(filePath, `utf8`)) as unknown,
  );
  expect(parsed.svg.medians).toBeDefined();
  return nonNullable(parsed.svg.medians);
}

describe(`hanziStrokeTypeDetails`, () => {
  test(`covers every schema option with unique Unicode characters and valid segments`, () => {
    const schemaOptions = hanziStrokeTypeSchema.options;
    expect(Object.keys(hanziStrokeTypeDetails).sort()).toEqual(
      [...schemaOptions].sort(),
    );

    const seenUnicode = new Set<string>();
    for (const code of schemaOptions) {
      const detail = getHanziStrokeTypeDetail(code);
      expect(detail.code).toBe(code);
      expect(detail.unicode).toHaveLength(1);
      expect(seenUnicode.has(detail.unicode)).toBe(false);
      seenUnicode.add(detail.unicode);
      expect(detail.unicodeName).toMatch(/^CJK STROKE [A-Z]+$/u);
      expect(detail.chineseName.length).toBeGreaterThan(0);
      expect(detail.pinyin.length).toBeGreaterThan(0);
      expect(detail.pinyin.split(` `)).toHaveLength(detail.chineseName.length);
      expect(detail.segments.length).toBeGreaterThan(0);
      expect(getHanziStrokeSegments(code)).toEqual(detail.segments);
    }

    expect(getHanziStrokeTypeDetail(`szzg`)).toEqual({
      code: `szzg`,
      unicode: `㇉`,
      unicodeName: `CJK STROKE SZWG`,
      chineseName: `竖折折钩`,
      pinyin: `shù zhé zhé gōu`,
      segments: [`shu`, `zhe`, `zhe`, `gou`],
    });
    expect(getHanziStrokeTypeDetail(`bxg`)).toMatchObject({
      chineseName: `卧钩`,
      pinyin: `wò gōu`,
    });
  });
});

describe(`parseMedianPolyline`, () => {
  test(`parses M/L polyline strings and curve paths`, () => {
    expect(parseMedianPolyline(`M 121 393 L 193 372 L 920 401`)).toEqual([
      { x: 121, y: 393 },
      { x: 193, y: 372 },
      { x: 920, y: 401 },
    ]);

    const curved = parseMedianPolyline(`M 100 500 Q 300 520 600 500`);
    expect(curved.length).toBeGreaterThanOrEqual(8);
    expect(curved[0]).toEqual({ x: 100, y: 500 });
    expect(curved.at(-1)).toEqual({ x: 600, y: 500 });
  });
});

describe(`CSV strokeTypes encoding`, () => {
  test(`parses and formats single and multi-stroke CSV strings`, () => {
    expect(hanziStrokeTypesSpecSchema.parse(`h`)).toBe(`h`);
    expect(parseHanziStrokeTypes(`h`)).toEqual([`h`]);

    const csv = hanziStrokeTypesSpecSchema.parse(`hz,szzg,h`);
    expect(csv).toBe(`hz,szzg,h`);
    const parsed = parseHanziStrokeTypes(csv);
    expect(parsed).toEqual([`hz`, `szzg`, `h`]);
    expect(formatHanziStrokeTypes(parsed)).toBe(`hz,szzg,h`);
  });

  test(`rejects invalid CSV strings`, () => {
    for (const invalid of [``, `,h`, `h,`, `h,,s`, `h, s`, `unknown`]) {
      expect(() => hanziStrokeTypesSpecSchema.parse(invalid)).toThrow();
      expect(() => parseHanziStrokeTypes(invalid)).toThrow();
    }
    expect(() => formatHanziStrokeTypes([])).toThrow();
  });
});

describe(`resolveAndVerifyCharacterStrokeTypes`, () => {
  const expectedByCharacter: Record<string, string> = {
    一: `h`,
    十: `h,s`,
    中: `s,hz,h,s`,
    马: `hz,szzg,h`,
    又: `hp,n`,
    买: `hg,d,d,h,p,d`,
    心: `d,bxg,d,d`,
    我: `p,h,sg,t,xg,p,d`,
    冰: `d,t,sg,hp,p,n`,
    专: `h,h,szp,d`,
    鼎: `s,hz,h,h,h,szz,h,p,s,h,s,hz`,
    凹: `s,hzz,s,hz,h`,
    凸: `s,h,s,hzzz,h`,
    没: `d,d,t,p,hzw,hp,n`,
    沿: `d,d,t,p,hzw,s,hz,h`,
    乃: `hzzzg,p`,
    阳: `hpwg,s,s,hz,h,h`,
    飞: `hxg,p,d`,
    乙: `hxwg`,
    九: `p,hzwg`,
    几: `p,hzwg`,
    方: `d,h,hzg,p`,
    万: `h,hzg,p`,
    四: `s,hz,p,sw,h`,
    山: `s,sz,s`,
    亏: `h,h,szzg`,
    册: `p,hzg,p,hzg,h`,
    崩: `s,sz,s,p,hzg,h,h,p,hzg,h,h`,
    健: `p,s,hz,h,h,h,h,s,hzzp,n`,
    乳: `p,d,d,p,hg,sg,t,swg`,
    吃: `s,hz,h,p,h,hzwg`,
    臀: `hz,h,p,h,s,s,h,p,d,p,hzw,hp,n,s,hzg,h,h`,
    漫: `d,d,t,s,hz,h,h,s,hz,s,s,h,hp,n`,
    馒: `p,hg,st,s,hz,h,h,s,hz,s,s,h,hp,n`,
    皙: `h,s,p,d,p,p,h,s,p,s,hz,h,h`,
    锺: `p,h,h,h,st,p,h,s,hz,h,h,s,h,h`,
    撅: `h,sg,t,h,p,d,p,h,sz,s,p,p,hg,p,n`,
    鲺: `p,hp,s,hz,h,s,h,t,hxg,h,s,hz,h,s,h,d`,
    哌: `s,hz,h,p,p,p,st,p,n`,
    癃: `d,h,p,d,t,hpwg,s,p,hp,n,h,p,h,h,s,h`,
    滚: `d,d,t,d,h,p,d,pz,d,p,st,p,n`,
    毂: `h,s,h,d,hg,h,pz,s,t,p,hzw,hp,n`,
    兜: `p,s,hz,h,h,p,st,hz,h,p,swg`,
    虐: `s,h,hg,p,h,swg,h,sz,h`,
    翰: `h,s,s,hz,h,h,h,s,p,n,hzg,d,t,hzg,d,t`,
    燮: `d,h,h,h,s,hz,h,d,p,p,d,d,p,p,d,hp,n`,
    冉: `s,hzg,s,h,h`,
    寝: `d,d,hg,d,t,s,hz,h,h,d,hg,hp,n`,
    棻: `h,s,s,p,d,hzg,p,h,s,p,n`,
    濛: `d,d,t,h,s,s,d,hg,h,h,p,wg,p,p,p,n`,
    脩: `p,s,s,p,hp,n,s,hzg,h,h`,
    邶: `s,h,t,h,st,hpwg,s`,
    雌: `s,h,s,t,h,st,p,s,d,h,h,h,s,h`,
    麒: `d,h,p,hz,s,s,h,h,st,h,st,h,s,s,h,h,h,p,d`,
    麟: `d,h,p,hz,s,s,h,h,st,h,st,d,p,h,s,p,n,p,hp,d,h,pz,s`,
    蠹: `h,s,hz,h,s,d,hg,h,p,s,hz,h,s,hz,h,s,h,d,s,hz,h,s,h,d`,
    芈: `s,h,s,h,h,h,s`,
    裒: `d,h,p,s,h,hz,h,h,p,st,p,n`,
  };

  for (const [character, expectedStrokeTypes] of Object.entries(
    expectedByCharacter,
  )) {
    test(`resolves and verifies ${character}`, () => {
      const order = strokeOrderJian[character];
      expect(order).toBeDefined();
      const medians = loadCharacterMedians(character);
      const result = resolveAndVerifyCharacterStrokeTypes(
        nonNullable(order),
        medians,
      );
      expect(result).toEqual({
        ok: true,
        strokeTypes: parseHanziStrokeTypes(expectedStrokeTypes),
      });
      if (result.ok) {
        expect(formatHanziStrokeTypes(result.strokeTypes)).toBe(
          expectedStrokeTypes,
        );
      }
    });
  }

  test(`verifies 丨 vertical median directly`, () => {
    const medians = loadCharacterMedians(`丨`);
    expect(resolveAndVerifyCharacterStrokeTypes(`f`, medians)).toEqual({
      ok: true,
      strokeTypes: [`s`],
    });
  });

  test(`rejects stroke count mismatch`, () => {
    const medians = loadCharacterMedians(`十`);
    const result = resolveAndVerifyCharacterStrokeTypes(`j`, medians);
    expect(result.ok).toBe(false);
  });

  test(`rejects swapped stroke order`, () => {
    const medians = loadCharacterMedians(`十`);
    const result = resolveAndVerifyCharacterStrokeTypes(`fj`, medians);
    expect(result.ok).toBe(false);
  });

  test(`rejects reversed stroke direction`, () => {
    const reversedHorizontal = [
      { x: 900, y: 400 },
      { x: 100, y: 400 },
    ];
    expect(verifyStrokeTypeAgainstMedian(`h`, reversedHorizontal).ok).toBe(
      false,
    );

    const downwardTi = [
      { x: 100, y: 500 },
      { x: 300, y: 300 },
    ];
    expect(verifyStrokeTypeAgainstMedian(`t`, downwardTi).ok).toBe(false);
  });

  test(`returns null for unknown cnchar letter`, () => {
    expect(
      resolveCncharStrokeType(`?`, [
        { x: 100, y: 400 },
        { x: 500, y: 400 },
      ]),
    ).toBeNull();
  });
});
