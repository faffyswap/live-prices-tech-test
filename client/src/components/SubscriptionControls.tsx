import type { ConnectionStatus } from '../hooks/usePriceStream'

type SubscriptionControlsProps = {
  status: ConnectionStatus
  disabled: boolean
  onSubscribe: () => void
  onUnsubscribe: () => void
}

/** Renders the subscribe/unsubscribe buttons with state-specific disabling. */
export function SubscriptionControls({
  status,
  disabled,
  onSubscribe,
  onUnsubscribe,
}: SubscriptionControlsProps) {
  const subscribeDisabled =
    disabled ||
    status === 'connecting' ||
    status === 'subscribed' ||
    status === 'reconnecting' ||
    status === 'stopping'
  const unsubscribeDisabled =
    disabled ||
    status === 'unsubscribed' ||
    status === 'stopping' ||
    status === 'error'

  return (
    <div className="controls" aria-label="Live price controls">
      <button
        type="button"
        className="button button-primary"
        onClick={onSubscribe}
        disabled={subscribeDisabled}
      >
        Subscribe
      </button>
      <button
        type="button"
        className="button button-secondary"
        onClick={onUnsubscribe}
        disabled={unsubscribeDisabled}
      >
        Unsubscribe
      </button>
    </div>
  )
}
