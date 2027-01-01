import type { Metadata } from "next";
import CustomerLayout from "../c/layout";

// Same look as the customers' pages (/c/<shop>).
export default CustomerLayout;

export const metadata: Metadata = {
  title: "Tu tarjeta de sellos",
  robots: { index: false, follow: false },
  // The link is personal: other sites never see it.
  referrer: "no-referrer",
};
