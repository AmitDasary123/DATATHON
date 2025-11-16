import React from 'react';
// Optional: if framer-motion is installed, this will work; otherwise, fallback to div
let motion;
try {
  // eslint-disable-next-line import/no-extraneous-dependencies
  // @ts-ignore
  motion = require('framer-motion').motion;
} catch {
  motion = new Proxy({}, { get: () => (props) => <div {...props} /> });
}

const colors = {
  bg: '#0b1624',
  card: '#0f2033',
  ink: '#e8f0f7',
  mint: '#2dd4bf',
  accent: '#60a5fa'
};

const Section = ({ children, className = '' }) => (
  <section className={`max-w-6xl mx-auto px-5 md:px-8 ${className}`}>{children}</section>
);

export default function Portfolio() {
  return (
    <div className="min-h-screen" style={{ background: colors.bg, color: colors.ink }}>
      {/* Header */}
      <header className="sticky top-0 z-50" style={{ background: 'rgba(11,22,36,0.7)', backdropFilter: 'blur(10px)' }}>
        <Section className="py-5 flex items-center justify-between">
          <a href="/" className="font-semibold tracking-wide hover:opacity-90 transition">MedTech Studio</a>
          <nav className="flex items-center gap-6 text-sm">
            <a href="#work" className="hover:text-white opacity-80 transition">Work</a>
            <a href="#about" className="hover:text-white opacity-80 transition">About</a>
            <a href="#contact" className="hover:text-white opacity-80 transition">Contact</a>
          </nav>
        </Section>
      </header>

      {/* Hero */}
      <Section className="pt-20 md:pt-28 pb-16">
        {React.createElement(motion.div, {
          initial: { opacity: 0, y: 20 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.6 }
        },
          <div className="grid md:grid-cols-2 gap-10 items-center">
            <div>
              <h1 className="text-4xl md:text-6xl font-extrabold leading-tight" style={{ letterSpacing: '-0.02em' }}>
                Premium medical/tech dashboards.
                <br />
                Built for clarity.
              </h1>
              <p className="mt-4 text-base md:text-lg opacity-80">
                I design and develop futuristic interfaces for healthcare and biotech:
                clean, explainable, and delightful to use.
              </p>
              <div className="mt-8 flex gap-3">
                <a href="#work" className="px-5 py-3 rounded-xl font-semibold"
                  style={{ background: colors.mint, color: '#06231f' }}>
                  See Work
                </a>
                <a href="#contact" className="px-5 py-3 rounded-xl font-semibold border"
                  style={{ borderColor: 'rgba(232,240,247,0.2)' }}>
                  Get in Touch
                </a>
              </div>
            </div>
            <div className="relative">
              <div className="absolute -inset-4 rounded-3xl blur-3xl" style={{ background: 'linear-gradient(90deg,#2dd4bf22,#60a5fa22)' }} />
              <div className="relative p-6 rounded-3xl shadow-lg" style={{ background: colors.card, border: '1px solid rgba(232,240,247,0.08)' }}>
                <div className="grid grid-cols-3 gap-3">
                  {[...Array(6)].map((_, i) => (
                    <div key={i} className="h-24 rounded-xl" style={{ background: '#0c1b2c' }}>
                      <div className="h-full w-full rounded-xl transition-transform duration-300 hover:scale-[1.03]"
                        style={{ background: 'linear-gradient(135deg,#15324d,#0d2135)' }} />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </Section>

      {/* Work */}
      <Section id="work" className="py-14 md:py-20">
        {React.createElement(motion.div, {
          initial: { opacity: 0, y: 12 },
          whileInView: { opacity: 1, y: 0 },
          viewport: { once: true, margin: '-10% 0px -10% 0px' },
          transition: { duration: 0.5 }
        },
          <div className="flex items-end justify-between mb-8">
            <h2 className="text-2xl md:text-3xl font-bold">Selected Work</h2>
            <span className="text-sm opacity-70">Dashboards · Portals · Data Viz</span>
          </div>
        )}
        <div className="grid md:grid-cols-3 gap-6">
          {[
            { t: 'Patient Risk Portal', d: 'Explainable risk scoring with NEWS2, tailored actions.' },
            { t: 'Clinical Ops Dashboard', d: 'Resources, throughput and acuity metrics in real-time.' },
            { t: 'Genomics Lab Console', d: 'Sample tracking with QC at scale.' }
          ].map((card) =>
            React.createElement(motion.a, {
              key: card.t,
              href: '#',
              initial: { opacity: 0, y: 16 },
              whileInView: { opacity: 1, y: 0 },
              whileHover: { y: -4, scale: 1.01 },
              viewport: { once: true, amount: 0.4 },
              transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] },
              className: 'block p-5 rounded-2xl border transition-shadow hover:shadow-lg',
              style: { borderColor: 'rgba(232,240,247,0.08)', background: colors.card }
            },
              <>
                <div className="h-36 mb-4 rounded-xl" style={{ background: 'linear-gradient(135deg,#15324d,#0d2135)' }} />
                <h3 className="font-semibold">{card.t}</h3>
                <p className="text-sm opacity-80 mt-1">{card.d}</p>
              </>
            )
          )}
        </div>
      </Section>

      {/* About */}
      <Section id="about" className="py-14 md:py-20">
        <div className="grid md:grid-cols-2 gap-10 items-center">
          {React.createElement(motion.div, {
            initial: { opacity: 0, x: -10 },
            whileInView: { opacity: 1, x: 0 },
            viewport: { once: true },
            transition: { duration: 0.5 }
          },
            <div>
              <h2 className="text-2xl md:text-3xl font-bold mb-3">About</h2>
              <p className="opacity-80 leading-relaxed">
                With a background in data products, I craft premium interfaces that merge
                medical rigor with intuitive flows. I believe in explainability, safety,
                and beautiful design.
              </p>
            </div>
          )}
          {React.createElement(motion.div, {
            initial: { opacity: 0, x: 10 },
            whileInView: { opacity: 1, x: 0 },
            viewport: { once: true },
            transition: { duration: 0.5, delay: 0.1 }
          },
            <div className="p-6 rounded-3xl" style={{ background: colors.card, border: '1px solid rgba(232,240,247,0.08)' }}>
            <ul className="grid grid-cols-2 gap-4 text-sm">
              <li className="opacity-80">React · TypeScript</li>
              <li className="opacity-80">Tailwind · Framer Motion</li>
              <li className="opacity-80">Recharts · D3</li>
              <li className="opacity-80">UX Research · Accessibility</li>
            </ul>
            </div>
          )}
        </div>
      </Section>

      {/* Contact */}
      <Section id="contact" className="py-16 md:py-24">
        {React.createElement(motion.div, {
          initial: { opacity: 0, y: 12 },
          whileInView: { opacity: 1, y: 0 },
          viewport: { once: true, amount: 0.4 },
          transition: { duration: 0.6 }
        },
          <div className="text-center max-w-2xl mx-auto">
          <h2 className="text-3xl md:text-4xl font-extrabold">Let’s build the future of care.</h2>
          <p className="opacity-80 mt-3">
            Available for select collaborations and engagements in med/tech.
          </p>
          <a
            href="mailto:hello@example.com"
            className="inline-block mt-7 px-6 py-3 rounded-xl font-semibold"
            style={{ background: colors.accent, color: '#06111e' }}
          >
            hello@example.com
          </a>
          </div>
        )}
        <div className="py-10 text-center text-xs opacity-60">
          © {new Date().getFullYear()} MedTech Studio. Built with React + Tailwind.
        </div>
      </Section>
    </div>
  );
}


