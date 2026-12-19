'use client';
import React, { useRef, useState, useSyncExternalStore } from 'react';
import {
  FaBarcode,
  FaCamera,
  FaFileDownload,
  FaFileUpload,
  FaPlusCircle,
} from 'react-icons/fa';
import CameraScanner from '@/components/account/common/CameraScanner';
import { cameraAvailable } from '@/utilities/barcodeReader';
import {
  downloadPurchaseTemplate,
  findByBarcode,
  readPurchaseSheet,
} from './purchaseSheet';

/*
  Three quick ways to add purchase items, above the list:
    - scan: a barcode scanner types into the box and presses Enter, or use the camera. The item
      opens with its pack (a box barcode) ready; enter the cost and add it.
    - Excel: a template listing every material; fill the rows bought and upload it. All rows are
      checked first and nothing is added while one has a problem.
    - pick from the list (the old way).
  onScanned(material, pack), onAddItems(items), onPick()
*/
const noop = () => () => {};

const AddItemsBar = ({
  materials,
  destination,
  onScanned,
  onAddItems,
  onPick,
}) => {
  const [code, setCode] = useState('');
  const [status, setStatus] = useState(null); // { error, text }
  const [camera, setCamera] = useState(false);
  const [sheetErrors, setSheetErrors] = useState([]);
  const [reading, setReading] = useState(false);
  const fileRef = useRef(null);
  const canCamera = useSyncExternalStore(noop, cameraAvailable, () => false);

  const handleCode = (raw) => {
    const found = findByBarcode(materials, raw, destination);
    if (!found) {
      setStatus({
        error: true,
        text: `Nothing has the barcode ${String(raw).trim()}. Pick the item from the list, or give the material this barcode in Materials.`,
      });
      return;
    }
    setStatus({
      text: `${found.material.name}${found.pack ? ` (1 × ${found.pack.name})` : ''}: enter the cost.`,
    });
    onScanned(found.material, found.pack);
  };

  const upload = async (file) => {
    if (!file) return;
    setReading(true);
    setSheetErrors([]);
    setStatus(null);
    try {
      const { items, errors } = await readPurchaseSheet(
        file,
        materials,
        destination
      );
      if (errors.length) {
        setSheetErrors(errors);
        return;
      }
      onAddItems(items);
      setStatus({
        text: `${items.length} item${items.length === 1 ? '' : 's'} added from ${file.name}.`,
      });
    } catch (err) {
      console.error(err);
      setSheetErrors([
        'Could not read the file. Upload the template saved as Excel (.xlsx).',
      ]);
    } finally {
      setReading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const button =
    'h-10 px-3 rounded-md border text-sm flex items-center gap-2 whitespace-nowrap';

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (code.trim()) handleCode(code);
            setCode('');
          }}
          className="flex-1 min-w-[12rem] relative"
        >
          <FaBarcode className="absolute left-3 top-1/2 -translate-y-1/2 text-text-gray" />
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\s+/g, ''))}
            placeholder="Scan a barcode to add an item"
            aria-label="Scan a barcode to add an item"
            autoComplete="off"
            spellCheck={false}
            className="w-full h-10 rounded-md border border-gray-border pl-9 pr-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-blue"
          />
        </form>
        {canCamera && (
          <button
            type="button"
            onClick={() => setCamera(true)}
            className={`${button} border-brand-blue text-brand-blue`}
          >
            <FaCamera /> Camera
          </button>
        )}
        <button
          type="button"
          onClick={onPick}
          className={`${button} border-brand-blue bg-brand-blue text-white`}
        >
          <FaPlusCircle /> Pick an item
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-text-gray">Many items?</span>
        <button
          type="button"
          onClick={() => downloadPurchaseTemplate(materials, destination)}
          disabled={!materials?.length}
          className={`${button} h-9 border-gray-border disabled:opacity-50`}
        >
          <FaFileDownload /> Download Excel template
        </button>
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={reading}
          className={`${button} h-9 border-gray-border disabled:opacity-50`}
        >
          <FaFileUpload /> {reading ? 'Checking…' : 'Upload filled template'}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept=".xlsx,.xls,.csv"
          className="hidden"
          onChange={(e) => upload(e.target.files?.[0])}
        />
      </div>

      {status && (
        <p
          role="status"
          className={`text-xs ${status.error ? 'text-error' : 'text-green-700'}`}
        >
          {status.text}
        </p>
      )}
      {sheetErrors.length > 0 && (
        <div
          role="alert"
          className="rounded-md border border-error bg-red-50 p-3 text-sm text-error flex flex-col gap-1"
        >
          <p className="font-semibold">
            Nothing was added. Fix {sheetErrors.length === 1 ? 'this' : 'these'}{' '}
            in the file and upload it again:
          </p>
          <ul className="list-disc pl-5 max-h-48 overflow-y-auto">
            {sheetErrors.slice(0, 50).map((e, i) => (
              <li key={i}>{e}</li>
            ))}
          </ul>
          {sheetErrors.length > 50 && (
            <p>…and {sheetErrors.length - 50} more.</p>
          )}
          <button
            type="button"
            onClick={() => setSheetErrors([])}
            className="self-end text-xs underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {camera && (
        <CameraScanner
          title="Scan an item"
          status={status}
          onDetected={(c) => {
            setCamera(false);
            handleCode(c);
          }}
          onClose={() => setCamera(false)}
        />
      )}
    </div>
  );
};

export default AddItemsBar;
