import type { WorkSession, WorkTask } from "@smartroute/core/domain/entities/work-session";

export interface WorkSessionFilter {
  workerId?: string;
  /** Sessions that started at or after this instant (ISO). */
  from?: string;
  /** ...and before this one (ISO). */
  to?: string;
}

export interface IWorkSessionRepository {
  /** Newest first. */
  find(filter?: WorkSessionFilter): Promise<WorkSession[]>;
  findById(id: string): Promise<WorkSession | null>;
  /** The worker's session that is still running, if any. */
  findOpen(workerId: string): Promise<WorkSession | null>;
  /** Every running session, of all workers. */
  findAllOpen(): Promise<WorkSession[]>;
  /** The worker's most recent session, open or not (for the default branch). */
  findLatest(workerId: string): Promise<WorkSession | null>;
  /**
   * Inserts a session. An open one (endedAt null) is refused - false - when the
   * worker already has one running (unique partial index).
   */
  create(session: Omit<WorkSession, "editedAt" | "editedByName"> & { editedByName?: string | null }): Promise<boolean>;
  /** Clocks the worker out of their running session; returns it, or null when none was open. */
  closeOpen(workerId: string, endedAt: string): Promise<WorkSession | null>;
  /**
   * Switches the worker's running session to another task: closes it at `at` and
   * opens `newId` there on the same branch and rate. False when none was running.
   */
  switchTask(workerId: string, at: string, next: WorkTask, newId: string): Promise<boolean>;
  /** A supervisor's correction; stamps who edited it. */
  update(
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
  ): Promise<void>;
  /** Reprices the worker's sessions that started at or after `from` (ISO). */
  setRateFrom(workerId: string, from: string, hourlyRate: number | null): Promise<void>;
  delete(id: string): Promise<void>;
}
