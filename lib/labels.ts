export const ENTRY_TYPES = [
  { value: "lyric_draft", label: "Lyric draft" },
  { value: "lyric_revision", label: "Lyric revision" },
  { value: "video_prompt", label: "Video prompt" },
  { value: "video_edit", label: "Video edit" },
  { value: "note", label: "Note" },
] as const;

export const SOURCE_LABELS = [
  { value: "human", label: "My own writing" },
  { value: "ai_starting_point", label: "AI-generated starting point" },
  { value: "mixed", label: "Mixed" },
] as const;

export function entryTypeLabel(v: string) {
  return ENTRY_TYPES.find((t) => t.value === v)?.label ?? v;
}

export function sourceLabel(v: string) {
  return SOURCE_LABELS.find((s) => s.value === v)?.label ?? v;
}
