import type { ViewValue } from "./ViewValue";

export type ViewValueProps<Props extends object> = {
  [Key in keyof Props]: Extract<Props[Key], number> extends never
    ? Props[Key]
    : Props[Key] | ViewValue;
};
