import { useLayoutEffect } from "react";
import { DiscordHomeDemo } from "./discord/DiscordHomeDemo";

export function App({ onReady }: { onReady: () => void }) {
  useLayoutEffect(onReady, [onReady]);
  return <DiscordHomeDemo />;
}
