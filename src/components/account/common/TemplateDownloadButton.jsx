'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { downloadUploadTemplate } from '@/utilities/uploadTemplates';

// "Download Template" for the bulk uploads: the template is made from the company's own lists
// (src/utilities/uploadTemplates.jsx). kind: branches | users | materials. onDone runs after the
// download starts.
const TemplateDownloadButton = ({ kind, onDone }) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const download = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    const result = await downloadUploadTemplate(kind);
    setBusy(false);
    if (result.error) return setError(result.error);
    onDone?.();
  };

  return (
    <div className="flex flex-col items-center gap-1">
      <button
        type="button"
        onClick={download}
        disabled={busy}
        className="bg-brand-blue text-text-white rounded-md px-5 py-2 flex flex-row justify-center items-center gap-2 hover:bg-blue-shadow5 disabled:opacity-60"
      >
        <Image src="/assets/download.png" width={15} height={15} alt="" />
        {busy ? 'Making your template…' : 'Download Template'}
      </button>
      {error && (
        <p role="alert" className="text-error text-xs text-center max-w-60">
          {error}
        </p>
      )}
    </div>
  );
};

export default TemplateDownloadButton;
