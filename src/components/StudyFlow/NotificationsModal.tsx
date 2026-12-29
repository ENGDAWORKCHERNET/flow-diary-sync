import { FEATURE_UPDATES } from '@/lib/updates';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Bell, BellOff, Sparkles, CheckCircle2 } from 'lucide-react';

interface NotificationsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** 'popup' shows only the latest update as a one-time announcement; 'center' shows reminders + full update feed */
  mode: 'popup' | 'center';
  notificationsEnabled: boolean;
  onEnableReminders: () => void;
}

export default function NotificationsModal({
  open,
  onOpenChange,
  mode,
  notificationsEnabled,
  onEnableReminders,
}: NotificationsModalProps) {
  const latest = FEATURE_UPDATES[0];
  const visibleUpdates = mode === 'popup' && latest ? [latest] : FEATURE_UPDATES;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-3xl max-w-md w-[92vw] max-h-[88vh] overflow-y-auto p-6 glass-card-solid border border-border/60">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-primary/15 text-primary flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <DialogTitle className="font-display text-lg font-bold">
                {mode === 'popup' ? "What's New in StudyFlow" : 'Notifications & Updates'}
              </DialogTitle>
              <p className="text-xs text-muted-foreground mt-0.5">
                {mode === 'popup'
                  ? 'A new feature was just added — here is how to use it.'
                  : 'Manage class reminders and see recently added features.'}
              </p>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4 mt-2">
          {mode === 'center' && (
            <div className="rounded-2xl p-4 bg-secondary/50 border border-border/50 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    notificationsEnabled
                      ? 'bg-emerald-500/15 text-emerald-500'
                      : 'bg-primary/15 text-primary'
                  }`}
                >
                  {notificationsEnabled ? (
                    <Bell className="w-4 h-4" />
                  ) : (
                    <BellOff className="w-4 h-4" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-foreground">15-Min Class Reminders</p>
                  <p className="text-[11px] text-muted-foreground">
                    {notificationsEnabled
                      ? 'Active — alerts 15m before class with room number'
                      : 'Tap Enable to get lock-screen alerts before class'}
                  </p>
                </div>
              </div>
              <Button
                type="button"
                size="sm"
                variant={notificationsEnabled ? 'outline' : 'default'}
                onClick={onEnableReminders}
                className="rounded-xl text-xs shrink-0"
              >
                {notificationsEnabled ? (
                  <span className="inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                    Active
                  </span>
                ) : (
                  'Enable'
                )}
              </Button>
            </div>
          )}

          <div className="space-y-2.5">
            {mode === 'center' && (
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground px-0.5">
                Recent Features & How to Use Them
              </p>
            )}

            {visibleUpdates.map((item, idx) => (
              <div
                key={item.id}
                className={`rounded-2xl p-4 border space-y-1.5 ${
                  idx === 0
                    ? 'bg-primary/10 border-primary/25'
                    : 'bg-secondary/35 border-border/50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <p className="text-sm font-bold text-foreground truncate">{item.title}</p>
                    {item.badge && (
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-primary text-primary-foreground shrink-0">
                        {item.badge}
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] text-muted-foreground shrink-0">{item.date}</span>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">{item.howToUse}</p>
              </div>
            ))}
          </div>

          <Button
            type="button"
            onClick={() => onOpenChange(false)}
            className="w-full rounded-2xl h-10 text-xs font-semibold"
          >
            Got it
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
