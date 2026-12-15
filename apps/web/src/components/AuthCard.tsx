'use client';
import Link from 'next/link';
import { LangSwitch } from '@/lib/lang';
import { Logo, Tape } from './ui';

export function AuthCard({ title, children, foot }: { title: string; children: React.ReactNode; foot?: React.ReactNode }) {
  return (
    <div className="auth">
      <div className="auth-top"><Link href="/" className="logo" aria-label="FitNStyle"><Logo /></Link><LangSwitch /></div>
      <div className="auth-card">
        <Tape />
        <div className="auth-in">
          <h1>{title}</h1>
          {children}
        </div>
      </div>
      {foot && <div className="auth-foot">{foot}</div>}
    </div>
  );
}
