import { NextResponse } from "next/server";
import { z } from "zod";
import { adminNotificationRepository } from "@/src/infrastructure/container";
import { getCurrentUser } from "@/src/presentation/auth/dal";

const bodySchema = z.object({ notificationId: z.string().uuid() });

/** The app reports a tap on an admin notification (see ListNotificationOpener), for the admin's notification log. */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.message }, { status: 400 });

  await adminNotificationRepository.markOpened(parsed.data.notificationId, user.id);
  return NextResponse.json({ ok: true });
}
