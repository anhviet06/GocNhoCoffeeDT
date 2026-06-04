/**
 * Tính phí phiên bida theo công thức gocnho:
 *   fee = ceil((minutes / 60 * hourlyRate) / 1000) * 1000
 * Tức là làm tròn lên về nghìn gần nhất. Không có phí tối thiểu.
 *
 * Ví dụ:
 *   50p × 30.000đ/giờ → ceil(25.000 / 1000) × 1000 = 25.000đ
 *   3p × 30.000đ/giờ  → ceil(1.500 / 1000) × 1000 = 2.000đ
 */
export function calculateBidaFee(durationMinutes: number, hourlyRate: number): number {
   if (durationMinutes <= 0 || hourlyRate <= 0) return 0;
   const raw = (durationMinutes / 60) * hourlyRate;
   return Math.ceil(raw / 1000) * 1000;
}

/**
 * Tính số phút giữa 2 mốc thời gian (ISO/SQL local).
 * Không làm tròn — service caller tự quyết định.
 */
export function diffMinutes(startedAt: string, endedAt: string): number {
   const start = new Date(startedAt).getTime();
   const end = new Date(endedAt).getTime();
   return Math.max(0, (end - start) / 1000 / 60);
}

/**
 * Tính fee realtime cho phiên đang chạy (UI dùng để hiển thị).
 * Tham số `now` là thời điểm hiện tại (ms epoch).
 */
export function calculateBidaFeeRealtime(
   startedAt: string,
   hourlyRate: number,
   now: number = Date.now()
): { minutes: number; fee: number } {
   const start = new Date(startedAt).getTime();
   const minutes = Math.max(0, (now - start) / 1000 / 60);
   return { minutes, fee: calculateBidaFee(minutes, hourlyRate) };
}
