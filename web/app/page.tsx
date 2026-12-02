import Link from "next/link";
import { LandingVisual } from "@/components/landing-visual";
import { RealityMap } from "@/components/reality-map";

export default function Landing() {
  return (
    <main className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-20 border-b border-[var(--line)] bg-bg/90 backdrop-blur">
        <div className="mx-auto flex h-14 w-full max-w-[1200px] items-center justify-between px-6">
          <span className="text-[18px] font-semibold tracking-tight">refero</span>
          <div className="flex items-center gap-6">
            <span className="label hidden sm:inline">Cited research</span>
            <Link href="/app" className="pill inline-flex h-9 items-center px-5 text-[13.5px]">Try now</Link>
          </div>
        </div>
      </header>

      <section className="grid-bg relative overflow-hidden border-b border-[var(--line)]">
        <RealityMap />
        <div className="relative mx-auto flex min-h-[620px] w-full max-w-[1200px] flex-col justify-center px-6 py-24">
          <p className="label rise">Report map // every claim traced</p>
          <p className="label rise mt-1" style={{ animationDelay: "60ms" }}>Sources: Semantic Scholar + OpenAlex</p>
          <h1 className="rise mt-6 max-w-[760px] text-[44px] leading-[1.04] text-ink md:text-[64px]" style={{ animationDelay: "120ms" }}>
            Ask a research question. Check every claim.
          </h1>
          <p className="rise mt-6 max-w-[560px] text-[19px] leading-[30px] text-ink2" style={{ animationDelay: "200ms" }}>
            Refero reads paper abstracts, writes the review from saved quotes, and checks each sentence against the quote it cites. Claims it can&apos;t support are removed.
          </p>
          <div className="rise mt-8 flex items-center gap-6" style={{ animationDelay: "280ms" }}>
            <Link href="/app" className="pill inline-flex h-12 items-center px-7 text-[16px] transition-transform hover:scale-[0.98]">Try now</Link>
            <a href="#how" className="text-[15px] font-medium text-ink2 hover:text-ink">See how it works</a>
          </div>
        </div>
      </section>

      <section id="how" className="mx-auto w-full max-w-[1200px] px-6 py-24">
        <p className="label">One run, start to finish</p>
        <h2 className="mt-3 max-w-[640px] text-[36px] leading-[1.1] md:text-[44px]">From question to claims you can check</h2>
        <p className="mt-4 max-w-[560px] text-[18px] leading-[28px] text-ink2">You approve the plan first. Then Refero searches, saves exact quotes, writes, and verifies.</p>
        <div className="mt-12"><LandingVisual /></div>
      </section>

      <footer className="mx-auto mt-auto w-full max-w-[1200px] border-t border-[var(--line)] px-6 py-6">
        <p className="label">Built for roadtoycmu</p>
      </footer>
    </main>
  );
}
