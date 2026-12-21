import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { Button } from "./button";
import { Badge } from "./badge";
import { Avatar } from "./avatar";
import { LiveBadge } from "./live-badge";

describe("Button", () => {
  it("applies the primary variant by default", () => {
    render(<Button>Gem</Button>);
    expect(screen.getByText("Gem")).toHaveClass("bg-primary");
  });

  it("applies the danger variant when specified", () => {
    render(<Button variant="danger">Slet</Button>);
    expect(screen.getByText("Slet")).toHaveClass("text-error");
  });
});

describe("Badge", () => {
  it("applies the error variant styling", () => {
    render(<Badge variant="error">Forsinket</Badge>);
    expect(screen.getByText("Forsinket")).toHaveClass("bg-error-container");
  });
});

describe("LiveBadge", () => {
  it("shows the live-updating label and dot", () => {
    render(<LiveBadge />);
    expect(screen.getByText("Opdateres live")).toBeInTheDocument();
  });

  it("adds the pulsing-ring animation to the dot only when pulse is true", () => {
    const { rerender } = render(<LiveBadge />);
    expect(document.querySelector(".animate-nh-pulse-ring")).not.toBeInTheDocument();
    rerender(<LiveBadge pulse={true} />);
    expect(document.querySelector(".animate-nh-pulse-ring")).toBeInTheDocument();
  });
});

describe("Avatar", () => {
  it("renders initials when no image is provided", () => {
    render(<Avatar name="Mads Jensen" />);
    expect(screen.getByText("MJ")).toBeInTheDocument();
  });

  it("renders an image when imageUrl is provided", () => {
    render(<Avatar name="Mads Jensen" imageUrl="https://example.com/mads.jpg" />);
    expect(screen.getByAltText("Mads Jensen")).toHaveAttribute("src", "https://example.com/mads.jpg");
  });
});
