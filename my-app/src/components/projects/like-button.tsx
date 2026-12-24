"use client";

import React, { useState, useEffect, useRef } from 'react';
import { Heart } from 'lucide-react';
import { useAuthUser } from "@/components/auth-user-provider";
import { cn } from '@/lib/utils';
import { RoseSpinner } from '@/components/ui/rose-loader';
import { logger } from '@/lib/logger';
import { toast } from 'sonner';
import { APP_CREDENTIALS, appUrl } from '@/lib/app-origin';

interface LikeButtonProps {
  projectId: string;
  initialLikes?: number;
}

export default function LikeButton({ projectId, initialLikes = 0 }: LikeButtonProps) {
  const [likes, setLikes] = useState(initialLikes);
  const [isLiked, setIsLiked] = useState(false);
  const [loading, setLoading] = useState(true);
  const { user } = useAuthUser();
  // A status answer that arrives after a click is older than the click.
  const toggledRef = useRef(false);

  useEffect(() => {
    if (!user?.sub) {
      setLoading(false);
      return;
    }
    const checkLikeStatus = async () => {
      try {
        const res = await fetch(appUrl(`/api/projects/like?project_id=${encodeURIComponent(projectId)}`), {
          credentials: APP_CREDENTIALS,
        });
        if (res.ok) {
          const liked = ((await res.json()) as { liked?: boolean }).liked === true;
          if (!toggledRef.current) setIsLiked(liked);
        }
      } catch (e) {
        logger.error('Error checking like status', e);
      } finally {
        setLoading(false);
      }
    };
    toggledRef.current = false;
    checkLikeStatus();
  }, [projectId, user?.sub]);

  const handleToggle = async () => {
    // ponytail: optimistic UI — update state immediately, revert on failure
    toggledRef.current = true;
    const prevLiked = isLiked;
    const prevCount = likes;
    setIsLiked(!prevLiked);
    setLikes(prevLiked ? prevCount - 1 : prevCount + 1);

    try {
      // POST /api/projects/like (on the app origin from the static site).
      const res = await fetch(appUrl('/api/projects/like'), {
        method: 'POST',
        credentials: APP_CREDENTIALS,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ project_id: projectId }),
      });
      if (!res.ok) {
        throw new Error(res.status === 401 ? 'Sign in to like projects' : 'Failed to like project');
      }
      toast.success(prevLiked ? 'Removed like' : 'Project liked!');
    } catch (error: unknown) {
      // revert optimistic update
      setIsLiked(prevLiked);
      setLikes(prevCount);
      toast.error(error instanceof Error ? error.message : 'Failed to like project');
    }
  };

  if (loading) return <div className="flex justify-center"><RoseSpinner size="sm" /></div>;

  return (
    <button 
      onClick={handleToggle}
      className={cn(
        "group flex items-center gap-1.5 px-3 py-1.5 rounded-full transition-all duration-300 border",
        isLiked 
          ? "bg-primary-red/10 border-primary-red/50 text-primary-red" 
          : "bg-surface-hover border-border text-muted-foreground hover:bg-surface-hover hover:text-primary"
      )}
    >
      <Heart className={cn(
        "w-4 h-4 transition-transform group-active:scale-125",
        isLiked && "fill-current"
      )} />
      <span className="text-xs font-bold">{likes}</span>
    </button>
  );
}
