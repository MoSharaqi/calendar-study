import { redirect } from 'next/navigation';

/** Everyone lands on the dashboard (the proxy gives new visitors a guest session). */
export default function Home() {
  redirect('/dashboard');
}
