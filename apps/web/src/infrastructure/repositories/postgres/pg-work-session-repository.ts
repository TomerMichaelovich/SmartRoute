import { and, desc, eq, gte, isNull, lt, sql, type SQL } from "drizzle-orm";
import { isWorkTaskKind, type WorkSession, type WorkTask } from "@smartroute/core/domain/entities/work-session";
import { db } from "../../db/client";
import { workSessions } from "../../db/schema";
import type { IWorkSessionRepository, WorkSessionFilter } from "../interfaces/work-session-repository";

type Row = typeof workSessions.$inferSelect;

function toWorkSession(row: Row): WorkSession {
  return {
    id: row.id,
    workerId: row.workerId,
    workerName: row.workerName,
    storeId: row.storeId,
    storeName: row.storeName,
    startedAt: row.startedAt,
    endedAt: row.endedAt,
    hourlyRate: row.hourlyRate,
    // An unknown kind (written by newer code, say) reads as no task rather than breaking the page.
    taskKind: isWorkTaskKind(row.taskKind) ? row.taskKind : null,
    taskNote: row.taskNote,
    editedByName: row.editedByName,
    editedAt: row.editedAt,
  };
}

export class PgWorkSessionRepository implements IWorkSessionRepository {
  async find(filter: WorkSessionFilter = {}): Promise<WorkSession[]> {
    const conditions: SQL[] = [];
    if (filter.workerId) conditions.push(eq(workSessions.workerId, filter.workerId));
    if (filter.from) conditions.push(gte(workSessions.startedAt, filter.from));
    if (filter.to) conditions.push(lt(workSessions.startedAt, filter.to));
    const rows = await db
      .select()
      .from(workSessions)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(workSessions.startedAt));
    return rows.map(toWorkSession);
  }

  async findById(id: string): Promise<WorkSession | null> {
    const [row] = await db.select().from(workSessions).where(eq(workSessions.id, id));
    return row ? toWorkSession(row) : null;
  }

  async findOpen(workerId: string): Promise<WorkSession | null> {
    const [row] = await db
      .select()
      .from(workSessions)
      .where(and(eq(workSessions.workerId, workerId), isNull(workSessions.endedAt)));
    return row ? toWorkSession(row) : null;
  }

  async findAllOpen(): Promise<WorkSession[]> {
    const rows = await db.select().from(workSessions).where(isNull(workSessions.endedAt)).orderBy(desc(workSessions.startedAt));
    return rows.map(toWorkSession);
  }

  async findLatest(workerId: string): Promise<WorkSession | null> {
    const [row] = await db
      .select()
      .from(workSessions)
      .where(eq(workSessions.workerId, workerId))
      .orderBy(desc(workSessions.startedAt))
      .limit(1);
    return row ? toWorkSession(row) : null;
  }

  async create(session: Omit<WorkSession, "editedAt" | "editedByName"> & { editedByName?: string | null }): Promise<boolean> {
    const inserted = await db
      .insert(workSessions)
      .values({ ...session, editedAt: session.editedByName ? new Date().toISOString() : null })
      // The only conflict an insert with a fresh id can hit is a second open session.
      .onConflictDoNothing()
      .returning({ id: workSessions.id });
    return inserted.length > 0;
  }

  async closeOpen(workerId: string, endedAt: string): Promise<WorkSession | null> {
    const [row] = await db
      .update(workSessions)
      .set({ endedAt })
      .where(and(eq(workSessions.workerId, workerId), isNull(workSessions.endedAt)))
      .returning();
    return row ? toWorkSession(row) : null;
  }

  async switchTask(workerId: string, at: string, next: WorkTask, newId: string): Promise<boolean> {
    // One statement: close the running row and open its successor on the same
    // branch and rate. The insert reads from the closed row, so nothing opens when
    // the worker was clocked out meanwhile (another tab), and closing it first frees
    // the one-open-session index for the new row.
    const result = await db.execute(sql`
      WITH closed AS (
        UPDATE work_sessions SET ended_at = ${at}
        WHERE worker_id = ${workerId} AND ended_at IS NULL
        RETURNING worker_id, worker_name, store_id, store_name, hourly_rate
      )
      INSERT INTO work_sessions (id, worker_id, worker_name, store_id, store_name, started_at, ended_at, hourly_rate, task_kind, task_note)
      -- Casts: parameters in a SELECT list would otherwise be typed text.
      SELECT ${newId}::text, worker_id, worker_name, store_id, store_name, ${at}::timestamp, NULL, hourly_rate,
             ${next.taskKind}::text, ${next.taskNote}::text
      FROM closed
      RETURNING id`);
    return result.rows.length > 0;
  }

  async update(
    id: string,
    patch: {
      startedAt: string;
      endedAt: string | null;
      storeId: string | null;
      storeName: string | null;
      taskKind: WorkTask["taskKind"] | null;
      taskNote: string | null;
    },
    editedByName: string,
  ): Promise<void> {
    await db
      .update(workSessions)
      .set({ ...patch, editedByName, editedAt: new Date().toISOString() })
      .where(eq(workSessions.id, id));
  }

  async setRateFrom(workerId: string, from: string, hourlyRate: number | null): Promise<void> {
    await db
      .update(workSessions)
      .set({ hourlyRate })
      .where(and(eq(workSessions.workerId, workerId), gte(workSessions.startedAt, from)));
  }

  async delete(id: string): Promise<void> {
    await db.delete(workSessions).where(eq(workSessions.id, id));
  }
}
