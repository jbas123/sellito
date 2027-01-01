"use client";

import Link from "next/link";
import { usePathname, useRouter, useSelectedLayoutSegments } from "next/navigation";
import { Fragment, useActionState, useEffect, useRef, useState, type ReactNode } from "react";
import { heading, Icon } from "@/components/brand";
import type { ActionState } from "./clientes/actions";
import { buttonClass, type ButtonKind } from "./ui";

export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="-ml-1.5 flex min-h-11 items-center gap-1 self-start text-base font-bold lg:hidden">
      <Icon name="back" size={22} />{children}
    </Link>
  );
}

// Addresses that open as a window over the rest of the panel.
const WINDOWS = /^\/panel\/(clientes\/[^/]+\/.+|local\/(codigo|celulares\/.+|empleados\/(nuevo|[^/]+\/.+)))$/;
export const useWindowOpen = () => WINDOWS.test(usePathname());

// A part of the screen. On the phone it hides when something inside it is
// open (each thing is its own screen); on a computer it stays, and it's not
// clickable behind a window.
export function Pane({ className = "", children }: { className?: string; children: ReactNode }) {
  const deeper = useSelectedLayoutSegments().some((s) => !s.startsWith("__"));
  return <div inert={useWindowOpen()} className={`min-w-0 flex-col lg:flex ${deeper ? "hidden" : "flex"} ${className}`}>{children}</div>;
}

// The customer, with the same idea.
export function CustomerPane({ children }: { children: ReactNode }) {
  const open = useSelectedLayoutSegments().some((s) => !s.startsWith("__"));
  return (
    <main inert={open} className={`min-w-0 flex-col gap-4.5 px-5 pt-5 pb-7 lg:flex lg:gap-4 lg:p-0 ${open ? "hidden" : "flex"}`}>
      {children}
    </main>
  );
}

// Next.js keeps the pages you leave, hidden, with what was typed in them.
// This makes them start again clean, so a number from before, or the
// owner's code, never waits there for the next person.
export function Fresh({ children }: { children: ReactNode }) {
  const [times, setTimes] = useState(0);
  useEffect(() => () => setTimes((n) => n + 1), []);
  return <Fragment key={times}>{children}</Fragment>;
}

// "Reenviar tarjeta", "Editar datos"...: a full screen on the phone, a
// window over the page on a computer. With "onBack", the phone's back
// button goes one step back inside the window instead of closing it.
export function Window({ title, back, name, onBack, children, buttons }: {
  title: string; back: string; name: string; onBack?: () => void; children: ReactNode; buttons: ReactNode;
}) {
  const router = useRouter();
  const titleRef = useRef<HTMLHeadingElement>(null);
  // Also when the title changes: it's a new step of the same window.
  useEffect(() => titleRef.current?.focus({ preventScroll: true }), [title]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") router.push(back); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router, back]);

  return (
    <div className="flex flex-1 flex-col lg:fixed lg:inset-0 lg:z-20 lg:items-center lg:justify-center lg:bg-tinta/60 lg:p-5">
      <section role="dialog" aria-modal="true" aria-label={title}
        className="flex flex-1 flex-col gap-4 bg-crema px-5 pt-5 pb-[max(24px,env(safe-area-inset-bottom))] lg:max-h-full lg:w-full lg:max-w-120 lg:flex-none lg:overflow-y-auto lg:rounded-[28px] lg:p-7">
        {onBack ? (
          <button type="button" onClick={onBack} className="-ml-1.5 flex min-h-11 cursor-pointer items-center gap-1 self-start text-base font-bold">
            <Icon name="back" size={22} />{name}
          </button>
        ) : <BackLink href={back}>{name}</BackLink>}
        <div className="flex items-start justify-between gap-3">
          <h1 ref={titleRef} tabIndex={-1} className={`${heading} text-[38px] leading-[1.05] font-extrabold break-words outline-none lg:text-[32px]`}>{title}</h1>
          <Link href={back} aria-label="Cerrar" className="-mt-1 -mr-2.5 hidden size-11 shrink-0 items-center justify-center lg:flex"><Icon name="close" /></Link>
        </div>
        {children}
        <div className="mt-auto flex flex-col gap-3 pt-2">{buttons}</div>
      </section>
    </div>
  );
}

// A button that does something with the customer, and says if it fails.
export function ActionButton({ action, kind, icon, children }: {
  action: () => Promise<ActionState>; kind: ButtonKind; icon?: "trash"; children: ReactNode;
}) {
  const [state, run, pending] = useActionState<ActionState>(action, {});
  return (
    <form action={run} className="flex flex-col gap-3">
      {state.error && <Problem>{state.error}</Problem>}
      <button type="submit" disabled={pending} className={buttonClass(kind)}>
        {icon && <Icon name={icon} size={22} />}{pending ? "Un momento…" : children}
      </button>
    </form>
  );
}

export function Problem({ children }: { children: ReactNode }) {
  return <p role="alert" className="rounded-2xl bg-[#FBE4E1] px-3.5 py-3 leading-snug font-medium text-[#8C1D15]">{children}</p>;
}
