// Utilities dùng chung renderer

export function fmtVND(n: number): string {
   if (!Number.isFinite(n)) return '0đ';
   return n.toLocaleString('vi-VN') + 'đ';
}

/** Format duration giây → "HH:MM:SS" hoặc "MM:SS" nếu <1 giờ. */
export function fmtDuration(totalSeconds: number): string {
   if (!Number.isFinite(totalSeconds) || totalSeconds < 0) totalSeconds = 0;
   const s = Math.floor(totalSeconds);
   const hh = Math.floor(s / 3600);
   const mm = Math.floor((s % 3600) / 60);
   const ss = s % 60;
   const pad = (n: number) => String(n).padStart(2, '0');
   if (hh > 0) return `${pad(hh)}:${pad(mm)}:${pad(ss)}`;
   return `${pad(mm)}:${pad(ss)}`;
}

/** Parse SQL local datetime ('YYYY-MM-DD HH:MM:SS') → ms epoch. */
export function parseLocalDt(s: string): number {
   // new Date('YYYY-MM-DD HH:MM:SS') treats as local time on most browsers
   return new Date(s.replace(' ', 'T')).getTime();
}

/** Format giờ:phút từ SQL local datetime, vd "08:30". */
export function fmtHm(s: string): string {
   const d = new Date(s.replace(' ', 'T'));
   return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** Format dd/MM HH:mm */
export function fmtDayHm(s: string): string {
   const d = new Date(s.replace(' ', 'T'));
   const dd = String(d.getDate()).padStart(2, '0');
   const mm = String(d.getMonth() + 1).padStart(2, '0');
   return `${dd}/${mm} ${fmtHm(s)}`;
}

/** SPEC 2.9: Format khoảng thời gian giờ session.
 *  Cùng ngày: '08:00 → 08:30'. Khác ngày: '01/06 23:50 → 02/06 00:30'.
 */
export function fmtSessionRange(startedAt: string, endedAt: string | null, nowMs?: number): string {
   const end = endedAt
      ? endedAt
      : (() => {
            const t = nowMs ?? Date.now();
            const d = new Date(t);
            const pad = (n: number) => String(n).padStart(2, '0');
            return (
               `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ` +
               `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
            );
         })();

   const dStart = new Date(startedAt.replace(' ', 'T'));
   const dEnd = new Date(end.replace(' ', 'T'));
   const sameDay =
      dStart.getFullYear() === dEnd.getFullYear() &&
      dStart.getMonth() === dEnd.getMonth() &&
      dStart.getDate() === dEnd.getDate();
   if (sameDay) return `${fmtHm(startedAt)} → ${fmtHm(end)}`;
   return `${fmtDayHm(startedAt)} → ${fmtDayHm(end)}`;
}

/** Làm tròn nghìn (đồng bộ với service fee). */
export function roundUpToThousand(n: number): number {
   return Math.ceil(n / 1000) * 1000;
}

/** Phí phiên bida (renderer-side preview). Đồng bộ với electron/services/bida-fee.ts. */
export function calculateBidaFee(durationMinutes: number, hourlyRate: number): number {
   if (durationMinutes <= 0 || hourlyRate <= 0) return 0;
   const raw = (durationMinutes / 60) * hourlyRate;
   return Math.ceil(raw / 1000) * 1000;
}

/** Số phút giữa 2 mốc thời gian SQL local. */
export function diffMinutes(startedAt: string, endedAt: string): number {
   const start = new Date(startedAt.replace(' ', 'T')).getTime();
   const end = new Date(endedAt.replace(' ', 'T')).getTime();
   return Math.max(0, (end - start) / 1000 / 60);
}

/** Bỏ dấu tiếng Việt cho search. */
export function removeDiacritics(s: string): string {
   return s
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D');
}

/** Tên thứ tiếng Việt. */
export function fmtWeekday(date = new Date()): string {
   const days = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
   return days[date.getDay()];
}

export function fmtTodayHeader(date = new Date()): string {
   return `${fmtWeekday(date)}, ${date.getDate()}/${date.getMonth() + 1}/${date.getFullYear()}`;
}

/** Repo result helper. */
export type RepoResult<T> = T | { error: string };

export const isError = <T,>(v: T | { error: string }): v is { error: string } =>
   v !== null && typeof v === 'object' && 'error' in (v as object);
