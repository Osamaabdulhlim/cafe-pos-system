export function formatYer(amount: number): string {
  const rounded = Math.round(Number.isFinite(amount) ? amount : 0);
  return `${rounded.toLocaleString('en-US')} ر.ي`;
}

export function formatNumber(amount: number): string {
  const rounded = Math.round(Number.isFinite(amount) ? amount : 0);
  return rounded.toLocaleString('en-US');
}

export function formatUsdFromYer(amountYer: number, exchangeRate: number): string {
  if (!exchangeRate || exchangeRate <= 0) return '$0.00';
  const usd = amountYer / exchangeRate;
  return `$${usd.toFixed(2)}`;
}

export function getLocalDateKey(dateInput: Date | string = new Date()): string {
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatTime(isoString: string): string {
  const d = new Date(isoString);
  return d.toLocaleTimeString('ar-YE', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function formatDateTime(isoString: string): string {
  const d = new Date(isoString);
  return d.toLocaleString('ar-YE', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function formatDateShort(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return dateKey;
  return new Date(y, m - 1, d).toLocaleDateString('ar-YE', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

export function formatElapsed(createdIso: string, nowMs: number): {
  text: string;
  minutes: number;
  urgency: 'normal' | 'warning' | 'critical';
} {
  const diffSec = Math.max(0, Math.floor((nowMs - new Date(createdIso).getTime()) / 1000));
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  const hours = Math.floor(mins / 60);
  const remMins = mins % 60;
  const text =
    hours > 0
      ? `${hours}:${String(remMins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
      : `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  const urgency = mins >= 10 ? 'critical' : mins >= 5 ? 'warning' : 'normal';
  return { text, minutes: mins, urgency };
}

export function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

// Gentle Web Audio chime for new KDS orders (zero external audio files needed)
export function playNewOrderBeep(): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.36);
    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 500);
  } catch {
    // Browser may block audio before user gesture
  }
}
