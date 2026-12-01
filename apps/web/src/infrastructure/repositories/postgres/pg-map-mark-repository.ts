import { and, eq, inArray } from "drizzle-orm";
import { db } from "../../db/client";
import { mapNodeMarks } from "../../db/schema";
import type { IMapMarkRepository } from "../interfaces/map-mark-repository";

export class PgMapMarkRepository implements IMapMarkRepository {
  async findMarkedNodeIds(storeId: string): Promise<string[]> {
    const rows = await db
      .select({ nodeId: mapNodeMarks.nodeId })
      .from(mapNodeMarks)
      .where(eq(mapNodeMarks.storeId, storeId));
    return rows.map((r) => r.nodeId);
  }

  async mark(storeId: string, nodeIds: string[]): Promise<void> {
    if (nodeIds.length === 0) return;
    const markedAt = new Date().toISOString();
    await db
      .insert(mapNodeMarks)
      .values(nodeIds.map((nodeId) => ({ nodeId, storeId, markedAt })))
      .onConflictDoNothing();
  }

  async unmark(storeId: string, nodeIds: string[]): Promise<void> {
    if (nodeIds.length === 0) return;
    await db
      .delete(mapNodeMarks)
      .where(and(eq(mapNodeMarks.storeId, storeId), inArray(mapNodeMarks.nodeId, nodeIds)));
  }

  async deleteByStore(storeId: string): Promise<void> {
    await db.delete(mapNodeMarks).where(eq(mapNodeMarks.storeId, storeId));
  }
}
