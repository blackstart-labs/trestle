import { fireEvent, screen, waitFor, within } from "@testing-library/svelte";

/** Answer the shared confirmation dialog the way a person would. */
export async function answer(title: string | RegExp, button: string) {
  const dialog = await screen.findByRole("dialog", { name: title });
  await fireEvent.click(within(dialog).getByRole("button", { name: button }));
  await waitFor(() => {
    if (dialog.isConnected) throw new Error("The dialog is still closing.");
  });
}
