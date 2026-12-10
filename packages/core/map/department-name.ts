/**
 * A department's name as the shopper sees it. Map labels carry numbers that tell the admin
 * apart several areas of the same department ("מוצרי חלב 2", "חלבי 8"); the shopper only
 * needs the department itself. Line breaks used to fit the label on the map become spaces.
 * A label that is nothing but a number is left as is, so there's always something to show.
 */
export function shopperDepartmentName(label: string): string {
  const oneLine = label.replace(/\s*\n\s*/g, " ").trim();
  const withoutNumbers = oneLine
    .split(/\s+/)
    .filter((word) => !/^\d+$/.test(word))
    .join(" ");
  return withoutNumbers || oneLine;
}
