import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import type { PolicyContent } from '@/lib/policies/types';

// Shared layout for the text policy pages (Terms of Service, Shipping & Delivery), styled like the Return Policy.
export default function PolicyPage({ content }: { content: PolicyContent }) {
  return (
    <div className="min-h-screen bg-cream">
      <Navbar />

      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <p className="text-sm uppercase tracking-[0.3em] text-espresso/50 mb-3">Policies</p>
        <h1 className="font-display font-black text-4xl sm:text-5xl text-espresso mb-4 leading-tight">
          {content.title}
        </h1>
        {content.head.map((line, i) => (
          <p key={i} className="text-espresso/60 text-sm mb-1">{line}</p>
        ))}

        <div className="mt-8">
          {content.sections.map((section, i) => (
            <div key={i} className="pt-10 mt-10 border-t border-stone-200 first:pt-0 first:mt-0 first:border-0">
              {section.title && (
                <h2 className="font-display font-black text-xl sm:text-2xl text-espresso mb-4">{section.title}</h2>
              )}
              <div className="space-y-4 text-espresso/70 leading-relaxed text-sm">
                {section.blocks.map((b, j) =>
                  b.type === 'p' ? (
                    <p key={j}>{b.text}</p>
                  ) : (
                    <ul key={j} className="list-disc pl-5 space-y-1.5">
                      {b.items.map((item, k) => (
                        <li key={k}>{item}</li>
                      ))}
                    </ul>
                  )
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-12 pt-8 border-t border-stone-200 text-center space-y-1 text-sm text-espresso/60">
          {content.closing.map((line, i) => (
            <p key={i}>{line}</p>
          ))}
        </div>
      </div>

      <Footer />
    </div>
  );
}
