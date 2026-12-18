import PolicyPage from '@/components/PolicyPage';
import { TERMS } from '@/lib/policies/terms';

export const metadata = { title: 'Terms of Service | Holy Grail' };

export default function TermsPage() {
  return <PolicyPage content={TERMS} />;
}
