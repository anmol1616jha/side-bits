import type { EventSettings, EventState } from "./event.ts";
import type { GiftKind } from "./gifts.ts";
import type { PromptKey, Role } from "./schemas.ts";

export type Prompts = Record<PromptKey, string>;

/** The signed-in person, as they see themselves. */
export interface Me {
  id: string;
  email: string;
  displayName: string;
  role: Role;
  participates: boolean;
  avatarId: number | null;
  description: string;
  prompts: Prompts;
  photoIds: string[];
  profileComplete: boolean;
}

/** A colleague as other participants see them. Never includes an email. */
export interface PublicProfile {
  id: string;
  displayName: string;
  avatarId: number | null;
  description: string;
  prompts: Prompts;
  photoIds: string[];
  profileComplete: boolean;
}

export interface EventInfo {
  settings: EventSettings;
  state: EventState;
  serverTime: string;
}

export interface CommunityStats {
  participants: number;
  profilesComplete: number;
}

export interface LoginResponse {
  token: string;
  expiresAt: string;
  me: Me;
}

export interface AdminParticipantRow {
  id: string;
  email: string;
  displayName: string;
  role: Role;
  participates: boolean;
  active: boolean;
  avatarId: number | null;
  photoCount: number;
  profileComplete: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface IssuedCredential {
  email: string;
  displayName: string;
  password: string;
}

export interface AddParticipantsResponse {
  created: IssuedCredential[];
  skipped: { email: string; reason: string }[];
}

export interface AdminOverview {
  participants: number;
  admins: number;
  inactive: number;
  profilesComplete: number;
  neverLoggedIn: number;
}

export interface AuditEntry {
  id: string;
  actorName: string;
  action: string;
  detail: string;
  createdAt: string;
}

export interface ApiErrorBody {
  error: string;
}

export interface AssignmentView {
  /** `pending`: HR hasn't drawn names yet. `sealed`: drawn, but the reveal time hasn't come. */
  status: "pending" | "sealed" | "ready";
  revealAt: string;
  recipient: PublicProfile | null;
  openedAt: string | null;
}

/** A gift as its own sender sees it. */
export interface SentGift {
  id: string;
  kind: GiftKind;
  recipientId: string;
  recipientName: string;
  /** Empty for a photo gift. */
  url: string;
  /** True when the gift is a photo, served at /api/gifts/:id/photo. */
  photo?: boolean;
  message: string;
  createdAt: string;
  updatedAt: string;
  /** Set when HR flagged the link as not opening. Only the sender sees it. */
  flagNote: string | null;
}

export interface GiftStudioState {
  assignment: AssignmentView;
  mainGift: SentGift | null;
  additionalGifts: SentGift[];
  canEditMain: boolean;
  canSendAdditional: boolean;
  messageLimit: number;
}

/** Participant id → wrapped boxes to draw (capped). Never says who sent them. */
export type GiftPiles = Record<string, number>;

export interface AssignmentSummary {
  generated: boolean;
  generatedAt: string | null;
  pairs: number;
  /** Active participants added after the draw, who have no Santa or match. */
  unassigned: { id: string; displayName: string; email: string }[];
}

/**
 * One row per Santa. Says whether they've acted, never who they are gifting. No timestamps:
 * matching a time here to a gift's time in the review list would reveal whose gift it is.
 */
export interface SantaStatusRow {
  santaId: string;
  displayName: string;
  email: string;
  opened: boolean;
  mainGiftWrapped: boolean;
}

/**
 * Gifts for link checking: content only, never the sender or recipient, so HR can check links
 * without learning who is gifting whom. No timestamps and no time ordering, for the same reason.
 * Flagging one tells its sender privately.
 */
export interface GiftReviewItem {
  id: string;
  kind: GiftKind;
  url: string;
  photo?: boolean;
  message: string;
  flagNote: string | null;
}

/** A sender, shown only after their reveal (or after the public reveal). */
export interface RevealedSender {
  id: string;
  displayName: string;
  avatarId: number | null;
}

export type RevealPoolStatus = "waiting" | "current" | "revealed";

export interface RevealPoolEntry {
  id: string;
  displayName: string;
  avatarId: number | null;
  status: RevealPoolStatus;
}

/**
 * One gift on the reveal stage. `group` gathers one sender's gifts into a single card, Secret
 * Santa's first. HR sees everything once the live reveal is on; `opened` and `senderRevealed` say
 * what the shared screen may show yet.
 */
export interface StageGift {
  id: string;
  kind: GiftKind;
  group: number;
  opened: boolean;
  senderRevealed: boolean;
  url: string;
  photo?: boolean;
  message: string;
  sender: RevealedSender;
}

export type RevealAction =
  | { type: "open_group"; group: number }
  | { type: "reveal_sender"; group: number }
  | { type: "finish" }
  | { type: "none" };

export interface RevealConsoleState {
  pool: RevealPoolEntry[];
  current: {
    recipient: PublicProfile;
    gifts: StageGift[];
    next: RevealAction;
  } | null;
  /** True once the live reveal has started; HR can't run it before. */
  open: boolean;
}

export interface ReceivedGiftGroup {
  sender: RevealedSender;
  /** Main gift first within the group, then by time sent. */
  gifts: { id: string; kind: GiftKind; url: string; photo?: boolean; message: string }[];
}

/** Someone's received gifts once senders may be shown: main Santa's group first. */
export interface ReceivedGifts {
  recipient: PublicProfile;
  groups: ReceivedGiftGroup[];
}

/** A gift link as the server sees it: whether it can be framed, and its preview card. */
export interface LinkPreview {
  url: string;
  /** True: show it in a frame. False: the site refuses frames. Null: couldn't tell. */
  frameable: boolean | null;
  title: string | null;
  description: string | null;
  siteName: string | null;
  /** The page's preview picture, inline as a data URL. */
  image: string | null;
  /** The site's icon, inline as a data URL. */
  icon: string | null;
}
