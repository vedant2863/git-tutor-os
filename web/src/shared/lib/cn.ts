export type ClassValue = string | false | null | undefined;

/**
 * Joins truthy Tailwind class names without pulling in a runtime dependency.
 */
export function cn(...classes: ClassValue[]): string {
  return classes.filter(Boolean).join(" ");
}
