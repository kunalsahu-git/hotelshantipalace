import { forwardRef } from 'react';

/**
 * Spam trap: invisible and unreachable for people (and assistive tech), tempting to bots.
 * The server field is still called `website`; only the DOM name is unrelated so autofill ignores it.
 */
export const Honeypot = forwardRef<HTMLInputElement>(function Honeypot(_props, ref) {
  return (
    <input
      ref={ref}
      type="text"
      name="company_site"
      id="company_site"
      tabIndex={-1}
      autoComplete="off"
      aria-hidden="true"
      className="absolute -left-[9999px] h-0 w-0 opacity-0"
    />
  );
});
