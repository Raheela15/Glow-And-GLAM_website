import { useStore } from '../context/StoreContext';

export function Toast() {
  const { toastMessage } = useStore();

  if (!toastMessage) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 right-5 z-50 rounded-full bg-light-primary text-light-on-primary px-5 py-3 shadow-md font-body text-label-lg"
    >
      {toastMessage}
    </div>
  );
}
