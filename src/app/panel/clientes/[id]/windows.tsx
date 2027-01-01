"use client";

import Link from "next/link";
import { useRouter, useSelectedLayoutSegments } from "next/navigation";
import { useActionState, useEffect, useRef, type ReactNode } from "react";
import { heading, Icon } from "@/components/brand";
import { buttonClass, type ButtonKind } from "../../ui";
import type { ActionState } from "../actions";

export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="-ml-1.5 flex min-h-11 items-center gap-1 self-start text-base font-bold lg:hidden">
      <Icon name="back" size={22} />{children}
    </Link>
  );
}

// The customer. With a window open: hidden on the phone, and behind it
// (not clickable) on a computer.
export function CustomerPane({ children }: { children: ReactNode }) {
  const open = useSelectedLayoutSegments().some((s) => !s.startsWith("__"));
  return (
    <main inert={open} className={`min-w-0 flex-col gap-4.5 px-5 pt-5 pb-7 lg:flex lg:gap-4 lg:p-0 ${open ? "hidden" : "flex"}`}>
      {children}
    </main>
  );
}

// "Reenviar tarjeta", "Editar datos"...: a full screen on the phone, a
// window over the customer on a computer.
export function Window({ title, back, name, children, buttons }: {
  title: string; back: string; name: string; children: ReactNode; buttons: ReactNode;
}) {
  const router = useRouter();
  const titleRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    titleRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") router.push(back); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router, back]);

  return (
    <div className="flex flex-1 flex-col lg:fixed lg:inset-0 lg:z-20 lg:items-center lg:justify-center lg:bg-tinta/60 lg:p-5">
      <section role="dialog" aria-modal="true" aria-label={title}
        className="flex flex-1 flex-col gap-4 bg-crema px-5 pt-5 pb-[max(24px,env(safe-area-inset-bottom))] lg:max-h-full lg:w-full lg:max-w-120 lg:flex-none lg:overflow-y-auto lg:rounded-[28px] lg:p-7">
        <BackLink href={back}>{name}</BackLink>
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
