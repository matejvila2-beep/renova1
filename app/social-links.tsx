"use client";

import {usePathname} from "next/navigation";
import {marketingPages} from "@/lib/public-navigation";
import styles from "./social-links.module.css";

const socials = [
  {label: "Instagram", href: "https://www.instagram.com/renova.hr/"},
  {label: "Facebook", href: "https://www.facebook.com/1478390255366347"},
] as const;

export function SocialLinks({ arrow = "↗" }: { arrow?: React.ReactNode } = {}) {
  return (
    <nav aria-label="RENOVA na društvenim mrežama" className={styles.links}>
      {socials.map(({label, href}) => (
        <a key={label} href={href} target="_blank" rel="noopener noreferrer"
          aria-label={`RENOVA na mreži ${label} (otvara se u novoj kartici)`}>
          {label} <span aria-hidden="true">{arrow}</span>
        </a>
      ))}
    </nav>
  );
}

export function PublicSocialFooter() {
  const pathname = usePathname();
  if (!pathname || pathname === "/" || pathname === "/o-nama") return null;
  if (!Object.hasOwn(marketingPages, pathname) &&
      pathname !== "/ai" &&
      !(pathname === "/pilot/osijek-kupaonica" || pathname.startsWith("/pilot/osijek-kupaonica/")) &&
      !/^\/izvodac\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(pathname)) return null;

  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <strong>Prati RENOVU</strong>
        <SocialLinks />
      </div>
    </footer>
  );
}
