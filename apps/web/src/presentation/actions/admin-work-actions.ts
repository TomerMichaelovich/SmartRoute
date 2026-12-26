"use server";

import { revalidatePath } from "next/cache";
import { canMapStore, type AdminPrincipal } from "@smartroute/core/domain/entities/admin-user";
import {
  canSuperviseWork,
  OWNER_WORKER_ID,
  OWNER_WORKER_NAME,
  parseLocalDateTime,
  validateSessionTimes,
  workerIdOf,
  workerNameOf,
} from "@smartroute/core/domain/entities/work-session";
import { adminUserRepository, storeRepository, workSessionRepository } from "@/src/infrastructure/container";
import { requireAdminLogin } from "@/src/presentation/auth/admin";

/** Result shown next to a supervisor's edit form. */
export type WorkSessionFormState = { status: "error"; message: string } | { status: "saved" } | null;

// The clock sits in the admin layout, so every page under it shows the new state.
const refresh = () => revalidatePath("/admin", "layout");

/**
 * The branch picked in a form: "" = general work. A store must exist and, when
 * clocking in (`clockingIn` given), be one that login may map; supervisors
 * correcting a row may name any store.
 */
async function storeFromForm(
  formData: FormData,
  clockingIn: AdminPrincipal | null,
): Promise<{ storeId: string | null; storeName: string | null } | { error: string }> {
  const storeId = String(formData.get("storeId") ?? "");
  if (!storeId) return { storeId: null, storeName: null };
  const store = await storeRepository.findById(storeId);
  if (!store) return { error: "הסניף לא נמצא" };
  if (clockingIn && !canMapStore(clockingIn, storeId)) return { error: "אין הרשאה לסניף הזה" };
  return { storeId: store.id, storeName: store.name };
}

async function requireSupervisor(): Promise<AdminPrincipal> {
  const principal = await requireAdminLogin();
  if (!canSuperviseWork(principal)) throw new Error("Unauthorized");
  return principal;
}

/** Clock in - the start time is the server's, not the browser's. A second clock-in while working does nothing. */
export async function startWork(formData: FormData): Promise<void> {
  const principal = await requireAdminLogin();
  const store = await storeFromForm(formData, principal);
  if ("error" in store) throw new Error(store.error);
  // The rate at clock-in is kept on the session, so a later raise doesn't reprice paid months.
  const worker = principal.kind === "user" ? await adminUserRepository.findById(principal.id) : null;
  await workSessionRepository.create({
    id: crypto.randomUUID(),
    workerId: workerIdOf(principal),
    workerName: workerNameOf(principal),
    ...store,
    startedAt: new Date().toISOString(),
    endedAt: null,
    hourlyRate: worker?.hourlyRate ?? null,
  });
  refresh();
}

/** Clock out of the running session, if there is one. */
export async function stopWork(): Promise<void> {
  const principal = await requireAdminLogin();
  await workSessionRepository.closeOpen(workerIdOf(principal), new Date().toISOString());
  refresh();
}

/** Times from a supervisor's form; end may be empty only where `allowOpenEnd`. */
function timesFromForm(
  formData: FormData,
  allowOpenEnd: boolean,
): { startedAt: string; endedAt: string | null } | { error: string } {
  const startMs = parseLocalDateTime(String(formData.get("startedAt") ?? ""));
  if (startMs === null) return { error: "יש למלא שעת התחלה" };
  const endRaw = String(formData.get("endedAt") ?? "");
  const endMs = endRaw ? parseLocalDateTime(endRaw) : null;
  if (endRaw && endMs === null) return { error: "שעת סיום לא תקינה" };
  if (endMs === null && !allowOpenEnd) return { error: "יש למלא שעת סיום" };
  const error = validateSessionTimes(startMs, endMs, Date.now());
  if (error) return { error };
  return { startedAt: new Date(startMs).toISOString(), endedAt: endMs === null ? null : new Date(endMs).toISOString() };
}

/** A supervisor corrects a session (forgot to clock out, wrong branch...). */
export async function updateWorkSession(
  id: string,
  _prev: WorkSessionFormState,
  formData: FormData,
): Promise<WorkSessionFormState> {
  const principal = await requireSupervisor();
  const existing = await workSessionRepository.findById(id);
  if (!existing) return { status: "error", message: "המשמרת לא נמצאה" };
  // A finished session can't be reopened; the running one may stay open.
  const times = timesFromForm(formData, existing.endedAt === null);
  if ("error" in times) return { status: "error", message: times.error };
  // Unchanged branch: kept as is, even if the store was deleted since.
  const unchanged = String(formData.get("storeId") ?? "") === (existing.storeId ?? "");
  const store = unchanged ? { storeId: existing.storeId, storeName: existing.storeName } : await storeFromForm(formData, null);
  if ("error" in store) return { status: "error", message: store.error };
  await workSessionRepository.update(id, { ...times, ...store }, workerNameOf(principal));
  refresh();
  return { status: "saved" };
}

export async function deleteWorkSession(id: string): Promise<void> {
  await requireSupervisor();
  await workSessionRepository.delete(id);
  refresh();
}

/** A supervisor adds a finished session someone forgot to clock. */
export async function addWorkSession(_prev: WorkSessionFormState, formData: FormData): Promise<WorkSessionFormState> {
  const principal = await requireSupervisor();
  const workerId = String(formData.get("workerId") ?? "");
  let workerName: string;
  let hourlyRate: number | null = null;
  if (workerId === OWNER_WORKER_ID) {
    workerName = OWNER_WORKER_NAME;
  } else {
    const worker = workerId ? await adminUserRepository.findById(workerId) : null;
    if (!worker) return { status: "error", message: "יש לבחור עובד" };
    workerName = worker.displayName;
    hourlyRate = worker.hourlyRate;
  }
  const times = timesFromForm(formData, false);
  if ("error" in times) return { status: "error", message: times.error };
  const store = await storeFromForm(formData, null);
  if ("error" in store) return { status: "error", message: store.error };
  await workSessionRepository.create({
    id: crypto.randomUUID(),
    workerId,
    workerName,
    ...store,
    ...times,
    hourlyRate,
    editedByName: workerNameOf(principal),
  });
  refresh();
  return { status: "saved" };
}
