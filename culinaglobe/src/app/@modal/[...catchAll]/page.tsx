/**
 * Closes the recipe modal when someone follows a link out of it.
 *
 * Parallel-route slots keep showing their last content on client-side
 * navigation to a URL they do not match. Without this, tapping a link inside
 * a recipe modal (the cuisine name, or "Open list" in a notification) changed
 * the page underneath but left the modal open on top. Matching every other
 * URL to an empty page closes it. (Next.js docs: Parallel Routes → Modals.)
 */
export default function CloseModal() {
  return null;
}
