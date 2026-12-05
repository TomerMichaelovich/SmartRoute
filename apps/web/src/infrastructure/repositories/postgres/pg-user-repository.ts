import { and, eq, inArray } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import { forgetUserInItems } from "@smartroute/core/application/shopping-list/forget-user-in-items";
import type { AuthProvider, User } from "@smartroute/core/domain/entities/user";
import { db } from "../../db/client";
import {
  analyticsEvents,
  householdInvites,
  householdMembers,
  households,
  oauthAccounts,
  ocrRequests,
  pushTokens,
  sessions,
  shoppingLists,
  shoppingTrips,
  users,
} from "../../db/schema";
import type {
  CreateUserInput,
  IUserRepository,
} from "../interfaces/user-repository";
import { userSchema } from "../schemas";

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export class PgUserRepository implements IUserRepository {
  async findById(id: string): Promise<User | null> {
    const [row] = await db.select().from(users).where(eq(users.id, id));
    return row ? userSchema.parse(row) : null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const [row] = await db
      .select()
      .from(users)
      .where(eq(users.email, normalizeEmail(email)));
    return row ? userSchema.parse(row) : null;
  }

  async findByEmailWithSecret(
    email: string,
  ): Promise<(User & { passwordHash: string | null }) | null> {
    const [row] = await db
      .select()
      .from(users)
      .where(eq(users.email, normalizeEmail(email)));
    if (!row) return null;
    return { ...userSchema.parse(row), passwordHash: row.passwordHash };
  }

  async create(input: CreateUserInput): Promise<User> {
    const row = {
      id: input.id,
      email: normalizeEmail(input.email),
      displayName: input.displayName,
      passwordHash: input.passwordHash ?? null,
      termsAcceptedAt: input.termsAcceptedAt ?? null,
      createdAt: new Date().toISOString(),
    };
    await db.insert(users).values(row);
    return userSchema.parse(row);
  }

  async setPasswordHash(userId: string, passwordHash: string): Promise<void> {
    await db.update(users).set({ passwordHash }).where(eq(users.id, userId));
  }

  async findTermsAcceptedAt(userId: string): Promise<string | null> {
    const [row] = await db
      .select({ termsAcceptedAt: users.termsAcceptedAt })
      .from(users)
      .where(eq(users.id, userId));
    return row?.termsAcceptedAt ?? null;
  }

  async setTermsAcceptedAt(userId: string, acceptedAt: string): Promise<void> {
    await db.update(users).set({ termsAcceptedAt: acceptedAt }).where(eq(users.id, userId));
  }

  async deleteAccount(userId: string): Promise<void> {
    const now = new Date().toISOString();

    const ownedLists = await db
      .select({ householdId: shoppingLists.householdId })
      .from(shoppingLists)
      .where(eq(shoppingLists.ownerUserId, userId));
    // Each shared list has its own sharing group (see list-sharing.ts); the
    // owner's groups go with their lists.
    const ownedGroupIds = [
      ...new Set(ownedLists.map((l) => l.householdId).filter((id): id is string => id !== null)),
    ];

    const memberships = await db
      .select({ householdId: householdMembers.householdId })
      .from(householdMembers)
      .where(eq(householdMembers.userId, userId));
    const joinedGroupIds = memberships
      .map((m) => m.householdId)
      .filter((id) => !ownedGroupIds.includes(id));
    const joinedLists =
      joinedGroupIds.length > 0
        ? await db
            .select({ id: shoppingLists.id, items: shoppingLists.items })
            .from(shoppingLists)
            .where(inArray(shoppingLists.householdId, joinedGroupIds))
        : [];
    const scrubbedLists = joinedLists.flatMap((list) => {
      const items = forgetUserInItems(list.items, userId);
      return items ? [{ id: list.id, items }] : [];
    });

    const queries: BatchItem<"pg">[] = [
      // Own lists: emptied and unshared; the share code is dropped so old
      // links stop resolving. Kept as soft-deleted rows like any deleted list.
      db
        .update(shoppingLists)
        .set({ items: [], name: null, shareCode: null, householdId: null, isActive: false, isPinned: false, deletedAt: now, updatedAt: now })
        .where(eq(shoppingLists.ownerUserId, userId)),
      ...(ownedGroupIds.length > 0
        ? [
            db.delete(householdInvites).where(inArray(householdInvites.householdId, ownedGroupIds)),
            db.delete(householdMembers).where(inArray(householdMembers.householdId, ownedGroupIds)),
            db.delete(households).where(inArray(households.id, ownedGroupIds)),
          ]
        : []),
      db.delete(householdInvites).where(eq(householdInvites.createdBy, userId)),
      db.delete(householdMembers).where(eq(householdMembers.userId, userId)),
      ...scrubbedLists.map(({ id, items }) =>
        db.update(shoppingLists).set({ items, updatedAt: now }).where(eq(shoppingLists.id, id)),
      ),
      db.delete(shoppingTrips).where(eq(shoppingTrips.userId, userId)),
      db.update(analyticsEvents).set({ userId: null }).where(eq(analyticsEvents.userId, userId)),
      db.delete(pushTokens).where(eq(pushTokens.userId, userId)),
      db.delete(ocrRequests).where(eq(ocrRequests.userId, userId)),
      db.delete(sessions).where(eq(sessions.userId, userId)),
      db.delete(oauthAccounts).where(eq(oauthAccounts.userId, userId)),
      db.delete(users).where(eq(users.id, userId)),
    ];
    // neon-http has no interactive transactions; batch() runs these as one transaction.
    await db.batch(queries as [BatchItem<"pg">, ...BatchItem<"pg">[]]);
  }

  async findByOAuth(
    provider: AuthProvider,
    providerAccountId: string,
  ): Promise<User | null> {
    const [link] = await db
      .select()
      .from(oauthAccounts)
      .where(
        and(
          eq(oauthAccounts.provider, provider),
          eq(oauthAccounts.providerAccountId, providerAccountId),
        ),
      );
    if (!link) return null;
    return this.findById(link.userId);
  }

  async linkOAuth(
    userId: string,
    provider: AuthProvider,
    providerAccountId: string,
  ): Promise<void> {
    await db
      .insert(oauthAccounts)
      .values({
        id: crypto.randomUUID(),
        userId,
        provider,
        providerAccountId,
        createdAt: new Date().toISOString(),
      })
      .onConflictDoNothing({
        target: [oauthAccounts.provider, oauthAccounts.providerAccountId],
      });
  }
}
