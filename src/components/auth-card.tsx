import Image from "next/image";

/** 로그인·회원가입 공통 틀 */
export function AuthCard({
  title,
  desc,
  children,
  footer,
}: {
  title: string;
  desc: string;
  children: React.ReactNode;
  footer: React.ReactNode;
}) {
  return (
    <div className="mx-auto w-full max-w-md py-4">
      <div className="mb-6 text-center">
        <Image src="/logos/wee.png" alt="Wee클래스" width={980} height={354} className="mx-auto h-11 w-auto" />
        <h1 className="mt-4 text-2xl font-bold tracking-tight">{title}</h1>
        <p className="mt-1 text-sm text-slate-500">{desc}</p>
      </div>
      <div className="card p-6 sm:p-8">{children}</div>
      <div className="mt-6 text-center text-sm text-slate-500">{footer}</div>
    </div>
  );
}
