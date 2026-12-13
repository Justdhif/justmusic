import {
  ConflictException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { getOptionalDb, type Database } from '../../database/index.js';
import { userProfiles } from '../../database/schema.js';
import type { CompleteProfileInput } from './profile.dto.js';

@Injectable()
export class ProfileService {
  private requireDb(): Database {
    const db = getOptionalDb();
    if (!db) {
      throw new ServiceUnavailableException('Database is not configured');
    }
    return db;
  }

  async getProfile(userId: string) {
    const db = this.requireDb();
    const [profile] = await db
      .select({
        username: userProfiles.username,
        displayName: userProfiles.displayName,
      })
      .from(userProfiles)
      .where(eq(userProfiles.userId, userId))
      .limit(1);

    return { profile: profile ?? null };
  }

  async completeProfile(userId: string, input: CompleteProfileInput) {
    const db = this.requireDb();
    const username = input.username.toLowerCase();
    const [created] = await db
      .insert(userProfiles)
      .values({
        userId,
        username,
        displayName: input.displayName,
      })
      .onConflictDoNothing()
      .returning({
        username: userProfiles.username,
        displayName: userProfiles.displayName,
      });

    if (created) return { profile: created };

    const [existing] = await db
      .select({
        username: userProfiles.username,
        displayName: userProfiles.displayName,
      })
      .from(userProfiles)
      .where(eq(userProfiles.userId, userId))
      .limit(1);
    if (existing) return { profile: existing };

    throw new ConflictException('That username is already taken');
  }
}
