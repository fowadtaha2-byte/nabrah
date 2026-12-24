'use client';

interface MissedCallBubbleProps {
  content: string;
  createdAt?: string;
  isMine?: boolean;
}

export function MissedCallBubble({ content, createdAt, isMine }: MissedCallBubbleProps) {
  return (
    <div className={`flex ${isMine ? 'justify-end' : 'justify-start'} my-1.5`}>
      <div className="flex items-center gap-3 rounded-2xl border border-rose-500/30 bg-rose-950/50 px-4 py-2.5 text-rose-100">
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-rose-500/20 text-rose-300">
          📞
        </span>
        <div className="text-right">
          <p className="text-sm font-medium">{content || 'مكالمة فائتة'}</p>
          {createdAt && (
            <span className="text-[11px] text-rose-200/70">
              {new Date(createdAt).toLocaleTimeString('ar-SA', {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
