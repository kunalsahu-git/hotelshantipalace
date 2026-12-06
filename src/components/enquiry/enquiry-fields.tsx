'use client';

import type { ReactNode } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

/** A labelled field used by the event and group-booking forms. */
export function Field({ label, htmlFor, hint, children }: { label: string; htmlFor: string; hint?: string; children: ReactNode }) {
  return (
    <div className="space-y-2">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

/** Name, phone and email: the same three fields on every enquiry form. */
export function ContactFields({ values, onChange }: { values: { name: string; phone: string; email: string }; onChange: (k: 'name' | 'phone' | 'email', v: string) => void }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <Field label="Your name" htmlFor="enq-name">
        <Input id="enq-name" required minLength={2} maxLength={100} autoComplete="name" value={values.name} onChange={(e) => onChange('name', e.target.value)} />
      </Field>
      <Field label="Phone number" htmlFor="enq-phone" hint="We'll call to talk it through.">
        <Input id="enq-phone" type="tel" required minLength={10} maxLength={20} autoComplete="tel" value={values.phone} onChange={(e) => onChange('phone', e.target.value)} />
      </Field>
      <div className="sm:col-span-2">
        <Field label="Email" htmlFor="enq-email">
          <Input id="enq-email" type="email" required maxLength={200} autoComplete="email" value={values.email} onChange={(e) => onChange('email', e.target.value)} />
        </Field>
      </div>
    </div>
  );
}
