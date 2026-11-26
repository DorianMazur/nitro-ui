import { Android, iOS } from "nitro-core";
import type { GestureRecognizer } from "./GestureRecognizer.nitro";

import type { Point } from "./PanGestureRecognizer.nitro";

export * from "#nitro/TapGestureRecognizer";

@Android({
  language: 'kotlin',
  implementation: { className: 'HybridTapGestureRecognizer' },
})
@iOS({
    language: "swift",
    implementation: {
        className: "HybridTapGestureRecognizer",
    },
    allowInheritance: false,
})
export declare class TapGestureRecognizer extends GestureRecognizer {
    public constructor();

    numberOfTapsRequired: number;
    numberOfTouchesRequired: number;

    /** The tap position in the attached view's logical coordinates. */
    readonly location: Point;

    onTap?: (recognizer: TapGestureRecognizer) => void
}