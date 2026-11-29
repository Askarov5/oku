/**
 * Bridge between slide `string[]` fields (points, steps, …) and one Markdown
 * document in the rich-text editor / on the stage.
 */

/** Turn stored items into one Markdown string for editing and display. */
export const slideItemsToMarkdown = (
  items: string[],
  style: "bullet" | "ordered" = "bullet",
): string => {
  if (items.length === 0) return "";
  if (items.length === 1) return items[0] ?? "";

  const plain = items.every((item) => {
    const trimmed = item.trim();
    return (
      trimmed.length > 0 &&
      !trimmed.includes("\n") &&
      !/^[-*+]\s/.test(trimmed) &&
      !/^\d+\.\s/.test(trimmed)
    );
  });

  if (plain) {
    return items
      .map((item, index) =>
        style === "ordered"
          ? `${index + 1}. ${item.trim()}`
          : `- ${item.trim()}`,
      )
      .join("\n");
  }

  return items.join("\n\n");
};

/**
 * Store the editor Markdown as a single array entry so lists, tables, and
 * nested markup round-trip without being split across layout chrome.
 */
export const slideMarkdownToItems = (markdown: string): string[] => {
  const trimmed = markdown.trim();
  return trimmed ? [trimmed] : [];
};
