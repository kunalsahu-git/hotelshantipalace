'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import { Button } from '@/components/ui/button';
import {
  Form,
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { EnquiryFormSchema, type EnquiryFormData } from '@/lib/schemas';
import { loadFirestore, preloadFirestore } from '@/firebase/lazy-firestore';
import { useToast } from '@/hooks/use-toast';
import { Send } from 'lucide-react';

export function EnquiryForm() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();

  const form = useForm<EnquiryFormData>({
    resolver: zodResolver(EnquiryFormSchema),
    defaultValues: {
      name: '',
      phone: '',
      email: '',
      message: '',
    },
  });

  const onSubmit = async (data: EnquiryFormData) => {
    setIsSubmitting(true);
    try {
      // Firebase is loaded on demand so it never weighs down the page itself.
      const { firestore, addDoc, collection, serverTimestamp } = await loadFirestore();
      await addDoc(collection(firestore, 'enquiries'), {
        ...data,
        status: 'new',
        submittedAt: serverTimestamp(),
      });
      toast({
        title: 'Enquiry Sent!',
        description: "Thank you for your message. We'll get back to you shortly.",
      });
      form.reset();
    } catch {
      toast({
        variant: 'destructive',
        title: 'Could not send your enquiry',
        description: 'Something went wrong. Please try again, or call us directly.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Form {...form}>
      <form onFocus={preloadFirestore} onSubmit={form.handleSubmit(onSubmit)} className="space-y-8 h-full flex flex-col">
        <div>
          <h2 className="text-2xl font-bold">Send us a Message</h2>
          <p className="text-muted-foreground">Fill out the form and we&apos;ll be in touch.</p>
        </div>
        
        <div className="space-y-6 flex-grow">
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Full Name</FormLabel>
                <FormControl>
                  <Input placeholder="Your Name" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
           <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Email</FormLabel>
                <FormControl>
                  <Input type="email" placeholder="your.email@example.com" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="phone"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Phone Number (Optional)</FormLabel>
                <FormControl>
                  <Input placeholder="Your Phone Number" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="message"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Message</FormLabel>
                <FormControl>
                  <Textarea
                    placeholder="Tell us what you'd like to know..."
                    className="resize-none"
                    rows={5}
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="flex justify-end mt-auto">
          <Button type="submit" size="lg" disabled={isSubmitting}>
             {isSubmitting ? 'Sending...' : 'Send Enquiry'}
            <Send className="ml-2 h-5 w-5" />
          </Button>
        </div>
      </form>
    </Form>
  );
}
