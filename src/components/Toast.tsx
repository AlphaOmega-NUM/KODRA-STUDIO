import { Check, X } from 'lucide-react';

interface ToastProps {
  message: string | null;
  onDismiss: () => void;
}

export function Toast({ message, onDismiss }: ToastProps) {
  if (!message) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 right-5 z-50 max-w-[340px] anim-tab-blur"
    >
      <div className="rounded-[12px] bg-[#111214] border border-white/14 shadow-[0_14px_34px_rgba(17,18,20,0.22)] text-white pl-3.5 pr-2 py-2.5 flex items-center gap-2.5">
        <Check
          className="w-4 h-4 shrink-0 text-[#86D7BC]"
          strokeWidth={2}
        />
        <span className="text-[13px] leading-snug flex-1">{message}</span>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="w-7 h-7 rounded-[6px] flex items-center justify-center text-[#A9AEB8] hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
        >
          <X className="w-3.5 h-3.5" strokeWidth={1.75} />
        </button>
      </div>
    </div>
  );
}
