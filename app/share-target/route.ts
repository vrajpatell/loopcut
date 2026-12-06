import {shareFallback,relativeRedirect} from '../../lib/share';
// Normally the service worker answers share-target POSTs so shared files stay
// on the device. This route only runs before the worker is active.
export const POST=shareFallback;
export function GET(){return relativeRedirect('/')}
