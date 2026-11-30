import { render, screen, fireEvent } from "@testing-library/react";
import ChatWidget from "./ChatWidget";

// lucide-react ships ESM-only output that next/jest's transform doesn't
// pick up via transformIgnorePatterns in this setup — mock it out rather
// than fight the transform config, since these tests don't care about
// icon rendering specifics.
jest.mock("lucide-react", () => ({
  MessageCircle: () => <span data-testid="icon-message-circle" />,
  X: () => <span data-testid="icon-x" />,
  Send: () => <span data-testid="icon-send" />,
}));

describe("ChatWidget", () => {
  it("toggles the chat panel open and closed via the floating button", () => {
    render(<ChatWidget />);

    const toggleButton = screen.getByRole("button", { name: /toggle chat/i });
    // hidden: true because the panel has aria-hidden="true" while closed,
    // which getByRole excludes from results by default. No name filter:
    // an aria-hidden element's computed accessible name is always "" per
    // the accname spec, regardless of the hidden option, so name-based
    // matching can never find it while closed — check aria-label via
    // toHaveAttribute instead, which doesn't go through name computation.
    const panel = screen.getByRole("dialog", { hidden: true });
    expect(panel).toHaveAttribute(
      "aria-label",
      "Chat with Ayokunle's AI assistant",
    );

    expect(panel).toHaveAttribute("aria-hidden", "true");

    fireEvent.click(toggleButton);
    expect(panel).toHaveAttribute("aria-hidden", "false");

    fireEvent.click(toggleButton);
    expect(panel).toHaveAttribute("aria-hidden", "true");
  });

  it("closes the panel when Escape is pressed while open", () => {
    render(<ChatWidget />);

    const toggleButton = screen.getByRole("button", { name: /toggle chat/i });
    const panel = screen.getByRole("dialog", { hidden: true });

    fireEvent.click(toggleButton);
    expect(panel).toHaveAttribute("aria-hidden", "false");

    fireEvent.keyDown(document, { key: "Escape" });
    expect(panel).toHaveAttribute("aria-hidden", "true");
  });

  it("disables the send button until there is input text", () => {
    render(<ChatWidget />);

    fireEvent.click(screen.getByRole("button", { name: /toggle chat/i }));

    const sendButton = screen.getByRole("button", { name: /send message/i });
    expect(sendButton).toBeDisabled();

    const input = screen.getByPlaceholderText(/ask about experience, skills/i);
    fireEvent.change(input, { target: { value: "What do you work with?" } });

    expect(sendButton).not.toBeDisabled();
  });
});
