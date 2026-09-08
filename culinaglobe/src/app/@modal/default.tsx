/**
 * Nothing renders in the modal slot unless a route has been intercepted.
 * Without this file the slot 404s on hard navigation.
 */
export default function ModalDefault() {
  return null;
}
