"use client";

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Calendar, MapPin, FileText, Image as ImageIcon } from 'lucide-react';
import { toast } from 'sonner';
import { createEvent } from '@/lib/actions/events';
import { updateEvent } from '@/lib/actions/event-management';
import { isoToNepalTime } from '@/lib/event-status';
import { useAuthUser } from '@/components/auth-user-provider';

import { RoseSpinner } from '@/components/ui/rose-loader';
import { Button } from '@/components/ui/button';
import { CloudinaryUpload } from '@/components/cloudinary-upload';
import { BANNER_ACCEPT, bannerFileError } from '@/lib/event-banner';
import { SlugField } from '@/components/organizer/slug-field';

export interface EditableEvent {
  id: string;
  title: string;
  description: string | null;
  start_date: string;
  end_date: string;
  location: string | null;
}

/** Creates an event, or edits `event`. Banner, address and publishing have their own controls once it exists. */
export default function EventCreationForm({ event, onSaved }: { event?: EditableEvent; onSaved?: () => void }) {
  const { user } = useAuthUser();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    title: event?.title ?? '',
    description: event?.description ?? '',
    // Nepal time, as typed. The server turns it into the stored time.
    start_date: event ? isoToNepalTime(event.start_date) : '',
    end_date: event ? isoToNepalTime(event.end_date) : '',
    location: event?.location ?? '',
    // The public_id from the banner upload; the server verifies it and stores
    // the delivery URL. bannerPreview is only for showing it here.
    banner_public_id: '',
    is_published: false,
    // Empty means "derive it from the title" -- see SlugField.
    slug: '',
  });

  const [bannerPreview, setBannerPreview] = useState('');
  const [bannerError, setBannerError] = useState<string | null>(null);
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (event) {
        const { title, description, start_date, end_date, location } = formData;
        const saved = await updateEvent(event.id, { title, description, start_date, end_date, location });
        if (!saved.success) throw new Error(saved.error);
        toast.success('Changes saved.');
        onSaved?.();
        return;
      }

      const result = await createEvent(formData);

      if (!result.success) {
        throw new Error(result.error || 'Failed to create event');
      }

      // Surface the slug that was actually assigned. The organizer typed a
      // slug or left it to the title, and a collision may have appended -2 --
      // telling them is cheaper than letting them discover it in a shared link.
      toast.success(
        result.slug
          ? `Event created at /events/${result.slug}`
          : 'Event created successfully!'
      );
      router.push('/dashboard/organizer/events');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to create event';
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bh-card p-8 space-y-8">
      <div className="flex items-center gap-3 mb-6">
        <div className="p-2 rounded-lg bg-accent-teal/10 text-accent-teal">
          <Calendar className="w-6 h-6" />
        </div>
        <h2 className="text-2xl font-black tracking-tight">{event ? 'Edit Event' : 'Create New Event'}</h2>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="md:col-span-2 space-y-2">
          <label htmlFor="event-title" className="text-sm font-bold text-secondary uppercase tracking-wider flex items-center gap-2">
            <FileText className="w-4 h-4" /> Event Title
          </label>
          <input 
            id="event-title"
            required
            className="w-full px-4 py-3 rounded-lg bg-surface-hover border border-border focus:border-bh-red-500 outline-none transition-all"
            value={formData.title}
            onChange={e => setFormData({ ...formData, title: e.target.value })}
            placeholder="e.g. Butwal Winter Hack 2026"
          />
        </div>

        {!event && (
          <div className="md:col-span-2">
            <SlugField
              value={formData.slug}
              onChange={(next) => setFormData({ ...formData, slug: next })}
              fallbackTitle={formData.title}
            />
          </div>
        )}

        <div className="md:col-span-2 space-y-2">
          <label htmlFor="event-description" className="text-sm font-bold text-secondary uppercase tracking-wider">Description</label>
          <textarea 
            id="event-description"
            required
            rows={4}
            className="w-full px-4 py-3 rounded-lg bg-surface-hover border border-border focus:border-bh-red-500 outline-none transition-all resize-none"
            value={formData.description}
            onChange={e => setFormData({ ...formData, description: e.target.value })}
            placeholder="What is this event about? Who is it for?"
          />
        </div>

        <div className="space-y-2">
          <label htmlFor="event-start" className="text-sm font-bold text-secondary uppercase tracking-wider flex items-center gap-2">
            <Calendar className="w-4 h-4" /> Starts (Nepal time)
          </label>
          <input 
            id="event-start"
            required
            type="datetime-local"
            className="w-full px-4 py-3 rounded-lg bg-surface-hover border border-border focus:border-bh-red-500 outline-none transition-all"
            value={formData.start_date}
            onChange={e => setFormData({ ...formData, start_date: e.target.value })}
          />
        </div>

        <div className="space-y-2">
          <label htmlFor="event-end" className="text-sm font-bold text-secondary uppercase tracking-wider flex items-center gap-2">
            <Calendar className="w-4 h-4" /> Ends (Nepal time)
          </label>
          <input 
            id="event-end"
            min={formData.start_date}
            required
            type="datetime-local"
            className="w-full px-4 py-3 rounded-lg bg-surface-hover border border-border focus:border-bh-red-500 outline-none transition-all"
            value={formData.end_date}
            onChange={e => setFormData({ ...formData, end_date: e.target.value })}
          />
        </div>

        <div className="space-y-2">
          <label htmlFor="event-location" className="text-sm font-bold text-secondary uppercase tracking-wider flex items-center gap-2">
            <MapPin className="w-4 h-4" /> Location
          </label>
          <input 
            id="event-location"
            className="w-full px-4 py-3 rounded-lg bg-surface-hover border border-border focus:border-bh-red-500 outline-none transition-all"
            value={formData.location}
            onChange={e => setFormData({ ...formData, location: e.target.value })}
            placeholder="Physical address or 'Virtual'"
          />
        </div>

        {!event && (
          <>
            <div className="space-y-2">
              <label className="text-sm font-bold text-secondary uppercase tracking-wider flex items-center gap-2">
                <ImageIcon className="w-4 h-4" /> Event Banner
              </label>
              <CloudinaryUpload
                onUploadResult={({ url, publicId }) => {
                  setBannerError(null);
                  setBannerPreview(url);
                  setFormData((prev) => ({ ...prev, banner_public_id: publicId }));
                }}
                onUpload={(url) => {
                  // The preview's remove button reports an empty URL.
                  if (url === '') {
                    setBannerPreview('');
                    setFormData((prev) => ({ ...prev, banner_public_id: '' }));
                  }
                }}
                onError={setBannerError}
                label="Upload Banner Image"
                currentImage={bannerPreview || undefined}
                entityType="event_banner"
                uploaderAuth0Id={user?.sub}
                accept={BANNER_ACCEPT}
                validateFile={bannerFileError}
                hint="16:9 · JPG, PNG or WebP · up to 5 MB"
              />
              {bannerError && (
                <p role="alert" className="text-xs font-medium text-status-red">{bannerError}</p>
              )}
            </div>

            <div className="flex items-center gap-3 p-4 rounded-lg bg-surface-hover border border-border">
              <input 
                type="checkbox"
                id="is_published"
                className="w-5 h-5 accent-bh-red-500"
                checked={formData.is_published}
                onChange={e => setFormData({ ...formData, is_published: e.target.checked })}
              />
              <label htmlFor="is_published" className="text-sm font-bold text-primary cursor-pointer">
                Publish event immediately
              </label>
            </div>
          </>
        )}

        <div className="flex items-center justify-end">
          <Button 
            type="submit"
            disabled={loading}
            variant="default"
            className="px-10 py-4"
          >
            {loading && <RoseSpinner size="sm" />}
            {event ? (loading ? 'Saving...' : 'Save changes') : loading ? 'Creating Event...' : 'Create Event'}
          </Button>
        </div>
      </form>
    </div>
  );
}
