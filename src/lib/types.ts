export type Role = "student" | "admin";

export type Profile = {
  id: string;
  student_no: string;
  name: string;
  role: Role;
  created_at: string;
};

export type CounselingType = {
  id: number;
  name: string;
  sort_order: number;
  is_active: boolean;
};

/** 교시 (1교시, 점심시간, 야자 1차시 …) */
export type Period = {
  id: number;
  name: string;
  sort_order: number;
  is_active: boolean;
};

export type SlotAvailability = {
  id: number;
  slot_date: string;
  period_id: number | null;
  period_name: string;
  sort_order: number;
  capacity: number;
  booked: number;
  is_closed: boolean;
  is_bookable: boolean;
  note: string;
  my_reserved: boolean;
};

export type ReservationStatus = "pending" | "approved" | "completed" | "no_show";

/** 예약에 붙어 오는 시간대 정보 (날짜 + 교시) */
export type SlotRef = {
  slot_date: string;
  note: string;
  periods: { name: string; sort_order: number } | null;
};

export type ReservationRow = {
  id: number;
  status: ReservationStatus;
  method: string;
  purpose: string;
  admin_memo: string;
  source: "online" | "walkin";
  created_at: string;
  slots: SlotRef | null;
  counseling_types: { name: string } | null;
};

/** 서버 액션 결과 (useActionState 용) */
export type ActionState = { ok: boolean; message: string; at?: number } | null;
