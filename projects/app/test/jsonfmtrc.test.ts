// pyly-not-src-test

import { format } from "@pinyinly/lib/jsonfmt";
import { workspaceRoot } from "#bin/util/paths.ts";
import * as fs from "@pinyinly/lib/fs";
import path from "node:path";
import { expect, test } from "vitest";

type JsonFmtConfig = {
  rules: Array<{
    files: string[];
    indent: number;
  }>;
};

const jsonFmtConfigPath = path.resolve(workspaceRoot, `.jsonfmtrc.json`);

const chunkSize = 64;

test(
  `app json formatter rules are respected by formatted files`,
  { timeout: 120_000 },
  async () => {
    const jsonFmtConfig = JSON.parse(
      await fs.readFile(jsonFmtConfigPath, `utf8`),
    ) as JsonFmtConfig;

    const matchedFilePaths = [
      ...new Set(
        await fs.glob(
          jsonFmtConfig.rules.flatMap((rule) =>
            rule.files.map((pattern) => resolveWorkspacePattern(pattern)),
          ),
        ),
      ),
    ];

    expect(matchedFilePaths.length).toBeGreaterThan(0);

    const mismatches: Array<{ filePath: string; formattedContent: string }> =
      [];
    for (let i = 0; i < matchedFilePaths.length; i += chunkSize) {
      const chunk = matchedFilePaths.slice(i, i + chunkSize);
      const results = await Promise.all(
        chunk.map(async (filePath) => {
          const actualContent = await fs.readFile(filePath, `utf8`);
          const formattedContent = await format(filePath, actualContent);
          return formattedContent === actualContent
            ? null
            : { filePath, formattedContent };
        }),
      );
      for (const result of results) {
        if (result != null) {
          mismatches.push(result);
        }
      }
    }

    for (const { filePath, formattedContent } of mismatches) {
      await expect(formattedContent, `File: ${filePath}`).toMatchFileSnapshot(
        filePath,
      );
    }
  },
);

function resolveWorkspacePattern(pattern: string): string {
  return path.resolve(workspaceRoot, normalizeWorkspacePattern(pattern));
}

function normalizeWorkspacePattern(pattern: string): string {
  return pattern.replace(/^\//u, ``);
}
