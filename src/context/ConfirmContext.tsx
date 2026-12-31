import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AlertTriangle, HelpCircle } from 'lucide-react';

export interface Question {
  title: string;
  message?: string;
  label?: string;
  danger?: boolean;
}
type Ask = (question: Question) => Promise<boolean>;

const ConfirmContext = createContext<Ask>(() => Promise.resolve(false));
export const useConfirm = () => useContext(ConfirmContext);

function Popup({ question, answer }: { question: Question; answer: (yes: boolean) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const focus = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    // Opened after any form dialog, so it sits on top of it.
    dialog.showModal();
    focus.current?.focus();
    return () => dialog.close();
  }, []);
  const Icon = question.danger ? AlertTriangle : HelpCircle;
  const button = 'min-h-12 rounded-full px-4 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500';
  return (
    <dialog ref={ref} role="alertdialog" aria-label={question.title}
      onCancel={(e) => { e.preventDefault(); answer(false); }}
      className="sheet p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] text-center">
      <Icon className={`mx-auto size-10 ${question.danger ? 'text-rose-500' : 'text-indigo-500'}`} />
      <h2 className="mt-3 text-lg font-semibold wrap-break-word">{question.title}</h2>
      {question.message && <p className="mt-1 text-sm wrap-break-word text-slate-500 dark:text-slate-400">{question.message}</p>}
      <div className="mt-5 grid grid-cols-2 gap-3">
        <button type="button" ref={question.danger ? focus : undefined} onClick={() => answer(false)}
          className={`${button} border border-slate-300 dark:border-slate-700`}>Cancel</button>
        <button type="button" data-confirm ref={question.danger ? undefined : focus} onClick={() => answer(true)}
          className={`${button} text-white ${question.danger ? 'bg-rose-600 hover:bg-rose-700' : 'bg-indigo-600 hover:bg-indigo-700'}`}>
          {question.label ?? 'Yes, continue'}
        </button>
      </div>
    </dialog>
  );
}

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [question, setQuestion] = useState<Question>();
  const resolver = useRef<(yes: boolean) => void>(undefined);
  const ask = useCallback<Ask>((q) => {
    // One question at a time; a second request is treated as cancelled.
    if (resolver.current) return Promise.resolve(false);
    setQuestion(q);
    return new Promise((resolve) => { resolver.current = resolve; });
  }, []);
  const answer = (yes: boolean) => {
    const resolve = resolver.current;
    resolver.current = undefined;
    setQuestion(undefined);
    resolve?.(yes);
  };
  return (
    <ConfirmContext.Provider value={ask}>
      {children}
      {question && <Popup question={question} answer={answer} />}
    </ConfirmContext.Provider>
  );
}
