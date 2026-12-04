'use client';

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';

export type Faq = { question: string; answer: string };

export function FaqAccordion({ faqs }: { faqs: Faq[] }) {
  return (
    <Accordion type="single" collapsible defaultValue="item-0" className="w-full space-y-4">
      {faqs.map((faq, index) => (
        <AccordionItem key={index} value={`item-${index}`} className="bg-card rounded-lg px-6 border-b-0 shadow-sm">
          <AccordionTrigger className="text-lg font-semibold text-left hover:no-underline py-6">
            {faq.question}
          </AccordionTrigger>
          <AccordionContent className="text-muted-foreground text-base pt-0 pb-6">
            {faq.answer}
          </AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}
