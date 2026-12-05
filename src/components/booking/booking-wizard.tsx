'use client';

import { useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useForm, FormProvider } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import { BookingProgress } from './booking-progress';
import { Step1Details } from './step-1-details';
import { Step2RoomSelection } from './step-2-room-selection';
import { Step3Review } from './step-3-review';
import type { RoomCategory } from '@/lib/types';
import { createBookingFormSchema, type BookingFormData } from '@/lib/schemas';
import { MAX_ROOMS_PER_BOOKING, parseDayParam, parseIntParam, type Pricing } from '@/lib/format';

const STEP_FIELDS: Record<1 | 2, (keyof BookingFormData)[]> = {
  1: ['guestName', 'guestEmail', 'guestPhone', 'numberOfGuests', 'numberOfRooms', 'specialRequests'],
  2: ['checkIn', 'checkOut', 'categoryId'],
};

export function BookingWizard({ allRooms, pricing }: { allRooms: RoomCategory[]; pricing: Pricing }) {
  const searchParams = useSearchParams();
  const [currentStep, setCurrentStep] = useState(1);
  // The fully validated (trimmed, coerced) form data that step 3 shows and submits.
  const [validated, setValidated] = useState<BookingFormData | null>(null);

  const schema = useMemo(() => createBookingFormSchema(allRooms), [allRooms]);

  const methods = useForm<BookingFormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      checkIn: parseDayParam(searchParams.get('checkin')),
      checkOut: parseDayParam(searchParams.get('checkout')),
      numberOfGuests: parseIntParam(searchParams.get('guests'), 1, 30, 2),
      numberOfRooms: parseIntParam(searchParams.get('rooms'), 1, MAX_ROOMS_PER_BOOKING, 1),
      categoryId: allRooms.find((r) => r.id === searchParams.get('roomType'))?.id,
      guestName: '',
      guestEmail: '',
      guestPhone: '',
      specialRequests: '',
    },
  });

  const nextStep = async () => {
    if (currentStep === 3) return;
    const isStepValid = await methods.trigger(STEP_FIELDS[currentStep as 1 | 2]);
    if (!isStepValid) return;

    if (currentStep === 2) {
      // Validate everything once more and keep the parsed result for the review step.
      const parsed = schema.safeParse(methods.getValues());
      if (!parsed.success) {
        let goTo: 1 | 2 = 2;
        for (const issue of parsed.error.issues) {
          const name = issue.path[0] as keyof BookingFormData | undefined;
          if (!name) continue;
          methods.setError(name, { type: 'validate', message: issue.message });
          if (STEP_FIELDS[1].includes(name)) goTo = 1;
        }
        setCurrentStep(goTo);
        window.scrollTo(0, 0);
        return;
      }
      setValidated(parsed.data);
    }

    setCurrentStep((prev) => prev + 1);
    window.scrollTo(0, 0);
  };
  const prevStep = () => {
    setCurrentStep((prev) => prev - 1);
    window.scrollTo(0, 0);
  };

  return (
    <FormProvider {...methods}>
      <div className="space-y-8">
        <BookingProgress currentStep={currentStep} />
        <div className="rounded-lg border bg-card text-card-foreground shadow-sm p-6 md:p-8">
            {currentStep === 1 && <Step1Details nextStep={nextStep} allRooms={allRooms} />}
            {currentStep === 2 && <Step2RoomSelection prevStep={prevStep} nextStep={nextStep} allRooms={allRooms} pricing={pricing} />}
            {currentStep === 3 && <Step3Review prevStep={prevStep} allRooms={allRooms} data={validated} pricing={pricing} />}
        </div>
      </div>
    </FormProvider>
  );
}
