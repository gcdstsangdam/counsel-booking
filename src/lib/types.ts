export type Role = "student" | "admin";

export type Profile = {
  id: string;
  student_no: string;
  name: string;
  phone: string;
  role: Role;
  created_at: string;
};

export type CounselingType = {
  id: number;
  name: string;
  sort_order: number;
  is_active: boolean;
};

export type SlotAvailability = {
  id: number;
  starts_at: string;
  ends_at: string;
  capacity: number;
  booked: number;
  is_closed: boolean;
  is_bookable: boolean;
  note: string;
  my_reserved: boolean;
};

export type ReservationStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "cancelled"
  | "completed"
  | "no_show";

export type ReservationRow = {
  id: number;
  status: ReservationStatus;
  method: string;
  purpose: string;
  admin_memo: string;
  created_at: string;
  slots: { starts_at: string; ends_at: string } | null;
  profiles: { student_no: string; name: string; phone: string } | null;
  counseling_types: { name: string } | null;
};

/** 서버 액션 결과 (useActionState 용) */
export type ActionState = { ok: boolean; message: string; at?: number } | null;
