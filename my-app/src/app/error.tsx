"use client";

import React, { useEffect } from 'react';
import Link from 'next/link';
import { RefreshCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Ballu } from '@/components/mascot/ballu';
import { useLanguage } from '@/components/language-provider';
import { ReportProblemLink } from '@/components/report-problem';
import { reportCrash } from '@/lib/report-problem';
import { t } from '@/lib/i18n';

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const { locale } = useLanguage();

  useEffect(() => reportCrash(error), [error]);

  return (
    <div className="min-h-dvh flex items-center justify-center p-6 bg-background text-primary">
      <div className="max-w-md w-full text-center space-y-6">
        <div className="mx-auto w-20 h-20 flex items-center justify-center">
          <Ballu emotion="confused-frustrated" size={80} />
        </div>
        <div className="space-y-2">
          <h2 className="text-3xl font-bold tracking-tight">{t('common.error', locale)}</h2>
          <p className="text-secondary">
            {t('error.unexpected', locale)}
          </p>
        </div>
        <div className="flex flex-col gap-3">
          <Button 
            onClick={() => reset()} 
            variant="default"
            className="w-full"
          >
            <RefreshCcw size={18} /> {t('common.retry', locale)}
          </Button>
          <Link 
            href="/" 
            className="text-sm text-secondary hover:underline"
          >
            {t('error.return_home', locale)}
          </Link>
          <ReportProblemLink className="justify-center text-secondary" />
        </div>
        {process.env.NODE_ENV === 'development' && (
          <div className="p-4 rounded-xl bg-surface/10 border border-border text-left font-mono text-xs overflow-auto max-h-40">
            <p className="text-primary-red font-bold mb-2">{t('error.details', locale)}</p>
            <p className="whitespace-pre-wrap">{error.message}</p>
            {error.digest && <p className="mt-2 opacity-50">{t('error.digest', locale)} {error.digest}</p>}
          </div>
        )}
      </div>
    </div>
  );
}
