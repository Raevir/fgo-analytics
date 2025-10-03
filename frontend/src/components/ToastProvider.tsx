// src/components/ToastProvider.tsx
import React from "react";
import { v4 as uuidv4 } from "uuid";

export type ToastType = "success" | "error" | "info" | "warning";

export interface ToastMessage {
  id: string;
  type: ToastType;
  message: string;
  visible?: boolean;
  exiting?: boolean;
}

interface ToastContextType {
  showToast: (message: string, type?: ToastType, durationMs?: number) => void;
}

export const ToastContext = React.createContext<ToastContextType>({
  showToast: () => {},
});

interface Props {
  children: React.ReactNode;
  defaultDuration?: number;
  animationDuration?: number;
}

interface State {
  toasts: ToastMessage[];
}

export class ToastProvider extends React.Component<Props, State> {
  static defaultProps = {
    defaultDuration: 3000,
    animationDuration: 300,
  };

  state: State = { toasts: [] };

  private timers = new Map<string, number>();

  showToast = (message: string, type: ToastType = "info", durationMs?: number) => {
    const id = uuidv4();
    const toast: ToastMessage = { id, type, message, visible: false, exiting: false };

    this.setState(
      (prev) => ({ toasts: [...prev.toasts, toast] }),
      () => {
        requestAnimationFrame(() => {
          this.setState((prev) => ({
            toasts: prev.toasts.map((t) => (t.id === id ? { ...t, visible: true } : t)),
          }));
        });

        const duration = typeof durationMs === "number" ? durationMs : this.props.defaultDuration!;
        const timer = window.setTimeout(() => this.startExit(id), duration);
        this.timers.set(id, timer);
      }
    );
  };

  startExit = (id: string) => {
    const toast = this.state.toasts.find((t) => t.id === id);
    if (!toast || toast.exiting) return;

    this.setState(
      (prev) => ({
        toasts: prev.toasts.map((t) => (t.id === id ? { ...t, exiting: true, visible: false } : t)),
      }),
      () => {
        const existing = this.timers.get(id);
        if (existing) {
          clearTimeout(existing);
          this.timers.delete(id);
        }

        const removal = window.setTimeout(() => this.removeToast(id), this.props.animationDuration);
        this.timers.set(id, removal);
      }
    );
  };

  removeToast = (id: string) => {
    const t = this.timers.get(id);
    if (t) {
      clearTimeout(t);
      this.timers.delete(id);
    }
    this.setState((prev) => ({ toasts: prev.toasts.filter((tt) => tt.id !== id) }));
  };

  onMouseEnter = (id: string) => {
    const t = this.timers.get(id);
    if (t) {
      clearTimeout(t);
      this.timers.delete(id);
    }
  };

  onMouseLeave = (id: string) => {
    const timer = window.setTimeout(() => this.startExit(id), this.props.defaultDuration);
    this.timers.set(id, timer);
  };

  componentWillUnmount() {
    this.timers.forEach((tm) => clearTimeout(tm));
    this.timers.clear();
  }

  render() {
    const animationClass = "transition-all duration-300 ease-out";

    return (
      <ToastContext.Provider value={{ showToast: this.showToast }}>
        {this.props.children}

        {/* Toast container */}
        <div className="fixed top-4 right-4 z-50 w-96 max-w-full space-y-3">
          {this.state.toasts.map((toast) => {
            const base = `transform ${animationClass}`;
            const enter = toast.visible ? "opacity-100 translate-y-0" : "opacity-0 -translate-y-2";
            const exit = toast.exiting ? "opacity-0 -translate-y-2" : "";
            const color =
              toast.type === "success"
                ? "bg-emerald-600"
                : toast.type === "error"
                ? "bg-rose-600"
                : toast.type === "warning"
                ? "bg-amber-600"

                : "bg-sky-600";

            return (
              <div
                key={toast.id}
                onMouseEnter={() => this.onMouseEnter(toast.id)}
                onMouseLeave={() => this.onMouseLeave(toast.id)}
                className={`${base} ${enter} ${exit} w-full`}
              >
                <div
                  className={`px-4 py-3 rounded-lg shadow-md flex items-start gap-3 text-white ${color}`}
                >
                  <div className="flex-1 break-words">{toast.message}</div>
                  <button
                    aria-label="Close toast"
                    onClick={() => this.startExit(toast.id)}
                    className="ml-3 text-white/90 hover:text-white/100 text-lg leading-none"
                  >
                    ×
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </ToastContext.Provider>
    );
  }
}
