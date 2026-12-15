import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Secret key 를 쓰는 관리용 클라이언트. RLS 를 우회하므로
 * 반드시 requireAdmin() 등으로 권한을 확인한 뒤에만 사용하세요.
 */
export function createAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
}
