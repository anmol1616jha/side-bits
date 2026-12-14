export const NOTES = [
  "The kettle has opinions about Tuesdays and keeps them to itself until about four in the afternoon.",
  "Somewhere a spreadsheet is quietly holding a single cell that says “ask Priya”, and nobody remembers why.",
  "Seventeen paper clips, one rubber band and a receipt for a sandwich bought in 2019. A full inventory.",
  "If the moon were made of cheese it would still need a better marketing team than the sun.",
  "Note to self: the plant on the left is fine. The plant on the right is pretending.",
];

/** Placeholder private project: a few paragraphs of random text. */
export function HiddenNotesApp() {
  return (
    <div className="space-y-4">
      {NOTES.map((note) => (
        <p key={note} className="rounded-sm border border-border bg-surface px-4 py-3">
          {note}
        </p>
      ))}
    </div>
  );
}
