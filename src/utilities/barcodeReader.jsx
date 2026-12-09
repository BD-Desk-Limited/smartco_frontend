'use client';
/*
  Reading barcodes with the device camera. Chrome, Edge and Android have a barcode reader built in
  (BarcodeDetector); elsewhere (iPhone / Safari, Firefox) the same reader comes from the
  barcode-detector package, loaded only when needed (it fetches its decoder the first time).
*/
export const cameraAvailable = () =>
  typeof window !== 'undefined' &&
  Boolean(navigator.mediaDevices?.getUserMedia);

let detectorClass = null;
export const loadBarcodeDetector = async () => {
  if (detectorClass) return detectorClass;
  if (typeof window !== 'undefined' && 'BarcodeDetector' in window) {
    detectorClass = window.BarcodeDetector;
  } else {
    const { BarcodeDetector } = await import('barcode-detector/ponyfill');
    detectorClass = BarcodeDetector;
  }
  return detectorClass;
};
