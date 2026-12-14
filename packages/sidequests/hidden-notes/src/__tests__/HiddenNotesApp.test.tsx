import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HiddenNotesApp, NOTES } from "../HiddenNotesApp";

describe("HiddenNotesApp", () => {
  it("shows every note", () => {
    render(<HiddenNotesApp />);
    for (const note of NOTES) expect(screen.getByText(note)).toBeTruthy();
  });
});
