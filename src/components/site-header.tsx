import Link from "next/link";
import { BrandMark } from "@/components/brand-mark";
import { Button } from "@/components/ui/button";

/** Header halaman publik (landing dan Tentang). */
export function SiteHeader() {
  return (
    <header className="border-b bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-6">
        <Link href="/" className="rounded-lg focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
          <BrandMark />
        </Link>
        <nav className="ml-auto flex items-center gap-1 text-sm">
          <Button asChild variant="ghost" size="sm">
            <Link href="/about">Tentang</Link>
          </Button>
          <Button asChild size="sm">
            <Link href="/login">Masuk</Link>
          </Button>
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter({ children }: { children?: React.ReactNode }) {
  return (
    <footer className="border-t">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-6 py-8 text-sm text-muted-foreground">
        {children}
        <span className="sm:ml-auto">Perusahaan dan data di aplikasi ini fiktif, dibuat untuk portofolio.</span>
      </div>
    </footer>
  );
}
