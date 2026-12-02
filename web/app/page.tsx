import Link from "next/link";
import { BlurFade } from "@/components/ui/blur-fade";
import DecryptedText from "@/components/DecryptedText";
import { LandingVisual } from "@/components/landing-visual";

export default function Landing() {
  return (
    <main className="flex min-h-screen flex-col overflow-hidden">
      <header className="mx-auto flex h-16 w-full max-w-[1200px] items-center justify-between px-6">
        <span className="font-display text-[22px] font-medium">Refero</span>
        <Link href="/app" className="rounded-lg px-3.5 py-1.5 text-[14px] font-medium text-ink2 hover:bg-raised">
          Try now
        </Link>
      </header>

      <section className="mx-auto flex w-full max-w-[1200px] flex-col items-center px-6 pt-20 text-center md:pt-24">
        <BlurFade delay={0.05}>
          <h1 className="font-display text-[44px] font-normal leading-[1.05] text-ink md:text-[68px]">
            <DecryptedText text="Research you can check" animateOn="view" speed={45} maxIterations={10} sequential />
          </h1>
        </BlurFade>
        <BlurFade delay={0.15}>
          <p className="mt-6 max-w-xl text-[18px] leading-[28px] text-ink2">
            Ask a question. Refero reads paper abstracts, writes the review, and checks every sentence against its source quote.
          </p>
        </BlurFade>
        <BlurFade delay={0.25}>
          <Link
            href="/app"
            className="mt-8 inline-flex h-12 items-center rounded-[10px] bg-mark px-6 text-[15px] font-medium text-card transition-transform hover:scale-[0.98]"
          >
            Try now
          </Link>
        </BlurFade>
      </section>

      <section className="px-6 pb-24 pt-20">
        <BlurFade delay={0.35}>
          <LandingVisual />
        </BlurFade>
      </section>

      <footer className="mx-auto mt-auto w-full max-w-[1200px] px-6 pb-8 text-[13px] text-ink3">
        Papers from Semantic Scholar and OpenAlex. Built for roadtoycmu.
      </footer>
    </main>
  );
}
