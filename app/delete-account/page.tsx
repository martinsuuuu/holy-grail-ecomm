import Link from 'next/link';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';

export const metadata = {
  title: 'Delete your account | Holy Grail PH',
  description: 'How to delete your Holy Grail PH account and what happens to your data.',
};

export default function DeleteAccountPage() {
  return (
    <div className="min-h-screen bg-cream">
      <Navbar />

      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <p className="text-sm uppercase tracking-[0.3em] text-espresso/50 mb-3">Policies</p>
        <h1 className="font-display font-black text-4xl sm:text-5xl text-espresso mb-8 leading-tight">
          Delete your account
        </h1>

        <div className="space-y-8 text-espresso/70 leading-relaxed text-sm">
          <p>
            You can delete your <strong className="text-espresso">Holy Grail PH</strong> account at any time, in the
            app or on the website.
          </p>

          <section className="space-y-3">
            <h2 className="font-display font-black text-2xl text-espresso">Delete it yourself</h2>
            <ol className="list-decimal pl-5 space-y-1.5">
              <li>Open the Holy Grail PH app (or holygrail.ph) and sign in.</li>
              <li>Go to <strong className="text-espresso">Account</strong>.</li>
              <li>Scroll to the bottom and tap <strong className="text-espresso">Delete my account</strong>.</li>
              <li>Enter your password to confirm.</li>
            </ol>
          </section>

          <section className="space-y-3">
            <h2 className="font-display font-black text-2xl text-espresso">Can&apos;t sign in?</h2>
            <p>
              Email{' '}
              <a href="mailto:support@holygrail.ph?subject=Delete%20my%20account" className="underline text-espresso">
                support@holygrail.ph
              </a>{' '}
              from the email address on your account with the subject &ldquo;Delete my account&rdquo;. We will verify it&apos;s
              you and delete the account within 30 days.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-display font-black text-2xl text-espresso">What gets deleted</h2>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>Your name, email address, phone number, saved addresses and birthdate</li>
              <li>Your wishlist and notifications</li>
              <li>Your push notification device tokens</li>
              <li>Your login. You won&apos;t be able to sign in again.</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="font-display font-black text-2xl text-espresso">What we keep</h2>
            <p>
              Order and payment records are kept without your personal details, as needed for our accounting, tax and
              legal obligations. Deletion can&apos;t be undone.
            </p>
          </section>

          <p>
            See our <Link href="/privacy" className="underline text-espresso">Privacy Policy</Link> for more on how we
            handle your data.
          </p>
        </div>
      </div>

      <Footer />
    </div>
  );
}
