import type { AuthProvider, User } from "@smartroute/core/domain/entities/user";

export interface CreateUserInput {
  id: string;
  email: string;
  displayName: string;
  passwordHash?: string | null;
  /** Set when the sign-up screen showed the terms + privacy policy and the user agreed. */
  termsAcceptedAt?: string | null;
}

export interface IUserRepository {
  findById(id: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  /** Includes the password hash - infrastructure-only, for login verification. */
  findByEmailWithSecret(
    email: string,
  ): Promise<(User & { passwordHash: string | null }) | null>;
  create(input: CreateUserInput): Promise<User>;
  setPasswordHash(userId: string, passwordHash: string): Promise<void>;
  /** When the user last agreed to the terms + privacy policy; null if never. */
  findTermsAcceptedAt(userId: string): Promise<string | null>;
  setTermsAcceptedAt(userId: string, acceptedAt: string): Promise<void>;
  /**
   * Erases the account and the personal data tied to it, in one transaction:
   * its sessions, Google link, push tokens, OCR quota rows and shopping trips;
   * its own lists (emptied, unshared and soft-deleted, so the share links stop
   * working for everyone); its place in lists others shared with it, along with
   * its name on their items. Analytics events are kept but detached from it.
   */
  deleteAccount(userId: string): Promise<void>;

  findByOAuth(
    provider: AuthProvider,
    providerAccountId: string,
  ): Promise<User | null>;
  linkOAuth(
    userId: string,
    provider: AuthProvider,
    providerAccountId: string,
  ): Promise<void>;
}
