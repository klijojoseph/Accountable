import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { ConfirmDialog, impactLines, Modal } from "./ConfirmDialog";

describe("impactLines", () => {
  it("says what stays and what is deleted, in the singular and the plural", () => {
    expect(
      impactLines({
        unlinks: [{ record: "contacts", count: 1 }],
        removes: [{ record: "activities", count: 3 }],
      }),
    ).toEqual(["1 contact will stay, but lose the link to this record.", "3 activities will be deleted."]);
  });

  it("leaves out records with no count", () => {
    expect(
      impactLines({ unlinks: [{ record: "contacts", count: 0 }], removes: [{ record: "deals", count: 1 }] }),
    ).toEqual(["1 deal will be deleted."]);
  });

  it("names a record it does not know by its own name", () => {
    expect(impactLines({ unlinks: [], removes: [{ record: "notes", count: 2 }] })).toEqual([
      "2 notes will be deleted.",
    ]);
  });
});

describe("Modal", () => {
  it("closes when Escape is pressed inside it", () => {
    const onClose = vi.fn();
    render(
      <Modal title="Edit" onClose={onClose}>
        <p>Body</p>
      </Modal>,
    );
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("ignores other keys", () => {
    const onClose = vi.fn();
    render(
      <Modal title="Edit" onClose={onClose}>
        <p>Body</p>
      </Modal>,
    );
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Enter" });
    expect(onClose).not.toHaveBeenCalled();
  });

  it("closes when the backdrop is pressed, but not when the dialog is", () => {
    const onClose = vi.fn();
    render(
      <Modal title="Edit" onClose={onClose}>
        <p>Body</p>
      </Modal>,
    );
    const dialog = screen.getByRole("dialog");
    fireEvent.mouseDown(dialog);
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.mouseDown(dialog.parentElement!);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe("ConfirmDialog", () => {
  const props = {
    title: "Delete Acme?",
    message: "This cannot be undone.",
    confirmLabel: "Delete organization",
    busy: false,
  };

  it("shows the message, the impact and any error", () => {
    render(
      <ConfirmDialog
        {...props}
        impact={{ unlinks: [], removes: [{ record: "deals", count: 2 }] }}
        error="Could not delete."
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />,
    );
    expect(screen.getByText("This cannot be undone.")).toBeInTheDocument();
    expect(screen.getByText("2 deals will be deleted.")).toBeInTheDocument();
    expect(screen.getByText("Could not delete.")).toBeInTheDocument();
  });

  it("calls onConfirm and onCancel from its buttons", async () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    render(<ConfirmDialog {...props} onConfirm={onConfirm} onCancel={onCancel} />);
    await userEvent.click(screen.getByRole("button", { name: "Delete organization" }));
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("disables the confirm button while the delete is running", () => {
    render(<ConfirmDialog {...props} busy onConfirm={vi.fn()} onCancel={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Delete organization" })).toBeDisabled();
  });
});
