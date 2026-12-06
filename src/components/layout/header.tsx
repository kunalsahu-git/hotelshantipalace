"use client";

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { Menu, ChevronDown, Sparkles } from 'lucide-react';
import { Button } from '../ui/button';
import { Sheet, SheetContent, SheetTrigger, SheetClose, SheetTitle, SheetDescription } from '../ui/sheet';
import { cn } from '@/lib/utils';
import { Brand } from '@/components/logo';
import { formatINR } from '@/lib/format';
import type { RoomCategory } from '@/lib/types';

const navLinks = [
  { href: '/', label: 'Home' },
  { href: '/events', label: 'Events' },
  { href: '/about', label: 'About' },
  { href: '/contact', label: 'Contact' },
];

function NavLink({ href, label, active }: { href: string; label: string; active: boolean }) {
  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'font-medium text-base transition-colors hover:text-primary',
        active ? 'text-primary' : 'text-foreground'
      )}
    >
      {label}
    </Link>
  );
}

export function Header({ categories }: { categories: RoomCategory[] }) {
  const pathname = usePathname();
  const [mobileRoomsOpen, setMobileRoomsOpen] = useState(false);

  const headerClasses =
    "sticky top-0 z-50 w-full border-b border-border/60 bg-background/90 backdrop-blur-md supports-[backdrop-filter]:bg-background/75";

  return (
    <header className={headerClasses}>
      <div className="container mx-auto px-4">
        <div className="flex h-20 items-center justify-between">
          <Link href="/">
            <Brand />
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-5 lg:gap-8">
            <NavLink href="/" label="Home" active={pathname === '/'} />

            {/* Rooms dropdown — pure CSS (hover + keyboard focus), no JS state */}
            <div className="group relative">
              <Link
                href="/rooms"
                aria-haspopup="menu"
                className={cn(
                  "flex items-center gap-1 transition-colors hover:text-primary font-medium text-base",
                  pathname.startsWith('/rooms') ? "text-primary" : "text-foreground"
                )}
              >
                Rooms
                <ChevronDown className="h-4 w-4 transition-transform duration-200 group-hover:rotate-180 group-focus-within:rotate-180" />
              </Link>

              <div className="invisible absolute top-full left-1/2 z-50 -translate-x-1/2 pt-2 opacity-0 transition-[opacity,visibility] duration-150 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100">
                <div className="bg-background border rounded-xl shadow-lg py-1 min-w-64">
                  <Link
                    href="/rooms"
                    className="block px-4 py-2 text-sm hover:bg-muted transition-colors font-medium"
                  >
                    All Rooms
                  </Link>
                  <div className="border-t my-1" />
                  {categories.map(cat => (
                    <Link
                      key={cat.id}
                      href={`/rooms?roomType=${encodeURIComponent(cat.id)}`}
                      className="block px-4 py-2 text-sm hover:bg-muted transition-colors"
                    >
                      <span>{cat.name}</span>
                      <span className="ml-2 whitespace-nowrap text-xs text-muted-foreground">{formatINR(cat.basePrice)}/night</span>
                    </Link>
                  ))}
                </div>
              </div>
            </div>

            <NavLink href="/events" label="Events" active={pathname === '/events'} />
            <NavLink href="/about" label="About" active={pathname === '/about'} />
            <NavLink href="/contact" label="Contact" active={pathname === '/contact'} />
          </nav>

          <div className="flex items-center gap-3">
            <Button asChild className="hidden md:flex bg-primary text-primary-foreground hover:bg-primary/90 rounded-full font-bold">
              <Link href="/book">Book Now</Link>
            </Button>

            {/* Fashion Partner — desktop */}
            <a
              href="https://www.instagram.com/pehnavabyneha/"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden lg:flex items-center gap-2.5 bg-gradient-to-r from-rose-50 to-pink-50 border border-rose-200 hover:border-rose-400 hover:from-rose-100 hover:to-pink-100 rounded-full pl-1.5 pr-4 py-1 transition-all duration-200 group"
            >
              <div className="bg-white rounded-full p-1 shadow-sm">
                <Image src="/pehnava-logo.svg" alt="Pehnava By Neha" width={28} height={28} className="object-contain" />
              </div>
              <div className="leading-tight">
                <p className="text-[9px] uppercase tracking-widest text-rose-400 font-semibold">Fashion Partner</p>
                <p className="text-xs font-semibold text-rose-700">Pehnava By Neha</p>
              </div>
            </a>

            {/* Mobile Navigation */}
            <div className="md:hidden">
              <Sheet>
                <SheetTrigger asChild>
                  <Button variant="ghost" size="icon" className={cn("hover:bg-accent/10 text-foreground")}>
                    <Menu className="h-6 w-6" />
                    <span className="sr-only">Open menu</span>
                  </Button>
                </SheetTrigger>
                <SheetContent side="right" className="w-full bg-background p-0">
                  <SheetTitle className="sr-only">Mobile Menu</SheetTitle>
                  <SheetDescription className="sr-only">
                    Main navigation links for the Hotel.
                  </SheetDescription>
                  <div className="flex flex-col h-full">
                    <div className="flex items-center px-6 py-4 border-b">
                      <Link href="/">
                        <Brand />
                      </Link>
                    </div>
                    <nav className="flex flex-col flex-grow px-6 py-8 gap-1">
                      {navLinks.slice(0, 1).map((link) => (
                        <SheetClose asChild key={link.href}>
                          <Link
                            href={link.href}
                            className={cn(
                              "text-lg font-medium py-3 px-2 rounded-lg transition-colors hover:text-primary hover:bg-muted",
                              pathname === link.href ? "text-primary bg-muted" : "text-foreground"
                            )}
                          >
                            {link.label}
                          </Link>
                        </SheetClose>
                      ))}

                      {/* Mobile Rooms accordion */}
                      <div className="flex flex-col">
                        <button
                          onClick={() => setMobileRoomsOpen(v => !v)}
                          aria-expanded={mobileRoomsOpen}
                          className={cn(
                            "flex items-center justify-between text-lg font-medium py-3 px-2 rounded-lg transition-colors hover:text-primary hover:bg-muted",
                            pathname.startsWith('/rooms') ? "text-primary bg-muted" : "text-foreground"
                          )}
                        >
                          Rooms
                          <ChevronDown className={cn("h-5 w-5 transition-transform", mobileRoomsOpen && "rotate-180")} />
                        </button>
                        {mobileRoomsOpen && (
                          <div className="flex flex-col ml-4 border-l pl-4 mt-1 gap-1">
                            <SheetClose asChild>
                              <Link href="/rooms" className="text-base py-2 text-muted-foreground hover:text-primary transition-colors font-medium">
                                All Rooms
                              </Link>
                            </SheetClose>
                            {categories.map(cat => (
                              <SheetClose asChild key={cat.id}>
                                <Link
                                  href={`/rooms?roomType=${encodeURIComponent(cat.id)}`}
                                  className="text-base py-2 text-muted-foreground hover:text-primary transition-colors"
                                >
                                  {cat.name}
                                </Link>
                              </SheetClose>
                            ))}
                          </div>
                        )}
                      </div>
                      {navLinks.slice(1).map((link) => (
                        <SheetClose asChild key={link.href}>
                          <Link
                            href={link.href}
                            className={cn(
                              "text-lg font-medium py-3 px-2 rounded-lg transition-colors hover:text-primary hover:bg-muted",
                              pathname === link.href ? "text-primary bg-muted" : "text-foreground"
                            )}
                          >
                            {link.label}
                          </Link>
                        </SheetClose>
                      ))}

                    </nav>
                    <div className="px-6 py-4 border-t space-y-3">
                      {/* Fashion Partner — mobile */}
                      <a
                        href="https://www.instagram.com/pehnavabyneha/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-3 w-full bg-gradient-to-r from-rose-50 to-pink-50 border border-rose-200 rounded-xl px-3 py-2.5 hover:border-rose-400 transition-all"
                      >
                        <div className="bg-white rounded-full p-1.5 shadow-sm shrink-0">
                          <Image src="/pehnava-logo.svg" alt="Pehnava By Neha" width={32} height={32} className="object-contain" />
                        </div>
                        <div className="leading-tight">
                          <p className="text-[9px] uppercase tracking-widest text-rose-400 font-semibold">Fashion Partner</p>
                          <p className="text-sm font-semibold text-rose-700">Pehnava By Neha</p>
                          <p className="text-xs text-rose-400">Women&apos;s Boutique · Tap to explore</p>
                        </div>
                        <Sparkles className="h-4 w-4 text-rose-300 ml-auto shrink-0" />
                      </a>
                      <SheetClose asChild>
                        <Button asChild size="lg" className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-bold">
                          <Link href="/book">Book Now</Link>
                        </Button>
                      </SheetClose>
                    </div>
                  </div>
                </SheetContent>
              </Sheet>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
