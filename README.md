# 학생 상담 예약 시스템

학생이 학번과 직접 정한 비밀번호로 가입한 뒤 상담 시간을 신청하는 사이트입니다. 관리자(상담 선생님)가 신청을 승인하면 예약이 확정됩니다.

- **기술 스택**: Next.js 16 (App Router), TypeScript, Tailwind CSS, Supabase (PostgreSQL + 인증)
- **배포**: Vercel (무료), Supabase (무료)

---

## 기능

| 학생 | 관리자 |
|---|---|
| 학번·비밀번호로 회원가입과 로그인 | 대시보드: 승인 대기 건수, 오늘 일정 |
| 달력에서 날짜를 고르고 열린 교시 확인 (마감된 교시는 선택 불가) | 시간대 관리: 기간·요일·교시를 토글로 골라 한 번에 생성, 정원 변경, 마감·재개, 삭제 |
| 상담 유형·방식·목적을 작성해 신청 (상태: **승인 대기**) | 예약 관리: 승인·완료·불참 처리, 다른 날짜·교시로 옮기기, 삭제, 메모, 필터, CSV |
| 내 예약 확인, 취소, 정보·비밀번호 변경 | 방문 학생 등록: 예약 없이 찾아온 학생을 날짜·교시로 기록 (미가입 학생도 가능) |
| | 교시 관리: 1~8교시, 점심시간, 야자 1·2차시 등 이름·순서 수정, 추가, 숨김, 삭제 |
| | 상담 유형 추가, 수정, 숨김, 순서 변경 / 학생 관리: 검색, 비밀번호 초기화, 계정 삭제 |
| | 설정: 자동 마감 기준(상담일 N일 전), 안내 문구 |

학생이 취소하거나 관리자가 거절·삭제한 신청은 기록을 남기지 않고 지웁니다.

**마감 규칙** (DB 함수 `book_slot` 안에서 한 번에 검사하므로, 여러 명이 동시에 신청해도 정원을 넘지 않습니다)
1. 관리자가 수동으로 마감한 시간대
2. 정원이 찬 시간대 (승인 대기와 확정이 자리를 차지함, 거절·취소·옮기기로 빠지면 자리가 다시 열림)
3. 상담일 N일 전이 지난 시간대 (설정에서 변경)

---

## 폴더 구조

```
supabase/schema.sql        DB 테이블, 함수, 보안 정책 (Supabase SQL Editor 에서 실행)
supabase/test-schema.mjs   DB 로직 자동 테스트 (npm run test:db)
scripts/create-admin.mjs   관리자 계정 생성 스크립트
src/proxy.ts               로그인 세션 갱신, 비로그인 사용자 차단
src/lib/                   Supabase 연결, 인증, 날짜(서울 시간) 도우미
src/app/                   페이지 (reserve, my, admin/...)
.github/workflows/keep-alive.yml   Supabase 무료 플랜 일시정지 방지
```

### DB 구조 (관계형)

```
auth.users ─1:1─ profiles (학번, 이름, role)
                    │ 1:N
periods (교시) ─1:N─ slots (날짜 + 교시) ─1:N─ reservations (예약·방문) ─N:1─ counseling_types (상담 유형)
settings (단일 행: 자동 마감 일수, 안내 문구)
```

보안은 **RLS(행 단위 보안)** 로 적용했습니다. 학생은 자기 예약과 프로필만 볼 수 있고, 예약 신청과 취소는 검증 함수로만 할 수 있습니다. 관리자는 전체를 관리합니다.

---

## 배포 가이드 (처음 한 번)

### 1단계: Supabase 프로젝트 만들기
1. https://supabase.com 에 가입하고 **New project** 를 누릅니다.
   - Region: **Northeast Asia (Seoul)**
   - Database password: 안전한 곳에 보관하세요.
2. 왼쪽 메뉴 **SQL Editor** 에서 `supabase/schema.sql` 전체를 붙여넣고 **Run** 을 누릅니다.
3. **Authentication → Sign In / Providers** 에서 다음을 설정합니다.
   - **Allow new users to sign up** 를 **끄기**. 가입은 사이트의 서버가 검증한 뒤 대신 처리하므로, 외부에서 직접 가입하는 길을 막는 설정입니다.
   - Email provider 의 **Confirm email** 끄기. 실제 메일을 보내지 않기 때문입니다.
4. **Project Settings → API Keys** 에서 다음 값을 복사합니다.
   - Project URL
   - **Publishable key** (`sb_publishable_...`, 예전 이름은 anon key)
   - **Secret key** (`sb_secret_...`, 예전 이름은 service_role key). ⚠️ 절대 공개하면 안 됩니다.

### 2단계: 내 컴퓨터에서 실행해 보기
```powershell
Copy-Item .env.example .env.local
```
`.env.local` 을 열어 1단계에서 복사한 값을 넣습니다.

```powershell
npm install
```
```powershell
npm run create-admin -- 관리자비밀번호8자이상
```
```powershell
npm run dev
```
http://localhost:3000 에 접속해 학번 `admin` 으로 로그인합니다. **시간대 관리**에서 시간을 만든 뒤, 다른 브라우저(시크릿 창)에서 학생으로 가입해 신청해 보세요.

### 3단계: GitHub 에 올리기
1. GitHub 에서 새 저장소를 만듭니다. **Private** 를 추천합니다.
2. 이 폴더에서 다음을 실행합니다.
```powershell
git init -b main
```
```powershell
git add -A; git commit -m "상담 예약 시스템"
```
```powershell
git remote add origin https://github.com/<아이디>/<저장소>.git; git push -u origin main
```
`.env.local` 은 `.gitignore` 에 있어서 올라가지 않습니다.

### 4단계: Vercel 로 배포
1. https://vercel.com 에 GitHub 계정으로 가입한 뒤 **Add New → Project** 에서 저장소를 선택합니다.
2. **Environment Variables** 에 `.env.local` 의 네 값을 똑같이 넣습니다.
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `AUTH_EMAIL_DOMAIN`
3. **Deploy** 를 누르면 `https://<프로젝트>.vercel.app` 주소가 생깁니다.
4. (권장) **Settings → Functions → Function Region** 을 **Seoul (icn1)** 로 바꾸세요. DB와 가까워져 응답이 빨라집니다.
5. 이후에는 `git push` 할 때마다 자동으로 다시 배포됩니다.

### 5단계: 일시정지 방지 (Supabase 무료 플랜)
무료 플랜은 **7일간 요청이 없으면 일시정지**됩니다. 방학 동안을 대비해 다음을 설정하세요.
- GitHub 저장소 → **Settings → Secrets and variables → Actions → New repository secret**
  - `SUPABASE_URL` = Project URL
  - `SUPABASE_PUBLISHABLE_KEY` = Publishable key
- **Actions** 탭에서 *Supabase keep-alive* 를 **Run workflow** 로 한 번 실행해 성공하는지 확인합니다. 이후에는 3일마다 자동으로 실행됩니다.

---

## 운영 팁
- **백업**: 무료 플랜에는 자동 백업이 없습니다. 학기마다 **예약 관리 → 전체 기간 → CSV 내려받기** 로 기록을 보관하세요. Supabase **Database → Backups** 메뉴도 확인하세요.
- **비밀번호 분실**: 관리자 페이지 **학생 관리**에서 새 비밀번호로 초기화한 뒤 학생에게 알려 줍니다.
- **졸업생 정리**: 학생 관리에서 계정을 삭제하면 그 학생의 상담 기록도 함께 삭제됩니다.
- **DB 로직 테스트**: `npm run test:db` 를 실행하면 정원, 마감, 권한 규칙 34가지를 자동으로 검사합니다. 인터넷 연결 없이 메모리 DB에서 실행됩니다.
- **관리자 비밀번호 변경**: `npm run create-admin -- 새비밀번호`

## 다음에 추가할 기능 (예정)
- 예약 승인·거절 이메일 알림
