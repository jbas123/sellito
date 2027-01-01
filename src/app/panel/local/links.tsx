"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { heading, Icon, type IconName } from "@/components/brand";
import { small } from "../ui";

// A row that opens something. On a computer it turns dark while open.
export function RowLink({ href, icon, title, off = false, children }: {
  href: string; icon?: IconName; title: string; off?: boolean; children: ReactNode;
}) {
  const path = usePathname();
  const open = path === href || path.startsWith(`${href}/`);
  return (
    <Link href={href} aria-current={open ? "page" : undefined}
      className={`flex min-h-19 items-center gap-3.5 rounded-3xl py-3 pr-3.5 pl-4.5 ${off ? "border-2 border-[#D3C5B6]" : "bg-white"} ${open ? "lg:border-tinta lg:bg-tinta lg:text-crema" : ""}`}>
      {icon && <Icon name={icon} size={28} />}
      <span className="min-w-0 flex-1">
        <strong className={`block leading-tight break-words ${icon ? `${heading} text-xl` : "text-lg"}`}>{title}</strong>
        <span className={`mt-0.5 block ${small} ${open ? "text-gris-tinta lg:text-[#EBD9C8]" : "text-gris-tinta"}`}>{children}</span>
      </span>
      <Icon name="next" size={22} />
    </Link>
  );
}
