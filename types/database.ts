import type { Membership } from "@/lib/membership";
import type { MemberItems } from "@/types/items";
import type { MemberReward } from "@/types/rewards";

export interface Member {
  id: string;
  line_user_id: string;
  display_name: string;
  avatar_url: string | null;
  phone_number: string;
  member_code: string;
  total_points: number;
  created_at: string;
  updated_at: string;
}

export type MemberWithMembership = Member & {
  membership: Membership | null;
  rewards: MemberReward[];
  items: MemberItems | null;
};

export interface PointLog {
  id: string;
  member_id: string;
  points_added: number;
  bill_amount: number | null;
  note: string | null;
  created_at: string;
}

export interface AddMemberPointsResult {
  member_id: string;
  display_name: string;
  new_total_points: number;
  log_id: string;
}

export type RecentMemberRow = Pick<
  Member,
  | "id"
  | "display_name"
  | "avatar_url"
  | "phone_number"
  | "member_code"
  | "total_points"
  | "created_at"
> & { tier?: number };

export interface OwnerOverviewData {
  totalMembers: number;
  pointsIssuedToday: number;
  scanTransactionsToday: number;
  recentMembers: RecentMemberRow[];
  /** null = ยังไม่ได้รัน migration ระดับสมาชิก */
  membershipStats: { tierCounts: number[]; activePasses: number } | null;
}

export interface LiffProfile {
  lineUserId: string;
  displayName: string;
  avatarUrl: string | null;
}

export interface ActionResponse<T = undefined> {
  success: boolean;
  data?: T;
  error?: string;
}
