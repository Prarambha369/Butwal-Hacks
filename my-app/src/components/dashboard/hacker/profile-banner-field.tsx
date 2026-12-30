"use client";

import { useState } from "react";
import Image from "next/image";
import { toast } from "sonner";
import { CloudinaryUpload } from "@/components/cloudinary-upload";
import { setProfileBanner } from "@/lib/actions/profile";
import { BANNER_ACCEPT, bannerFileError } from "@/lib/event-banner";
import { cloudinaryUrl } from "@/lib/utils";

/** Upload, replace or remove your profile banner. Saves at once. */
export function ProfileBannerField({ initialUrl }: { initialUrl: string | null }) {
  const [url, setUrl] = useState(initialUrl);

  const save = async (publicId: string | null) => {
    try {
      const result = await setProfileBanner(publicId);
      if (!result.success) return void toast.error(result.error);
      setUrl(result.url);
      toast.success(result.url ? "Banner saved." : "Banner removed.");
    } catch {
      toast.error("Could not save your banner. Please try again.");
    }
  };

  return (
    <div className="space-y-3">
      <h2 className="font-bold text-text-primary">Profile banner</h2>
      <p className="text-sm text-text-muted">A wide picture at the top of your profile. JPG, PNG or WebP, up to 5 MB.</p>
      {url && (
        <div className="relative aspect-[3/1] overflow-hidden rounded-lg border border-border">
          <Image src={cloudinaryUrl(url, 1200)} alt="Your profile banner" fill unoptimized className="object-cover" />
        </div>
      )}
      <CloudinaryUpload
        compact
        entityType="profile_banner"
        label="Upload banner"
        replaceLabel="Replace banner"
        removeLabel="Remove banner"
        currentImage={url ?? undefined}
        accept={BANNER_ACCEPT}
        validateFile={bannerFileError}
        onUploadResult={(result) => void save(result.publicId)}
        onUpload={(next) => next === "" && void save(null)}
        onError={(message) => toast.error(message)}
      />
    </div>
  );
}
