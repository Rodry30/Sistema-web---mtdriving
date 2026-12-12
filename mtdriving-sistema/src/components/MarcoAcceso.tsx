import type { ReactNode } from 'react';
import Marca from './Marca';

export default function MarcoAcceso({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto grid min-h-dvh max-w-[1440px] gap-8 p-4 sm:p-7 lg:grid-cols-[1.1fr_1fr] lg:gap-14 lg:p-8">
      <div className="access-photo flex min-h-52 items-end rounded-2xl px-6 py-6 text-white sm:min-h-64 sm:p-10 lg:min-h-full lg:p-12">
        <p className="max-w-[12ch] text-[clamp(1.85rem,4.3vw,3.75rem)] font-[460] leading-[1.02] tracking-[-0.045em]">Escuela de manejo de motocicletas</p>
      </div>
      <section className="mx-auto flex w-full max-w-[440px] flex-col justify-center px-2 pb-8 sm:px-0 lg:py-12">
        <div className="mb-7"><Marca /></div>
        {children}
      </section>
    </main>
  );
}

