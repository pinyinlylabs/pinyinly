import type { HanziWord } from "@/data/model";
import { hanziFromHanziWord, meaningKeyFromHanziWord } from "@/dictionary";
import type { PropsWithChildren } from "react";
import { HanziLink } from "./HanziLink";

export const HanziWordLink = ({
  hanziWord,
  children,
}: PropsWithChildren<{
  hanziWord: HanziWord;
}>) => {
  const hanzi = hanziFromHanziWord(hanziWord);
  const meaningKey = meaningKeyFromHanziWord(hanziWord);

  return (
    <HanziLink hanzi={hanzi} meaningKey={meaningKey}>
      {children}
    </HanziLink>
  );
};
