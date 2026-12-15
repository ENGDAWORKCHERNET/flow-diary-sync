import { useRef, useState } from 'react';
import {
  createBackup,
  downloadBackupFile,
  parseBackup,
  restoreBackup,
  serializeBackupCode,
  type StudyFlowBackup,
} from '@/lib/backup';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import {
  Download,
  Upload,
  Copy,
  Check,
  AlertTriangle,
  CheckCircle2,
  ClipboardPaste,
} from 'lucide-react';
import { toast } from 'sonner';

interface BackupModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function BackupModal({ open, onOpenChange }: BackupModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [copied, setCopied] = useState(false);
  const [showPaste, setShowPaste] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [pendingBackup, setPendingBackup] = useState<StudyFlowBackup | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const currentSnapshot = createBackup();

  const handleExportFile = () => {
    try {
      const filename = downloadBackupFile(currentSnapshot);
      toast.success('Backup downloaded', {
        description: `Saved ${filename}. Send it to your other device to restore.`,
      });
    } catch {
      toast.error('Failed to download backup file.');
    }
  };

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(serializeBackupCode(currentSnapshot));
      setCopied(true);
      toast.success('Backup code copied', {
        description: 'Paste it in Telegram/WhatsApp or notes, then paste it into your other device.',
      });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Could not copy to clipboard.');
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = parseBackup(text);
      setPendingBackup(parsed);
      setErrorMsg(null);
    } catch (err) {
      setPendingBackup(null);
      setErrorMsg(err instanceof Error ? err.message : 'Could not read backup file.');
    }
  };

  const handleParsePaste = () => {
    if (!pasteText.trim()) return;
    try {
      const parsed = parseBackup(pasteText.trim());
      setPendingBackup(parsed);
      setErrorMsg(null);
    } catch (err) {
      setPendingBackup(null);
      setErrorMsg(err instanceof Error ? err.message : 'Invalid backup text.');
    }
  };

  const handleConfirmRestore = () => {
    if (!pendingBackup) return;
    const summary = restoreBackup(pendingBackup);
    toast.success('Data restored!', {
      description: `Loaded ${summary.scheduleCount} classes, ${summary.tasksCount} tasks/notes, and ${summary.attendanceCount} attendance logs.`,
    });
    setPendingBackup(null);
    onOpenChange(false);
    // Reload so all contexts re-read localStorage cleanly
    setTimeout(() => window.location.reload(), 300);
  };

  const handleClose = (nextOpen: boolean) => {
    if (!nextOpen) {
      setPendingBackup(null);
      setErrorMsg(null);
      setShowPaste(false);
      setPasteText('');
    }
    onOpenChange(nextOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="rounded-3xl max-w-md w-[92vw] max-h-[90vh] overflow-y-auto p-6 glass-card-solid border border-border/60">
        <DialogHeader>
          <DialogTitle className="font-display text-lg font-bold">
            Backup & Move Device
          </DialogTitle>
          <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
            Export your StudyFlow data to move to a new phone or computer, or import a backup file here.
          </p>
        </DialogHeader>

        <div className="space-y-5 mt-2">
          {/* Current Device Summary */}
          <div className="rounded-2xl bg-secondary/50 p-3.5 text-xs flex items-center justify-between gap-2">
            <span className="text-muted-foreground font-medium">On this device:</span>
            <span className="font-semibold text-foreground text-right">
              {currentSnapshot.data.schedule.length} classes · {currentSnapshot.data.tasks.length} tasks/notes ·{' '}
              {currentSnapshot.data.attendanceRecords.length} logs
            </span>
          </div>

          {/* Export Section */}
          <div className="space-y-2.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground px-0.5">
              1. Export from this device
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <Button
                type="button"
                onClick={handleExportFile}
                className="rounded-2xl h-11 gap-2 font-semibold text-xs"
              >
                <Download className="w-4 h-4" />
                Download Backup
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={handleCopyText}
                className="rounded-2xl h-11 gap-2 font-semibold text-xs"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                {copied ? 'Copied!' : 'Copy Backup Text'}
              </Button>
            </div>
          </div>

          {/* Import Section */}
          <div className="space-y-3 pt-2 border-t border-border/50">
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground px-0.5">
              2. Restore on new device
            </p>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              className="hidden"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <Button
                type="button"
                variant="secondary"
                onClick={() => fileInputRef.current?.click()}
                className="rounded-2xl h-11 gap-2 font-semibold text-xs"
              >
                <Upload className="w-4 h-4" />
                Choose Backup File
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => setShowPaste(p => !p)}
                className="rounded-2xl h-11 gap-2 font-semibold text-xs"
              >
                <ClipboardPaste className="w-4 h-4" />
                {showPaste ? 'Hide Paste Box' : 'Paste Backup Text'}
              </Button>
            </div>

            {showPaste && (
              <div className="space-y-2 animate-fade-in">
                <Textarea
                  value={pasteText}
                  onChange={e => setPasteText(e.target.value)}
                  placeholder='Paste your StudyFlow backup code or JSON here...'
                  rows={4}
                  className="rounded-xl text-xs font-mono resize-none"
                />
                <Button
                  type="button"
                  size="sm"
                  onClick={handleParsePaste}
                  disabled={!pasteText.trim()}
                  className="w-full rounded-xl text-xs"
                >
                  Check Pasted Backup
                </Button>
              </div>
            )}

            {errorMsg && (
              <div className="rounded-2xl p-3 bg-destructive/10 border border-destructive/30 text-destructive text-xs flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {pendingBackup && (
              <div className="rounded-2xl p-4 bg-emerald-500/10 border border-emerald-500/30 space-y-3 animate-fade-in">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                  <div className="text-xs space-y-1">
                    <p className="font-bold text-foreground">Backup Ready to Restore</p>
                    <p className="text-muted-foreground">
                      Saved {new Date(pendingBackup.exportedAt).toLocaleString()}
                    </p>
                    <p className="font-medium text-foreground">
                      {pendingBackup.data.schedule.length} classes · {pendingBackup.data.tasks.length} tasks/notes ·{' '}
                      {pendingBackup.data.attendanceRecords.length} attendance logs
                    </p>
                  </div>
                </div>
                <p className="text-[11px] text-amber-600 dark:text-amber-400 font-medium">
                  Restoring will replace the current data on this device.
                </p>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    onClick={handleConfirmRestore}
                    className="flex-1 rounded-xl text-xs font-semibold"
                  >
                    Restore & Reload
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => setPendingBackup(null)}
                    className="rounded-xl text-xs"
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
