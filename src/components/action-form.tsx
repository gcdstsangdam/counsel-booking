"use client";

import { createContext, startTransition, useActionState, useContext, useEffect, useRef } from "react";
import type { ActionState } from "@/lib/types";

type Action = (prev: ActionState, formData: FormData) => Promise<ActionState>;

const PendingContext = createContext(false);

/**
 * 서버 액션을 실행하는 폼. 결과 메시지를 아래에 보여주고,
 * 실패해도 입력값이 지워지지 않습니다.
 */
export function ActionForm({
  action,
  children,
  className,
  confirmMessage,
  resetOnSuccess = false,
  hideMessage = false,
}: {
  action: Action;
  children: React.ReactNode;
  className?: string;
  confirmMessage?: string;
  resetOnSuccess?: boolean;
  hideMessage?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.ok && resetOnSuccess) ref.current?.reset();
  }, [state, resetOnSuccess]);

  return (
    <PendingContext.Provider value={pending}>
      <form
        ref={ref}
        className={className}
        onSubmit={(e) => {
          e.preventDefault();
          if (confirmMessage && !window.confirm(confirmMessage)) return;
          // 누른 버튼의 name/value 도 함께 전송
          const submitter = (e.nativeEvent as SubmitEvent).submitter;
          const fd = new FormData(e.currentTarget, submitter);
          startTransition(() => formAction(fd));
        }}
      >
        {children}
        {!hideMessage && state?.message && (
          <p
            role="status"
            className={`mt-2 text-sm ${state.ok ? "text-emerald-700" : "text-rose-600"}`}
          >
            {state.message}
          </p>
        )}
        {hideMessage && state && !state.ok && (
          <span role="alert" className="text-xs text-rose-600">{state.message}</span>
        )}
      </form>
    </PendingContext.Provider>
  );
}

export function SubmitButton({
  children,
  className = "btn-primary",
  pendingText = "처리 중…",
  name,
  value,
}: {
  children: React.ReactNode;
  className?: string;
  pendingText?: string;
  name?: string;
  value?: string;
}) {
  const pending = useContext(PendingContext);
  return (
    <button type="submit" disabled={pending} className={className} name={name} value={value}>
      {pending ? pendingText : children}
    </button>
  );
}
