import type { Metadata } from 'next';
import { RegisterForm } from '../AuthForms';

export const metadata: Metadata = { title: 'Create account' };

export default function RegisterPage() {
  return (
    <>
      <h1 className="text-xl font-semibold">Create your account</h1>
      <p className="mt-1 mb-6 text-sm text-slate-600">
        Plan realistic study time around your real life.
      </p>
      <RegisterForm />
    </>
  );
}
