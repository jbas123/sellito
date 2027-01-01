"use client";

import { useState } from "react";
import { Icon } from "@/components/brand";
import { buttonClass } from "../../../ui";

export function CopyLink({ link }: { link: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button type="button" className={buttonClass("line")} onClick={async () => {
      setCopied(await copy(link));
      setTimeout(() => setCopied(false), 3000);
    }}>
      <Icon name={copied ? "check" : "link"} size={22} />
      <span aria-live="polite">{copied ? "Link copiado" : "Copiar el link"}</span>
    </button>
  );
}

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Without https (testing at home) browsers only allow the old way.
    const box = document.createElement("textarea");
    box.value = text;
    box.style.position = "fixed";
    document.body.append(box);
    box.select();
    const ok = document.execCommand("copy");
    box.remove();
    return ok;
  }
}
