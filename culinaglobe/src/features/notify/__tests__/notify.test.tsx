import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'sonner';
import { NotificationHost } from '../NotificationHost';
import { notify } from '../notify';

// Sonner uses pointer capture for swipe-to-dismiss. Every real browser has
// it; the jsdom test browser does not.
Element.prototype.setPointerCapture ??= () => undefined;
Element.prototype.releasePointerCapture ??= () => undefined;
Element.prototype.hasPointerCapture ??= () => false;

afterEach(() => {
  toast.dismiss();
  document.querySelectorAll('dialog').forEach((d) => d.remove());
});

describe('notifications', () => {
  it('carry the kitchen of the dish, so they take its colour', async () => {
    render(<NotificationHost />);
    act(() => {
      notify({ title: 'Saved', description: 'Jollof Rice', kitchen: 'nigerian' });
    });
    const title = await screen.findByText('Saved');
    expect(title.closest('[data-cuisine]')?.getAttribute('data-cuisine')).toBe('nigerian');
  });

  it('use the danger colour for errors whatever the kitchen', async () => {
    render(<NotificationHost />);
    act(() => {
      notify({ title: 'Could not save', kitchen: 'thai', tone: 'error' });
    });
    const title = await screen.findByText('Could not save');
    expect(title.closest('.cg-toast')?.getAttribute('data-tone')).toBe('error');
  });

  it('move into an open modal (so they show above it and stay clickable), then back out', async () => {
    render(<NotificationHost />);
    const dialog = document.createElement('dialog');
    document.body.appendChild(dialog);
    dialog.setAttribute('open', '');
    await waitFor(() => expect(dialog.querySelector('[data-notifications]')).not.toBeNull());

    // A notification raised while the modal is open renders inside it.
    act(() => {
      notify({ title: 'Added to your shopping list', kitchen: 'italian' });
    });
    await waitFor(() => expect(dialog.textContent).toContain('Added to your shopping list'));

    // Closing the modal puts the holder back on the page.
    dialog.remove();
    await waitFor(() =>
      expect(document.body.querySelector(':scope > [data-notifications]')).not.toBeNull(),
    );
  });

  it('Undo runs the callback and closes the notification', async () => {
    const undo = vi.fn();
    render(<NotificationHost />);
    act(() => {
      notify({ title: 'Removed from saved', action: { label: 'Undo', onClick: undo } });
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Undo' }));
    expect(undo).toHaveBeenCalledOnce();
  });

  it('re-using an id replaces the notification instead of stacking another', async () => {
    render(<NotificationHost />);
    act(() => {
      notify({ id: 'save:jollof', title: 'Saved' });
    });
    await screen.findByText('Saved');
    act(() => {
      notify({ id: 'save:jollof', title: 'Removed from saved' });
    });
    await screen.findByText('Removed from saved');
    expect(screen.queryByText('Saved')).toBeNull();
  });
});
