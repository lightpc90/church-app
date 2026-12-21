"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, Menu, X, ArrowUpRight } from "lucide-react";
import NavAccount from "./NavAccount";
import Logo from "./Logo";
import SocialMedia from "../social-media/SocialMedia";
import { ButtonLink } from "../site/primitives";
import { connectNav, primaryNav } from "@/lib/site";
import { cn } from "@/lib/utils";

// Routes whose top is light (no dark photo hero), so the bar starts solid.
const LIGHT_TOP_PREFIXES = ["/account", "/workers", "/privacy", "/cookies", "/offline"];

const isActive = (pathname: string, href: string) =>
  href === "/" ? pathname === "/" : pathname.startsWith(href);

export default function Navbar() {
  const pathname = usePathname() ?? "/";
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Close the mobile menu on navigation.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset on route change
    setMenuOpen(false);
  }, [pathname]);

  // Lock scroll + Escape to close while the mobile menu is open.
  useEffect(() => {
    if (!menuOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  const lightTop = LIGHT_TOP_PREFIXES.some((p) => pathname.startsWith(p));
  const solid = (scrolled || lightTop) && !menuOpen;
  const connectActive = connectNav.some((l) => isActive(pathname, l.href));

  return (
    <>
      <header
        className={cn(
          "fixed inset-x-0 top-0 z-50 transition-all duration-300",
          solid
            ? "border-b border-line/70 bg-ivory/85 py-3 shadow-soft backdrop-blur-xl"
            : "border-b border-transparent bg-transparent py-5"
        )}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-6 px-5 sm:px-8">
          <Logo invert={!solid} />

          <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
            {primaryNav.map((link) => (
              <NavItem key={link.href} href={link.href} active={isActive(pathname, link.href)} solid={solid}>
                {link.label}
              </NavItem>
            ))}
            <ConnectMenu solid={solid} active={connectActive} pathname={pathname} />
            <NavItem href="/contact-us" active={isActive(pathname, "/contact-us")} solid={solid}>
              Contact
            </NavItem>
          </nav>

          <div className="flex items-center gap-3">
            <div className="hidden items-center sm:flex">
              <NavAccount className={solid ? "text-stone hover:text-ink" : "text-white/75 hover:text-white"} />
            </div>
            <ButtonLink href="/online-giving" variant="gold" size="sm" className="hidden sm:inline-flex">
              Give
            </ButtonLink>
            <button
              type="button"
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              aria-expanded={menuOpen}
              aria-controls="mobile-nav"
              onClick={() => setMenuOpen((o) => !o)}
              className={cn(
                "inline-flex size-11 items-center justify-center rounded-full transition-colors lg:hidden",
                solid ? "bg-ink/5 text-ink hover:bg-ink/10" : "bg-white/10 text-white backdrop-blur-md hover:bg-white/20"
              )}
            >
              {menuOpen ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
            </button>
          </div>
        </div>
      </header>

      {menuOpen && (
          <div
            id="mobile-nav"
            role="dialog"
            aria-modal="true"
            aria-label="Site menu"
            className="fixed inset-0 z-40 animate-in overflow-y-auto bg-ink text-white duration-250 fade-in lg:hidden"
          >
            <nav
              aria-label="Mobile"
              className="mx-auto flex min-h-full max-w-xl animate-in flex-col px-6 pt-28 pb-10 delay-50 duration-350 fade-in slide-in-from-bottom-4"
            >
              <ul className="space-y-1">
                {[...primaryNav, { label: "Contact", href: "/contact-us" }].map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      aria-current={isActive(pathname, link.href) ? "page" : undefined}
                      className="block py-2 font-display text-4xl text-white/90 transition-colors hover:text-gold aria-[current=page]:text-gold"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
              <p className="eyebrow mt-10 mb-3 text-gold">Get connected</p>
              <ul className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                {connectNav.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="flex items-center justify-between rounded-xl px-1 py-2.5 text-lg text-white/80 hover:text-white"
                    >
                      {link.label}
                      <ArrowUpRight className="size-4 text-white/40" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
              <div className="mt-auto pt-10">
                <div className="flex flex-wrap items-center gap-3">
                  <ButtonLink href="/online-giving" variant="gold" size="lg">
                    Give online
                  </ButtonLink>
                  <NavAccount className="text-white/75 hover:text-white" />
                </div>
                <SocialMedia className="mt-8 text-white/70" />
              </div>
            </nav>
          </div>
        )}
    </>
  );
}

const navItemClass = (solid: boolean, active: boolean) =>
  cn(
    "relative rounded-full px-4 py-2 text-sm font-medium transition-colors",
    solid
      ? active
        ? "text-ink"
        : "text-stone hover:text-ink"
      : active
        ? "text-white"
        : "text-white/75 hover:text-white",
    active &&
      "after:absolute after:inset-x-4 after:-bottom-0.5 after:h-0.5 after:rounded-full after:bg-gold"
  );

function NavItem({
  href,
  active,
  solid,
  children,
}: {
  href: string;
  active: boolean;
  solid: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link href={href} aria-current={active ? "page" : undefined} className={navItemClass(solid, active)}>
      {children}
    </Link>
  );
}

/**
 * Desktop "Get Connected" menu. A small disclosure (button + panel) instead of a menu library:
 * Tab moves through the links, Escape or a click outside closes it and returns focus to the button.
 */
function ConnectMenu({ solid, active, pathname }: { solid: boolean; active: boolean; pathname: string }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- close on route change
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    const onFocus = (e: FocusEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    document.addEventListener("focusin", onFocus);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("focusin", onFocus);
    };
  }, [open]);

  return (
    <div ref={root} className="relative">
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls="connect-menu"
        onClick={() => setOpen((o) => !o)}
        className={cn(navItemClass(solid, active), "group inline-flex items-center gap-1 outline-hidden focus-visible:ring-2 focus-visible:ring-gold")}
      >
        Get Connected
        <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      {open && (
        <div
          id="connect-menu"
          className="absolute top-full left-1/2 z-[60] mt-3.5 w-[34rem] -translate-x-1/2 animate-in rounded-3xl border border-line bg-white p-3 shadow-lift duration-200 fade-in slide-in-from-top-2"
        >
          <ul className="grid grid-cols-2 gap-1">
            {connectNav.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  onClick={() => setOpen(false)}
                  className="block rounded-2xl p-4 outline-hidden transition-colors hover:bg-sand focus-visible:bg-sand"
                >
                  <span className="block font-semibold text-ink">{link.label}</span>
                  <span className="mt-0.5 block text-sm text-stone">{link.description}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
