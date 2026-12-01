import type { AccessibilityRole } from "../specs/View.nitro"

/** What a view is doing, read by screen readers after its label and role. */
export type AccessibilityState = {
  /** Read as disabled. It doesn't block touches. */
  disabled?: boolean
  /** Read as selected, such as the current tab. */
  selected?: boolean
  /** Whether a checkbox, switch or toggle button is on. `'mixed'` is partly on. */
  checked?: boolean | 'mixed'
  /** Whether a disclosure is expanded. Leave it unset for a view that can't expand. */
  expanded?: boolean
  /** Read as busy, such as while the view loads. */
  busy?: boolean
}

/** The current value of a view such as a slider or a progress bar. */
export type AccessibilityValue = {
  /** The lower bound of the range. */
  min?: number
  /** The upper bound of the range. */
  max?: number
  /** The current value. With `min` and `max`, screen readers read it as a percentage. */
  now?: number
  /** Read instead of `now` when set, e.g. "50 percent". */
  text?: string
}

/** Props that describe a view to screen readers such as VoiceOver and TalkBack. */
export type AccessibilityProps = {
  /**
   * Makes this view one screen reader element that reads its children together.
   * Defaults to `true` for `Text` and `TextInput`, and `false` for other views.
   */
  accessible?: boolean
  /**
   * The text screen readers read for this view instead of its content.
   * A grouped view without a label reads its children's text.
   */
  accessibilityLabel?: string
  /** Describes what happens when the user acts on this view, e.g. "Opens the message". Read after the label. */
  accessibilityHint?: string
  /** Tells screen readers what kind of element this view is, such as a button or a heading. */
  accessibilityRole?: AccessibilityRole
  /**
   * What the view is doing, such as `{ checked: true }` or `{ expanded: false }`.
   * Compared field by field, so an inline object only updates the fields that changed.
   */
  accessibilityState?: AccessibilityState
  /** Hides this view and its children from screen readers, such as decorative content. */
  accessibilityHidden?: boolean
  /**
   * The current value, such as a slider's position or a download's progress.
   * Compared field by field, like `accessibilityState`.
   */
  accessibilityValue?: AccessibilityValue
}
