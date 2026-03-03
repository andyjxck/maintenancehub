import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Shield, Zap, Lock, CheckCircle, Mail, Users } from 'lucide-react';
import maintainaLogo from '../assets/images/maintainalogo.png';

// ── Typewriter / backspace hook ──────────────────────────────────────────────
const WORDS = ['Realtime.', 'Affordable.', 'Worry Free.', 'User-Friendly.'];

function useTypewriter() {
  const [display, setDisplay] = useState('');
  const [wordIdx, setWordIdx] = useState(0);
  const [phase, setPhase] = useState<'typing' | 'pause' | 'deleting'>('typing');
  const charIdx = useRef(0);

  useEffect(() => {
    const word = WORDS[wordIdx];
    let timer: ReturnType<typeof setTimeout>;

    if (phase === 'typing') {
      if (charIdx.current < word.length) {
        timer = setTimeout(() => {
          setDisplay(word.slice(0, charIdx.current + 1));
          charIdx.current += 1;
        }, 75);
      } else {
        timer = setTimeout(() => setPhase('pause'), 1800);
      }
    } else if (phase === 'pause') {
      timer = setTimeout(() => setPhase('deleting'), 400);
    } else {
      if (charIdx.current > 0) {
        timer = setTimeout(() => {
          charIdx.current -= 1;
          setDisplay(word.slice(0, charIdx.current));
        }, 40);
      } else {
        setWordIdx(i => (i + 1) % WORDS.length);
        setPhase('typing');
      }
    }
    return () => clearTimeout(timer);
  }, [display, phase, wordIdx]);

  return display;
}

// ── Scroll-reversible visibility hook (replays when scrolled back into view) ─
function useVisible(threshold = 0.15) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => setVisible(entry.isIntersecting),
      { threshold }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [threshold]);
  return { ref, visible };
}

// ── Code window ──────────────────────────────────────────────────────────────
// The full source string — typed/untyped character-by-character based on scroll
const CODE_SRC = `// A client reports an issue
const job = await maintaina.tickets.create({
  client: "Apex Digital",
  title: "Checkout button broken on mobile",
  priority: "high",
  billable: true,
});

// Admin reviews, sends a capped quote
await maintaina.quotes.send(job.id, {
  hours: 2,
  reason: "CSS z-index conflict with cookie banner",
  // client sees: max £60 — never more
});

// Client accepts → work is authorised
await job.accept();

// Work done — invoice auto-generated
const invoice = await maintaina.invoices.generate(job.id);
// invoice.amount <= quote.maxValue  ✓`;

const TOKEN_COLORS: Record<string, string> = {
  comment:  '#546e7a',
  keyword:  '#c792ea',
  string:   '#c3e88d',
  number:   '#f78c6c',
  method:   '#82aaff',
  prop:     '#f07178',
  plain:    '#cdd3de',
  operator: '#89ddff',
  bool:     '#ff9cac',
};

function tokeniseLine(line: string): Array<{ color: string; text: string }> {
  if (line.trim().startsWith('//')) return [{ color: TOKEN_COLORS.comment, text: line }];
  const out: Array<{ color: string; text: string }> = [];
  let rest = line;
  while (rest.length) {
    const strM = rest.match(/^("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`)/);
    if (strM) { out.push({ color: TOKEN_COLORS.string, text: strM[0] }); rest = rest.slice(strM[0].length); continue; }
    const kwM = rest.match(/^(const|await|true|false|let|var|async|return)\b/);
    if (kwM) { out.push({ color: TOKEN_COLORS.keyword, text: kwM[0] }); rest = rest.slice(kwM[0].length); continue; }
    const numM = rest.match(/^[0-9]+/);
    if (numM) { out.push({ color: TOKEN_COLORS.number, text: numM[0] }); rest = rest.slice(numM[0].length); continue; }
    const methM = rest.match(/^([a-zA-Z_$][a-zA-Z0-9_$]*)(?=\s*\()/);
    if (methM) { out.push({ color: TOKEN_COLORS.method, text: methM[0] }); rest = rest.slice(methM[0].length); continue; }
    const propM = rest.match(/^([a-zA-Z_$][a-zA-Z0-9_$]*)(?=\s*:)/);
    if (propM) { out.push({ color: TOKEN_COLORS.prop, text: propM[0] }); rest = rest.slice(propM[0].length); continue; }
    out.push({ color: TOKEN_COLORS.plain, text: rest[0] });
    rest = rest.slice(1);
  }
  return out;
}

function CodeWindow({ scrollFraction }: { scrollFraction: number }) {
  const totalChars = CODE_SRC.length;
  const charsToShow = Math.round(scrollFraction * totalChars);
  const visibleText = CODE_SRC.slice(0, charsToShow);
  const lines = visibleText.split('\n');
  const allLines = CODE_SRC.split('\n');

  return (
    <div className="rounded-2xl overflow-hidden border border-surface-700/50 shadow-2xl shadow-black/60 bg-[#0d1117]">
      <div className="flex items-center gap-2 px-4 py-3 bg-[#161b22] border-b border-surface-800/60">
        <span className="w-3 h-3 rounded-full bg-red-500/70" />
        <span className="w-3 h-3 rounded-full bg-amber-500/70" />
        <span className="w-3 h-3 rounded-full bg-green-500/70" />
        <span className="ml-3 text-xs text-surface-600 font-mono">workflow.ts</span>
        <span className="ml-auto w-2 h-2 rounded-full bg-green-400 animate-pulse" title="live" />
      </div>
      <div className="p-5 font-mono text-[12.5px] leading-[1.75] min-h-[320px] overflow-hidden">
        {lines.map((line, i) => {
          const isLast = i === lines.length - 1;
          const tokens = tokeniseLine(line);
          return (
            <div key={i} className="flex min-h-[1.75em]">
              <span className="select-none w-7 text-right text-[#30363d] mr-4 shrink-0 text-xs leading-[1.75]">{i + 1}</span>
              <span>
                {tokens.map((tok, j) => (
                  <span key={j} style={{ color: tok.color }}>{tok.text}</span>
                ))}
                {isLast && charsToShow < totalChars && (
                  <span className="inline-block w-[2px] h-[1em] bg-brand-400 align-middle ml-px" style={{ animation: 'cursorBlink 0.9s step-end infinite' }} />
                )}
              </span>
            </div>
          );
        })}
        {charsToShow >= totalChars && (
          <div className="flex mt-1">
            <span className="select-none w-7 text-right text-[#30363d] mr-4 shrink-0 text-xs leading-[1.75]">{allLines.length + 1}</span>
            <span className="inline-block w-[2px] h-[1em] bg-brand-400 align-middle" style={{ animation: 'cursorBlink 0.9s step-end infinite' }} />
          </div>
        )}
      </div>
    </div>
  );
}

// ── Pill card ────────────────────────────────────────────────────────────────
function PillCard({ icon, title, desc, delay = 0, visible }: {
  icon: React.ReactNode; title: string; desc: string; delay?: number; visible: boolean;
}) {
  return (
    <div
      style={{
        opacity: visible ? 1 : 0,
        transform: visible ? 'translateY(0) scale(1)' : 'translateY(40px) scale(0.95)',
        transition: `opacity 0.6s ease ${delay}ms, transform 0.6s ease ${delay}ms`,
      }}
      className="flex flex-col gap-3 p-6 rounded-2xl bg-surface-900/50 border border-surface-800/50 hover:border-brand-600/30 hover:bg-surface-900/80 transition-colors group"
    >
      <div className="w-10 h-10 rounded-xl bg-brand-600/10 flex items-center justify-center text-brand-400 group-hover:bg-brand-600/20 transition-colors">
        {icon}
      </div>
      <p className="text-sm font-semibold text-surface-100">{title}</p>
      <p className="text-xs text-surface-500 leading-relaxed">{desc}</p>
    </div>
  );
}

// ── Step row ─────────────────────────────────────────────────────────────────
function StepRow({ num, title, desc, delay = 0, visible, last }: {
  num: string; title: string; desc: string; delay?: number; visible: boolean; last?: boolean;
}) {
  return (
    <div
      className="flex gap-6"
      style={{
        opacity: visible ? 1 : 0,
        transform: visible ? 'translateX(0)' : 'translateX(-40px)',
        transition: `opacity 0.6s ease ${delay}ms, transform 0.6s ease ${delay}ms`,
      }}
    >
      <div className="flex flex-col items-center flex-shrink-0">
        <div className="w-10 h-10 rounded-full bg-brand-600/15 border border-brand-600/20 flex items-center justify-center text-brand-400 text-sm font-bold">
          {num}
        </div>
        {!last && <div className="w-px flex-1 bg-surface-800/60 my-2 min-h-[32px]" />}
      </div>
      <div className="pb-8 pt-1.5">
        <p className="text-sm font-semibold text-surface-100 mb-1">{title}</p>
        <p className="text-xs text-surface-500 leading-relaxed max-w-md">{desc}</p>
      </div>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
export default function Marketing() {
  const typed = useTypewriter();

  // Parallax scroll
  const [scrollY, setScrollY] = useState(0);
  const onScroll = useCallback(() => setScrollY(window.scrollY), []);
  useEffect(() => {
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [onScroll]);

  const pillsVis = useVisible();
  const featVis = useVisible();
  const stepsVis = useVisible();
  const codeSecRef = useRef<HTMLDivElement>(null);
  const quoteVis = useVisible();
  const ctaVis = useVisible();
  const enquiryVis = useVisible();

  // Scroll fraction for code window: 0→1 as the code section scrolls through viewport
  const [codeScrollFraction, setCodeScrollFraction] = useState(0);
  useEffect(() => {
    const update = () => {
      const el = codeSecRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight;
      // Start typing when top hits bottom of viewport, finish when bottom hits top
      const progress = (vh - rect.top) / (vh + rect.height);
      setCodeScrollFraction(Math.max(0, Math.min(1, progress)));
    };
    window.addEventListener('scroll', update, { passive: true });
    update();
    return () => window.removeEventListener('scroll', update);
  }, []);

  return (
    <div className="min-h-screen bg-surface-950 text-surface-100 overflow-x-hidden">
      <style>{`
        @keyframes fadeInUp {
          from { opacity: 0; transform: translateY(6px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        @keyframes slideInLeft {
          from { opacity: 0; transform: translateX(-60px); }
          to   { opacity: 1; transform: translateX(0); }
        }
        @keyframes slideInRight {
          from { opacity: 0; transform: translateX(60px); }
          to   { opacity: 1; transform: translateX(0); }
        }
        @keyframes popIn {
          0%   { opacity: 0; transform: scale(0.8) translateY(20px); }
          70%  { transform: scale(1.03) translateY(-2px); }
          100% { opacity: 1; transform: scale(1) translateY(0); }
        }
        @keyframes glowPulse {
          0%, 100% { opacity: 0.4; transform: scale(1); }
          50%       { opacity: 0.7; transform: scale(1.08); }
        }
        @keyframes cursorBlink {
          0%, 100% { opacity: 1; }
          50%       { opacity: 0; }
        }
        .cursor-blink { animation: cursorBlink 0.9s step-end infinite; }
      `}</style>

      {/* ── Nav ─────────────────────────────────────────────── */}
      <nav className="fixed top-0 inset-x-0 z-50 flex items-center justify-between px-8 py-4 bg-surface-950/80 backdrop-blur-md border-b border-surface-800/40">
        <img src={maintainaLogo} alt="Maintaina" className="h-8 w-auto object-contain" />
        <div className="flex items-center gap-3">
          <a href="#how-it-works" className="text-sm text-surface-500 hover:text-surface-300 transition-colors hidden sm:block">
            How it works
          </a>
          <Link
            to="/login"
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium transition-all"
          >
            Access Portal <ArrowRight size={14} />
          </Link>
        </div>
      </nav>

      {/* ── Hero ────────────────────────────────────────────── */}
      <section className="relative min-h-screen flex flex-col items-center justify-center pt-20 pb-24 px-6 text-center overflow-hidden">
        {/* Parallax background orbs */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{ transform: `translateY(${scrollY * 0.3}px)` }}
        >
          <div style={{ animation: 'glowPulse 6s ease-in-out infinite' }} className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[700px] h-[500px] bg-brand-600/10 rounded-full blur-[100px]" />
          <div style={{ animation: 'glowPulse 8s ease-in-out infinite 2s' }} className="absolute top-1/3 left-1/4 w-96 h-96 bg-purple-600/8 rounded-full blur-[80px]" />
          <div style={{ animation: 'glowPulse 7s ease-in-out infinite 4s' }} className="absolute top-1/3 right-1/4 w-96 h-96 bg-brand-400/8 rounded-full blur-[80px]" />
        </div>

        {/* Content */}
        <div className="relative max-w-3xl mx-auto" style={{ animation: 'fadeInUp 0.9s ease both' }}>
          {/* Logo centred big */}
          <div className="mb-10" style={{ animation: 'popIn 0.8s ease both' }}>
            <img src={maintainaLogo} alt="Maintaina" className="h-24 w-auto object-contain mx-auto" />
          </div>

          {/* Typewriter headline */}
          <h1 className="text-5xl md:text-6xl font-bold text-surface-50 leading-tight mb-4">
            Website maintenance
            <br />
            <span className="bg-gradient-to-r from-brand-400 to-purple-400 bg-clip-text text-transparent inline-block min-w-[2ch]">
              {typed}
              <span className="cursor-blink text-brand-400">|</span>
            </span>
          </h1>

          <p className="text-base text-surface-400 max-w-xl mx-auto mb-10 leading-relaxed">
            Professional website maintenance with full transparency. You raise issues, approve work before it starts, and never get surprised by a bill.
          </p>

          <div className="flex items-center justify-center gap-4 flex-wrap">
            <Link
              to="/login"
              className="flex items-center gap-2 px-7 py-3.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-semibold transition-all text-sm shadow-lg shadow-brand-600/25"
            >
              Client Portal <ArrowRight size={16} />
            </Link>
            <a
              href="#how-it-works"
              className="px-7 py-3.5 rounded-xl border border-surface-700 text-surface-400 hover:text-surface-200 hover:border-surface-600 font-medium transition-all text-sm"
            >
              How it works
            </a>
          </div>
        </div>

        {/* Scroll indicator */}
        <div className="absolute bottom-10 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 opacity-40" style={{ animation: 'fadeInUp 1.2s ease both 0.8s' }}>
          <div className="w-px h-12 bg-gradient-to-b from-transparent to-surface-500" />
          <span className="text-xs text-surface-600 tracking-widest uppercase">Scroll</span>
        </div>
      </section>

      {/* ── Pillars bar (sticky feel) ────────────────────────── */}
      <section className="border-y border-surface-800/40 py-10 bg-surface-950/90 backdrop-blur-sm">
        <div
          ref={pillsVis.ref as React.RefObject<HTMLDivElement>}
          className="max-w-5xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-8 px-6"
        >
          {[
            { value: 'Realtime', label: 'See every update the moment it happens — no waiting for email replies.', delay: 0 },
            { value: 'Affordable', label: 'Every quote has a hard cap. You know the maximum cost before work starts.', delay: 100 },
            { value: 'Worry Free', label: 'Report an issue and we handle the rest. No technical knowledge needed.', delay: 200 },
            { value: 'User-Friendly', label: 'Describe problems in plain English. We work out the rest.', delay: 300 },
          ].map((s) => (
            <div
              key={s.value}
              className="text-center"
              style={{
                opacity: pillsVis.visible ? 1 : 0,
                transform: pillsVis.visible ? 'translateY(0)' : 'translateY(30px)',
                transition: `opacity 0.55s ease ${s.delay}ms, transform 0.55s ease ${s.delay}ms`,
              }}
            >
              <p className="text-xl font-bold text-brand-400 mb-1">{s.value}</p>
              <p className="text-xs text-surface-500">{s.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Feature cards ───────────────────────────────────── */}
      <section className="py-28 px-6 relative overflow-hidden">
        <div
          className="absolute inset-0 pointer-events-none"
          style={{ transform: `translateY(${(scrollY - 800) * 0.15}px)` }}
        >
          <div className="absolute -left-32 top-0 w-96 h-96 bg-purple-600/5 rounded-full blur-[80px]" />
          <div className="absolute -right-32 bottom-0 w-96 h-96 bg-brand-600/5 rounded-full blur-[80px]" />
        </div>
        <div className="max-w-5xl mx-auto">
          <div
            ref={featVis.ref as React.RefObject<HTMLDivElement>}
            className="text-center mb-16"
            style={{
              opacity: featVis.visible ? 1 : 0,
              transform: featVis.visible ? 'translateY(0)' : 'translateY(30px)',
              transition: 'opacity 0.7s ease, transform 0.7s ease',
            }}
          >
            <h2 className="text-3xl font-bold text-surface-100 mb-3">What you get as a client</h2>
            <p className="text-surface-500 max-w-xl mx-auto text-sm leading-relaxed">
              Your own portal, full visibility, and a clear process from issue to resolution — every time.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            <PillCard visible={featVis.visible} delay={0}   icon={<Zap size={18}/>}          title="Your own portal"        desc="Log in to see every open job, message your team, review quotes and pay invoices — all in one place." />
            <PillCard visible={featVis.visible} delay={80}  icon={<Lock size={18}/>}          title="No surprise bills"      desc="Before we start any billable work, you get a maximum-price quote. Accept it or don't — your call." />
            <PillCard visible={featVis.visible} delay={160} icon={<CheckCircle size={18}/>}   title="You stay in control"    desc="Nothing moves forward without your approval. Every decision is yours — we just make it easy." />
            <PillCard visible={featVis.visible} delay={240} icon={<Shield size={18}/>}        title="Your data is private"   desc="Your portal is completely isolated. No other client can see your jobs, invoices or history." />
            <PillCard visible={featVis.visible} delay={320} icon={<Users size={18}/>}         title="Plain English, always"  desc="Just tell us what's wrong. You don't need to know how websites work — that's our job." />
            <PillCard visible={featVis.visible} delay={400} icon={<ArrowRight size={18}/>}    title="Fast response times"    desc="Issues are triaged by priority. Critical problems get treated as critical — not added to a queue." />
          </div>
        </div>
      </section>

      {/* ── How it works + code window ──────────────────────── */}
      <section id="how-it-works" className="py-28 px-6 border-t border-surface-800/30 relative overflow-hidden">
        <div
          className="absolute inset-0 pointer-events-none"
          style={{ transform: `translateY(${(scrollY - 1600) * 0.1}px)` }}
        >
          <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-brand-600/4 rounded-full blur-[100px]" />
        </div>

        <div className="max-w-5xl mx-auto grid md:grid-cols-2 gap-16 items-start">
          {/* Steps */}
          <div ref={stepsVis.ref as React.RefObject<HTMLDivElement>}>
            <div
              style={{
                opacity: stepsVis.visible ? 1 : 0,
                transform: stepsVis.visible ? 'translateY(0)' : 'translateY(24px)',
                transition: 'opacity 0.6s ease, transform 0.6s ease',
              }}
              className="mb-10"
            >
              <h2 className="text-3xl font-bold text-surface-100 mb-3">How it works</h2>
              <p className="text-surface-500 text-sm leading-relaxed">Simple from your side. Rigorous behind the scenes.</p>
            </div>
            <StepRow visible={stepsVis.visible} delay={100} num="01" title="You report the issue" desc="Describe what's wrong in plain English via your portal. That's all — no forms, no technical detail required." />
            <StepRow visible={stepsVis.visible} delay={200} num="02" title="We review and respond" desc="We assess the problem, classify it, and either start work immediately (for covered issues) or send you a quote." />
            <StepRow visible={stepsVis.visible} delay={300} num="03" title="You approve the quote" desc="For any billable work, you receive a capped quote. The final cost will never exceed what you agreed to." />
            <StepRow visible={stepsVis.visible} delay={400} num="04" title="Done. Invoiced fairly." last desc="Work is completed and you receive an invoice — always at or below the quoted amount. No hidden extras." />
          </div>

          {/* Code window — driven by scroll */}
          <div ref={codeSecRef}>
            <CodeWindow scrollFraction={codeScrollFraction} />
          </div>
        </div>
      </section>

      {/* ── Quote protection callout ─────────────────────────── */}
      <section className="py-20 px-6">
        <div className="max-w-3xl mx-auto">
          <div
            ref={quoteVis.ref as React.RefObject<HTMLDivElement>}
            style={{
              opacity: quoteVis.visible ? 1 : 0,
              transform: quoteVis.visible ? 'scale(1) translateY(0)' : 'scale(0.94) translateY(30px)',
              transition: 'opacity 0.7s ease, transform 0.7s ease',
            }}
            className="relative rounded-3xl overflow-hidden p-12 text-center"
          >
            <div className="absolute inset-0 bg-gradient-to-br from-brand-600/15 via-purple-600/8 to-transparent" />
            <div className="absolute inset-0 border border-brand-600/20 rounded-3xl" />
            <div className="relative">
              <p className="text-xs text-brand-400 font-semibold uppercase tracking-widest mb-4">Our guarantee to you</p>
              <blockquote className="text-2xl font-semibold text-surface-100 mb-4 leading-snug">
                "You will never pay more than
                <br />
                <span className="text-brand-400">the amount you agreed to."</span>
              </blockquote>
              <p className="text-sm text-surface-500">
                Every quote is a hard cap — enforced by the system, not a pinky promise.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ── Enquiry ──────────────────────────────────────────── */}
      <section className="py-20 px-6 border-t border-surface-800/30">
        <div
          ref={enquiryVis.ref as React.RefObject<HTMLDivElement>}
          className="max-w-2xl mx-auto text-center"
          style={{
            opacity: enquiryVis.visible ? 1 : 0,
            transform: enquiryVis.visible ? 'translateY(0)' : 'translateY(30px)',
            transition: 'opacity 0.7s ease, transform 0.7s ease',
          }}
        >
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-brand-600/10 text-brand-400 mb-5">
            <Mail size={22} />
          </div>
          <h2 className="text-2xl font-bold text-surface-100 mb-3">Interested in getting your site maintained?</h2>
          <p className="text-surface-500 text-sm mb-7 leading-relaxed">
            We take on a small number of clients to keep our service quality high. Drop us a message and we'll get back to you.
          </p>
          <a
            href="mailto:hello@maintaina.co.uk?subject=Enquiry%20%E2%80%94%20Maintaina"
            className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl bg-surface-800 hover:bg-surface-700 border border-surface-700 hover:border-surface-600 text-surface-200 font-medium transition-all text-sm"
          >
            <Mail size={15} /> Enquire via email
          </a>
        </div>
      </section>

      {/* ── CTA ─────────────────────────────────────────────── */}
      <section
        ref={ctaVis.ref as React.RefObject<HTMLDivElement>}
        className="py-28 px-6 border-t border-surface-800/30 text-center relative overflow-hidden"
      >
        <div
          className="absolute inset-0 pointer-events-none"
          style={{ transform: `translateY(${(scrollY - 3200) * 0.2}px)` }}
        >
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[300px] bg-brand-600/8 rounded-full blur-[80px]" />
        </div>
        <div
          className="relative max-w-xl mx-auto"
          style={{
            opacity: ctaVis.visible ? 1 : 0,
            transform: ctaVis.visible ? 'translateY(0)' : 'translateY(40px)',
            transition: 'opacity 0.8s ease, transform 0.8s ease',
          }}
        >
          <h2 className="text-4xl font-bold text-surface-100 mb-4">Already a client?</h2>
          <p className="text-surface-500 text-sm mb-10 leading-relaxed">
            Sign in to your portal to report issues, track progress, review quotes and pay invoices.
          </p>
          <Link
            to="/login"
            className="inline-flex items-center gap-2 px-10 py-4 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-semibold transition-all text-sm shadow-xl shadow-brand-600/25"
          >
            Sign in <ArrowRight size={16} />
          </Link>
          <div className="flex items-center justify-center gap-6 mt-10 text-xs text-surface-600 flex-wrap">
            <span className="flex items-center gap-1.5"><CheckCircle size={11} className="text-green-500" /> Invitation only</span>
            <span className="flex items-center gap-1.5"><CheckCircle size={11} className="text-green-500" /> Data fully isolated</span>
            <span className="flex items-center gap-1.5"><CheckCircle size={11} className="text-green-500" /> Realtime updates</span>
          </div>
        </div>
      </section>

      {/* ── Footer ──────────────────────────────────────────── */}
      <footer className="py-8 px-8 border-t border-surface-800/30">
        <div className="flex items-center justify-between max-w-6xl mx-auto">
          <img src={maintainaLogo} alt="Maintaina" className="h-6 w-auto object-contain" />
          <p className="text-xs text-surface-700">Private system — access by invitation only</p>
        </div>
      </footer>
    </div>
  );
}
