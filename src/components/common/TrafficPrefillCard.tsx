import React from 'react';
import { Sparkles } from 'lucide-react';
import type { Shipment } from '../../types/shipment';
import { STRINGS } from '../../constants/strings';

export interface TrafficPrefillCardProps {
  shipments: Shipment[];
  selectedDo?: string | null;
  onSelectShipment: (shipment: Shipment) => void;
  className?: string;
  defaultCarrierText?: string;
}

export const TrafficPrefillCard: React.FC<TrafficPrefillCardProps> = ({
  shipments,
  selectedDo,
  onSelectShipment,
  className = '',
  defaultCarrierText,
}) => {
  if (!shipments || shipments.length === 0) return null;

  return (
    <div className={`erp-card-subtle space-y-2 ${className}`}>
      <div className="flex items-center justify-between">
        <label className="erp-label flex items-center gap-1.5 font-bold" style={{ color: 'var(--brand-orange-text)' }}>
          <Sparkles className="w-3.5 h-3.5 text-[#ff6600]" />
          {STRINGS.common.autofillFromShipment}
        </label>
        {selectedDo && (
          <span className="text-[10px] erp-badge-emerald px-2 py-0.5">
            DO: {selectedDo}
          </span>
        )}
      </div>
      <select
        value={shipments.find((s) => s.do_number === selectedDo)?.id || ''}
        onChange={(e) => {
          const ship = shipments.find((s) => s.id === e.target.value);
          if (ship) onSelectShipment(ship);
        }}
        className="erp-select font-mono text-xs"
      >
        <option value="">{STRINGS.common.selectShipmentPlaceholder}</option>
        {shipments.map((s) => (
          <option key={s.id} value={s.id}>
            DO: {s.do_number} — {s.carrier || defaultCarrierText || STRINGS.common.transportAir} ({s.origin || '--'} ➔ {s.destination || '--'}) [{STRINGS.common.client}: {s.consignee || s.exporter || '--'}]
          </option>
        ))}
      </select>
    </div>
  );
};

export default TrafficPrefillCard;
