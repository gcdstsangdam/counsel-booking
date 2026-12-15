/** 페이지 데이터를 불러오는 동안 바로 보여주는 뼈대 화면 */
export function PageSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="animate-pulse space-y-6" aria-busy="true" aria-label="불러오는 중">
      <div className="h-8 w-48 rounded-lg bg-slate-200" />
      <div className="card space-y-3">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="h-10 rounded-lg bg-slate-100" />
        ))}
      </div>
    </div>
  );
}
