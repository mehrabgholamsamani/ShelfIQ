import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { EmptyState, StateBadge } from "./ui";

describe("shared UI states", () => {
  it("renders a human-readable compliance status", () => {
    render(<StateBadge state="CRITICAL" />);
    expect(screen.getByText("Critical")).toHaveClass("text-rose-700");
  });
  it("renders useful empty-state guidance", () => {
    render(
      <EmptyState title="No stores match" message="Adjust the filters." />,
    );
    expect(
      screen.getByRole("heading", { name: "No stores match" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Adjust the filters.")).toBeInTheDocument();
  });
});
