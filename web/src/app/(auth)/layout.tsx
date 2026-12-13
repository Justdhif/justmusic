import Image from "next/image";
import authBackground from "@/assets/elements/element-auth.webp";
import brandLogo from "@/assets/logo.webp";
import { InstallAppButton } from "@/components/install-app-button";

export default function AuthLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="relative min-h-dvh bg-background text-foreground">
      <Image
        src={authBackground}
        alt=""
        aria-hidden="true"
        fill
        priority
        sizes="100vw"
        className="pointer-events-none object-cover"
      />
      <div className="absolute right-4 top-4 z-20 sm:right-8 sm:top-6">
        <InstallAppButton />
      </div>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-background/30"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-linear-to-r from-transparent via-background/20 to-background/85"
      />
      <main className="relative z-10 mx-auto flex min-h-dvh w-full max-w-[1600px] items-center justify-center px-4 py-4 sm:px-8 sm:py-6 lg:px-12 lg:py-8">
        <div className="w-full">
          <section className="mx-auto w-full max-w-md text-center">
            <Image
              src={brandLogo}
              alt=""
              aria-hidden="true"
              width={360}
              height={360}
              priority
              className="mx-auto h-[clamp(7rem,25dvh,15rem)] w-[clamp(7rem,25dvh,15rem)] object-contain"
            />
            <h1 className="mt-1 font-display text-xl tracking-wide text-foreground sm:text-2xl">
              Just<span className="text-accent">Music</span>
            </h1>
            <p className="mt-3 text-2xl font-medium tracking-tight text-foreground sm:text-3xl xl:text-4xl">
              Your Music. Your <span className="text-accent">Vibe.</span>
            </p>
            <p className="mt-2 text-sm text-muted xl:text-base">
              Stream. Discover. Feel the Music.
            </p>
            <div className="mt-6">{children}</div>
          </section>
        </div>
      </main>
    </div>
  );
}
