// Contract shared by every step of the "new workspace / new folder" wizard.
export interface CreationStepProps {
  /** Undefined when the step was not reached from step 0. */
  onBack?: () => void;
  /** `true` locks closing and going back (a non-idempotent call is running). */
  onBusyChange: (busy: boolean) => void;
  /** Closes the dialog; the dialog itself respects the busy lock. */
  onClose: () => void;
}
