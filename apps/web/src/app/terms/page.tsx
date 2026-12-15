import { Legal } from '@/components/site/Legal';

export const metadata = { title: 'Terms' };

export default function Page() {
  return <Legal title="Terms of service" sections={[
    ['The service', 'FitNStyle is online software for running a tailor shop. You get a 14-day free trial, after which a paid plan is needed to keep adding records.'],
    ['Plans and payment', 'Plans are paid in advance, monthly or yearly, through JazzCash or Easypaisa. Prices are shown in Pakistani rupees. A plan renews only when you pay again.'],
    ['When a plan ends', 'Your data is kept and stays readable. Adding and changing records resumes when you choose a plan.'],
    ['Your responsibilities', 'Keep your password private, only invite people you trust, and only store information you are allowed to keep about your customers.'],
    ['Availability', 'We work to keep FitNStyle available at all times and back up data daily, but we cannot promise the service will never be interrupted.'],
    ['Changes', 'We may update these terms. We will tell you inside the app before any change to prices or to how your data is used.'],
  ]} />;
}
