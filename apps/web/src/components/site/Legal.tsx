'use client';
import { SiteFooter, SiteHeader } from './Site';

export function Legal({ title, sections }: { title: string; sections: [string, string][] }) {
  return (
    <div className="site">
      <SiteHeader />
      <main className="s-wrap s-legal" dir="ltr" lang="en">
        <h1>{title}</h1>
        <p className="muted">Last updated: December 2026</p>
        {sections.map(([h, p]) => <section key={h}><h2>{h}</h2><p>{p}</p></section>)}
      </main>
      <SiteFooter />
    </div>
  );
}
