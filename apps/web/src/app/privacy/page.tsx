import { Legal } from '@/components/site/Legal';

export const metadata = { title: 'Privacy' };

export default function Page() {
  return <Legal title="Privacy policy" sections={[
    ['What we collect', 'Your account email and name, your shop details, and the business records you enter: customers, measurements, orders, payments, karigar and expense entries.'],
    ['How we use it', 'Only to run FitNStyle for your shop: showing your records, printing slips, sending the WhatsApp messages you choose to send, and billing your plan. We do not sell your data or show you ads.'],
    ['Who can see it', 'Only the people you invite to your shop. Our team may access your shop only to give support you ask for or to keep the service secure.'],
    ['Customer order tracking', 'The QR code on a slip opens a page that shows the order number, status, delivery date, items and balance, and the customer\'s first name. It never shows measurements, phone numbers or other orders.'],
    ['Payments', 'Subscription payments are handled by JazzCash and Easypaisa. We never see or store your card, wallet PIN or bank details.'],
    ['Your control', 'You can download a full backup at any time from Settings. To close your account and delete your data, message us on WhatsApp from the shop phone number.'],
  ]} />;
}
