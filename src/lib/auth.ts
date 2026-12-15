import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "./supabase/server";
import type { Profile } from "./types";

/** 현재 로그인한 사용자의 프로필 (없으면 null). 한 요청 안에서는 한 번만 조회. */
export const getProfile = cache(async (): Promise<Profile | null> => {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const uid = claims?.claims?.sub;
  if (!uid) return null;
  const { data } = await supabase.from("profiles").select("*").eq("id", uid).single();
  return (data as Profile) ?? null;
});

export async function requireUser(): Promise<Profile> {
  const p = await getProfile();
  if (!p) redirect("/login");
  return p;
}

export async function requireAdmin(): Promise<Profile> {
  const p = await requireUser();
  if (p.role !== "admin") redirect("/");
  return p;
}

/** 학번 → 내부 로그인용 이메일 */
export function loginEmail(studentNo: string): string {
  const domain = process.env.AUTH_EMAIL_DOMAIN || "students.example.com";
  return `${studentNo.trim().toLowerCase()}@${domain}`;
}
