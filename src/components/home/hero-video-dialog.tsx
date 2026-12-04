'use client';

import { Play } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';

export function HeroVideoDialog() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="link" className="text-white text-lg font-semibold">
          <Play className="mr-2 h-5 w-5 fill-white" />
          Watch video
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-4xl w-full p-0 border-0 bg-black/80 backdrop-blur-sm">
        <DialogHeader className="sr-only">
          <DialogTitle>Hotel Promotional Video</DialogTitle>
          <DialogDescription>A short video showcasing the hotel&apos;s amenities and atmosphere.</DialogDescription>
        </DialogHeader>
        <div className="aspect-video">
          <iframe
            className="w-full h-full"
            src="https://www.youtube-nocookie.com/embed/uSJy222xhpw?autoplay=1&rel=0"
            title="YouTube video player"
            loading="lazy"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
