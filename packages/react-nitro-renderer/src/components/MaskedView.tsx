import type { ReactNode } from "react";
import { uiManager } from "../UIManager";
import { registerView } from "../ViewRegistry";
import { View, type ViewProps } from "./View";

export type MaskedViewProps = ViewProps & { maskElement: ReactNode };
export const NativeMaskedView = registerView("MaskedView", () => uiManager.createMaskedView(), {}, "View");

export function MaskedView({ maskElement, children, ...props }: MaskedViewProps) {
  return (
    <NativeMaskedView {...props}>
      <View layout={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }}>
        {maskElement}
      </View>
      {children}
    </NativeMaskedView>
  );
}
