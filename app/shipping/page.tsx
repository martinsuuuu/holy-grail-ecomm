import PolicyPage from '@/components/PolicyPage';
import { SHIPPING } from '@/lib/policies/shipping';

export const metadata = { title: 'Shipping & Delivery | Holy Grail' };

export default function ShippingPage() {
  return <PolicyPage content={SHIPPING} />;
}
