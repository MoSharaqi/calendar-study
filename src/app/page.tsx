import { redirect } from 'next/navigation';

/** The proxy sends signed-in users to /dashboard and everyone else to /login. */
export default function Home() {
  redirect('/dashboard');
}
