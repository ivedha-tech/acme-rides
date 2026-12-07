import type { FareEstimate } from '../api/types';
import { formatMoney } from '../lib/fare';

export function FareSummary({ fare }: { fare: FareEstimate }) {
  return (
    <dl className="fare" aria-label="Fare estimate">
      <div className="fare__total">
        <dt>Estimated fare</dt>
        <dd>{formatMoney(fare.amount, fare.currency)}</dd>
      </div>
      <div>
        <dt>Distance</dt>
        <dd>{fare.distanceKm.toFixed(1)} km</dd>
      </div>
      <div>
        <dt>Time</dt>
        <dd>about {fare.durationMin} min</dd>
      </div>
      {fare.surgeMultiplier > 1 && (
        <div>
          <dt>Demand</dt>
          <dd>{fare.surgeMultiplier}× pricing</dd>
        </div>
      )}
      {fare.promoCode !== undefined && (
        <div>
          <dt>Promo {fare.promoCode}</dt>
          <dd>−{formatMoney(fare.discount ?? 0, fare.currency)}</dd>
        </div>
      )}
    </dl>
  );
}
