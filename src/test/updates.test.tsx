import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { FEATURE_UPDATES, hasUnseenUpdate, markUpdatesSeen, LATEST_UPDATE_ID } from '@/lib/updates';
import NotificationsModal from '@/components/StudyFlow/NotificationsModal';

describe('Feature Update Notifications', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('tracks unseen updates once per release id', () => {
    expect(hasUnseenUpdate()).toBe(true);
    markUpdatesSeen();
    expect(hasUnseenUpdate()).toBe(false);
    // A newer release id triggers the popup again
    expect(hasUnseenUpdate(`${LATEST_UPDATE_ID}-next`)).toBe(true);
  });

  it('displays the latest feature update in popup mode and all updates in notifications center mode', () => {
    const onOpenChange = vi.fn();

    const { rerender } = render(
      <NotificationsModal
        open={true}
        onOpenChange={onOpenChange}
        mode="popup"
        notificationsEnabled={false}
        onEnableReminders={vi.fn()}
      />
    );

    expect(screen.getByText("What's New in StudyFlow")).toBeInTheDocument();
    expect(screen.getByText(FEATURE_UPDATES[0].title)).toBeInTheDocument();
    expect(screen.getByText(FEATURE_UPDATES[0].howToUse)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /got it/i }));
    expect(onOpenChange).toHaveBeenCalledWith(false);

    rerender(
      <NotificationsModal
        open={true}
        onOpenChange={onOpenChange}
        mode="center"
        notificationsEnabled={false}
        onEnableReminders={vi.fn()}
      />
    );

    expect(screen.getByText('Notifications & Updates')).toBeInTheDocument();
    expect(screen.getByText('15-Min Class Reminders')).toBeInTheDocument();
    expect(screen.getByText(FEATURE_UPDATES[1].title)).toBeInTheDocument();
  });
});
