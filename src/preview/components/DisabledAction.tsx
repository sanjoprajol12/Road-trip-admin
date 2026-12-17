import { useId } from 'react';
import { Button } from '../../components/Button';
import { p } from '../text';

/** An action the finished screen will have: visible, disabled, and saying which stage brings it. */
export function DisabledAction({
  label,
  stage,
  variant = 'secondary',
}: {
  label: string;
  stage: string;
  variant?: 'primary' | 'secondary' | 'danger';
}) {
  const id = useId();
  return (
    <span className="inline-flex flex-col gap-1">
      <Button variant={variant} disabled aria-describedby={id}>
        {label}
      </Button>
      <span id={id} className="text-xs text-muted">
        {p.disabled(stage)}
      </span>
    </span>
  );
}
