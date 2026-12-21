import type { AdminParticipantRow, Me, Prompts, PublicProfile } from "@side-bits/santa-shared";
import { isProfileComplete, type ParticipantFields } from "../models/participant.ts";

function prompts(p: ParticipantFields): Prompts {
  const source = (p.prompts ?? {}) as Partial<Prompts>;
  return {
    interests: source.interests ?? "",
    comfortMovie: source.comfortMovie ?? "",
    comfortSong: source.comfortSong ?? "",
    comfortFood: source.comfortFood ?? "",
    unknownFact: source.unknownFact ?? "",
  };
}

const photoIds = (p: ParticipantFields) => p.photoIds.map((id) => id.toString());

/** What other participants may see. Deliberately has no email, role or login data. */
export function toPublicProfile(p: ParticipantFields): PublicProfile {
  return {
    id: p._id.toString(),
    displayName: p.displayName,
    avatarId: p.avatarId ?? null,
    description: p.description,
    prompts: prompts(p),
    photoIds: photoIds(p),
    profileComplete: isProfileComplete(p),
  };
}

export function toMe(p: ParticipantFields): Me {
  return {
    ...toPublicProfile(p),
    email: p.email,
    role: p.role,
    participates: p.participates,
  };
}

export function toAdminRow(p: ParticipantFields & { createdAt?: Date }): AdminParticipantRow {
  return {
    id: p._id.toString(),
    email: p.email,
    displayName: p.displayName,
    role: p.role,
    participates: p.participates,
    active: p.active,
    avatarId: p.avatarId ?? null,
    photoCount: p.photoIds.length,
    profileComplete: isProfileComplete(p),
    lastLoginAt: p.lastLoginAt ? p.lastLoginAt.toISOString() : null,
    createdAt: (p.createdAt ?? new Date(0)).toISOString(),
  };
}
