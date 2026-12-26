import { and, desc, eq, gte, isNull, lt, type SQL } from "drizzle-orm";
import type { WorkSession } from "@smartroute/core/domain/entities/work-session";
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

  async update(
    id: string,
    patch: { startedAt: string; endedAt: string | null; storeId: string | null; storeName: string | null },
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
