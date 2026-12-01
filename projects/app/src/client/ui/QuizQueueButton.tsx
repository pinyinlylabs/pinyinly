import { QuizQueueLozenge } from "@/client/ui/QuizQueueLozenge";
import { Link } from "expo-router";
import { tv } from "tailwind-variants";
import { Icon } from "./Icon";

export function QuizQueueButton() {
  return (
    <Link href="/history" aria-label="History" className={queueButtonClass()}>
      <Icon size={32} className="self-center" icon="inbox-filled" />
      <QuizQueueLozenge className="absolute top-[60%] left-[52%] border-2 border-solid border-bg" />
    </Link>
  );
}

const queueButtonClass = tv({
  base: `
    relative flex size-[32px] flex-row justify-center

    md:justify-start
  `,
});
