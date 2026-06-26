import { getDb } from '../index';
import { calculateBidaFee, diffMinutes } from '../../services/bida-fee';
import { nowLocalSqlString } from '../../services/invoice-no';
import { OrdersRepo } from './orders.repo';
import { TablesRepo } from './tables.repo';
import type { BidaSession, Table } from '../../../src/shared/types';

export class BidaSessionError extends Error {
   constructor(message: string, public readonly code: string) {
      super(message);
   }
}

export const BidaSessionsRepo = {
   listByTable(tableId: number): BidaSession[] {
      return getDb()
         .prepare('SELECT * FROM bida_sessions WHERE table_id = ? ORDER BY started_at DESC')
         .all(tableId) as BidaSession[];
   },

   listByOrder(orderId: number): BidaSession[] {
      return getDb()
         .prepare('SELECT * FROM bida_sessions WHERE order_id = ? ORDER BY started_at')
         .all(orderId) as BidaSession[];
   },

   getRunningByTable(tableId: number): BidaSession | null {
      const row = getDb()
         .prepare(
            'SELECT * FROM bida_sessions WHERE table_id = ? AND ended_at IS NULL'
         )
         .get(tableId) as BidaSession | undefined;
      return row ?? null;
   },

   /**
    * Bắt đầu phiên bida cho 1 bàn:
    *   - Validate bàn là Bida + chưa có phiên running
    *   - Auto-tạo order Pending nếu chưa có
    *   - Snapshot hourly_rate
    *   - Mark bàn = occupied
    */
   start(tableId: number): BidaSession {
      const db = getDb();
      const trx = db.transaction(() => {
         const table = db.prepare('SELECT * FROM tables WHERE id = ?').get(tableId) as
            | Table
            | undefined;
         if (!table) throw new BidaSessionError('Bàn không tồn tại', 'TABLE_NOT_FOUND');
         if (table.is_deleted)
            throw new BidaSessionError('Bàn đã xóa', 'TABLE_DELETED');
         if (table.type !== 1)
            throw new BidaSessionError('Bàn này không phải bàn bida', 'NOT_BILLIARD');

         const running = db
            .prepare(
               'SELECT id FROM bida_sessions WHERE table_id = ? AND ended_at IS NULL'
            )
            .get(tableId);
         if (running)
            throw new BidaSessionError('Bàn đang có phiên chạy', 'SESSION_RUNNING');

         const order = OrdersRepo.getOrCreatePending(tableId);

         const result = db
            .prepare(
               `INSERT INTO bida_sessions (table_id, order_id, hourly_rate, started_at)
                VALUES (?, ?, ?, ?)`
            )
            .run(tableId, order.id, table.hourly_rate, nowLocalSqlString());

         TablesRepo.setOccupied(tableId, true);

         return db
            .prepare('SELECT * FROM bida_sessions WHERE id = ?')
            .get(result.lastInsertRowid) as BidaSession;
      });
      return trx();
   },

   /**
    * Kết thúc phiên đang chạy:
    *   - Tính minutes + fee theo công thức làm tròn nghìn
    *   - UPDATE bida_session
    *   - Recompute totals order
    */
   end(sessionId: number): BidaSession {
      const db = getDb();
      const trx = db.transaction(() => {
         const session = db
            .prepare('SELECT * FROM bida_sessions WHERE id = ?')
            .get(sessionId) as BidaSession | undefined;
         if (!session)
            throw new BidaSessionError('Phiên không tồn tại', 'SESSION_NOT_FOUND');
         if (session.ended_at !== null)
            throw new BidaSessionError('Phiên đã kết thúc', 'SESSION_ENDED');

         const endedAt = nowLocalSqlString();
         const minutes = diffMinutes(session.started_at, endedAt);
         const fee = calculateBidaFee(minutes, session.hourly_rate);

         db.prepare(
            'UPDATE bida_sessions SET ended_at = ?, duration_minutes = ?, fee = ? WHERE id = ?'
         ).run(endedAt, Math.round(minutes), fee, sessionId);

         OrdersRepo._recomputeTotals(session.order_id);

         return db
            .prepare('SELECT * FROM bida_sessions WHERE id = ?')
            .get(sessionId) as BidaSession;
      });
      return trx();
   },

   /**
    * Chỉnh giờ bắt đầu phiên đang chạy (VD: quên bấm start).
    * Validate: phiên phải running, thời gian mới ≤ hiện tại.
    */
   updateStartTime(sessionId: number, newStartedAt: string): BidaSession {
      const db = getDb();
      const trx = db.transaction(() => {
         const session = db
            .prepare('SELECT * FROM bida_sessions WHERE id = ?')
            .get(sessionId) as BidaSession | undefined;
         if (!session)
            throw new BidaSessionError('Phiên không tồn tại', 'SESSION_NOT_FOUND');
         if (session.ended_at !== null)
            throw new BidaSessionError('Phiên đã kết thúc, không thể chỉnh giờ bắt đầu', 'SESSION_ENDED');

         const newTime = new Date(newStartedAt).getTime();
         if (isNaN(newTime))
            throw new BidaSessionError('Thời gian không hợp lệ', 'INVALID_TIME');
         if (newTime > Date.now())
            throw new BidaSessionError('Không thể đặt giờ bắt đầu trong tương lai', 'FUTURE_TIME');

         db.prepare('UPDATE bida_sessions SET started_at = ? WHERE id = ?')
            .run(newStartedAt, sessionId);

         return db
            .prepare('SELECT * FROM bida_sessions WHERE id = ?')
            .get(sessionId) as BidaSession;
      });
      return trx();
   },
};
