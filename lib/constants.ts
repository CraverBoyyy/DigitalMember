import type { LiffProfile } from "@/types/database";

export const ROUTES = {
  home: "/",
  card: "/card",
  staff: "/staff",
  admin: "/admin",
} as const;

export const APP_META = {
  titleSuffix: "Digital Member Card",
  description: "บัตรสมาชิกดิจิทัลและระบบสะสมแต้มผ่าน LINE LIFF",
  locale: "th_TH",
} as const;

export const MOCK_CUSTOMERS: readonly LiffProfile[] = [
  {
    lineUserId: "U_DEMO_CUSTOMER_001",
    displayName: "คุณพิมพ์ (Demo)",
    avatarUrl:
      "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Crect width='100' height='100' rx='50' fill='%23b45309'/%3E%3Ctext x='50' y='58' font-size='40' font-family='sans-serif' font-weight='bold' text-anchor='middle' fill='%23fffbeb'%3E%E0%B8%9E%3C/text%3E%3C/svg%3E",
  },
  {
    lineUserId: "U_DEMO_CUSTOMER_002",
    displayName: "คุณต้น (Demo)",
    avatarUrl:
      "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Crect width='100' height='100' rx='50' fill='%232c1e16'/%3E%3Ctext x='50' y='58' font-size='40' font-family='sans-serif' font-weight='bold' text-anchor='middle' fill='%23fef3c7'%3E%E0%B8%95%3C/text%3E%3C/svg%3E",
  },
] as const;

export const POINT_PRESETS = [1, 2, 5, 10] as const;
export const MIN_POINTS = 1;
export const MAX_POINTS = 500;
export const BAHT_PER_POINT = 50;

export const STAFF_COOKIE_NAME = "staff_auth";
export const ADMIN_COOKIE_NAME = "admin_auth";
export const STAFF_SESSION_MAX_AGE = 60 * 60 * 8; // 8 hours in seconds

export const THAI_PHONE_REGEX = /^0[0-9]{9}$/;
export const MEMBER_CODE_REGEX = /^MEM-[A-Z0-9]{4,10}$/i;
