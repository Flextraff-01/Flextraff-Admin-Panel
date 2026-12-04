// Toasts and confirmation dialogs instead of alert()/confirm() (F22).
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { useTheme } from "../../context/ThemeContext";
import { Button } from "./index";

const FeedbackContext = createContext(null);
let nextId = 1;

export function FeedbackProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [dialog, setDialog] = useState(null);

  const toast = useCallback((message, kind = "success") => {
    const id = nextId++;
    setToasts((list) => [...list, { id, message, kind }]);
    setTimeout(() => setToasts((list) => list.filter((x) => x.id !== id)), kind === "error" ? 8000 : 4000);
  }, []);

  /** await confirm({title, message, confirmLabel, danger, input}) -> false | true | string */
  const confirm = useCallback(
    (options) => new Promise((resolve) => setDialog({ ...options, resolve })),
    [],
  );

  return (
    <FeedbackContext.Provider value={{ toast, confirm }}>
      {children}
      <div aria-live="polite" className="fixed bottom-4 right-4 z-50 space-y-2 w-80">
        {toasts.map((x) => (
          <div
            key={x.id}
            role={x.kind === "error" ? "alert" : "status"}
            className={`px-4 py-3 rounded-lg shadow-lg text-sm border ${
              x.kind === "error" ? "bg-red-900 border-red-600 text-red-100" : "bg-green-900 border-green-600 text-green-100"
            }`}
          >
            {x.message}
          </div>
        ))}
      </div>
      {dialog && (
        <ConfirmDialog
          {...dialog}
          onClose={(result) => {
            dialog.resolve(result);
            setDialog(null);
          }}
        />
      )}
    </FeedbackContext.Provider>
  );
}

function ConfirmDialog({ title, message, confirmLabel = "Confirm", danger, input, onClose }) {
  const { t } = useTheme();
  const [value, setValue] = useState("");
  const cancelRef = useRef(null);
  const previousFocus = useRef(document.activeElement);

  useEffect(() => {
    cancelRef.current?.focus();
    const onKey = (e) => e.key === "Escape" && onClose(false);
    window.addEventListener("keydown", onKey);
    const restore = previousFocus.current;
    return () => {
      window.removeEventListener("keydown", onKey);
      restore?.focus?.();
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        className={`w-full max-w-md p-6 rounded-2xl border shadow-xl ${t.card}`}
      >
        <h2 id="confirm-title" className="text-lg font-semibold mb-2">{title}</h2>
        <div className={`text-sm mb-4 ${t.muted}`}>{message}</div>
        {input && (
          <div className="mb-4">
            <label htmlFor="confirm-input" className={`block text-xs mb-1 ${t.muted}`}>{input.label}</label>
            <input
              id="confirm-input"
              type={input.type || "text"}
              className={t.input}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              autoComplete={input.autoComplete || "off"}
            />
          </div>
        )}
        <div className="flex justify-end gap-2">
          <Button ref={cancelRef} variant="ghost" onClick={() => onClose(false)}>Cancel</Button>
          <Button
            variant={danger ? "danger" : "blue"}
            disabled={Boolean(input?.required) && !value}
            onClick={() => onClose(input ? value : true)}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useFeedback() {
  return useContext(FeedbackContext);
}
