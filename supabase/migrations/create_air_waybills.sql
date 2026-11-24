-- =============================================================================
-- CREACIÓN DE TABLA: air_waybills (Guías Aéreas IATA Master & HAWBs)
-- Basado fielmente en:
--   - src/types/awb.ts
--   - src/services/awbService.ts
--   - src/pages/AwbCreatePage.tsx & AwbListPage.tsx
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Crear tabla air_waybills
CREATE TABLE IF NOT EXISTS public.air_waybills (
  -- Identificadores principales (soporta UUID nativo o string awb-timestamp del frontend)
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  do_number text,
  airline_code text NOT NULL DEFAULT '729',
  awb_number text NOT NULL UNIQUE,
  full_awb_number text,
  airline_name text NOT NULL DEFAULT 'Tampa Cargo S.A.S',
  
  -- Ciclo de vida operativo vs estado lógico de auditoría (Regla #3)
  estado text NOT NULL DEFAULT 'emitida' CHECK (estado IN ('borrador', 'emitida', 'anulada')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),

  -- 1. Shipper (Remitente Master)
  shipper_name text,
  shipper_nit text,
  shipper_address text,
  shipper_phone text,
  shipper_city_country text,
  shipper_email text,
  shipper_account_no text,

  -- 2. Consignee (Destinatario Master)
  consignee_name text,
  consignee_tax_id text,
  consignee_address text,
  consignee_phone text,
  consignee_city_country text,
  consignee_email text,
  consignee_account_no text,

  -- 3. Issuing Carrier's Agent (Agente IATA Emisor)
  agent_name text,
  agent_nit text,
  agent_city_country text,
  agent_iata_code text,
  agent_account_no text,

  -- 4. Routing & Flight (Itinerario y Vuelo)
  origin_city text,
  origin_airport_code text DEFAULT 'BOG',
  dest_airport_code text,
  first_carrier_acronym text,
  to_2nd text,
  by_2nd text,
  to_3rd text,
  by_3rd text,
  dest_city text,
  flight_number text,
  flight_date date,

  -- 5. Conditions & Accounting (Condiciones de Pago y Manejo)
  currency text DEFAULT 'USD',
  chgs_code text,
  wt_val_payment text DEFAULT 'PPD' CHECK (wt_val_payment IN ('PPD', 'COLL') OR wt_val_payment IS NULL),
  other_payment text DEFAULT 'PPD' CHECK (other_payment IN ('PPD', 'COLL') OR other_payment IS NULL),
  declared_value_carriage text DEFAULT 'N.V.D.',
  declared_value_customs text DEFAULT 'N.C.V.',
  amount_insurance text DEFAULT 'N.I.L.',
  handling_information text,
  trm numeric(10,2) DEFAULT 0,
  accounting_information text,

  -- 6. Rating & Cargo Details (Almacena el desglose de tarifas, bultos y dimensiones volumétricas)
  cargo jsonb NOT NULL DEFAULT '{}'::jsonb,

  -- 7. Other Charges Breakdown & Totals (Liquidación IATA)
  other_charges_line1 text,
  other_charges_line2 text,
  other_charges_line3 text,
  due_agent_prepaid numeric(14,2) DEFAULT 0,
  due_agent_collect numeric(14,2) DEFAULT 0,
  due_carrier_prepaid numeric(14,2) DEFAULT 0,
  due_carrier_collect numeric(14,2) DEFAULT 0,
  valuation_charge_prepaid numeric(14,2) DEFAULT 0,
  valuation_charge_collect numeric(14,2) DEFAULT 0,
  tax_prepaid numeric(14,2) DEFAULT 0,
  tax_collect numeric(14,2) DEFAULT 0,
  total_prepaid numeric(14,2) DEFAULT 0,
  total_collect numeric(14,2) DEFAULT 0,

  -- 8. Signatures & Certifications (Firmas y Ejecución)
  shipper_certification text,
  executed_date date DEFAULT CURRENT_DATE,
  executed_place text DEFAULT 'Bogota, Colombia',
  carrier_signature text DEFAULT 'INGELOX S.A.S.',

  -- 9. Associated HAWBs (Guías Hijas asociadas)
  hawbs jsonb NOT NULL DEFAULT '[]'::jsonb,

  -- Auditoría
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  created_by uuid DEFAULT auth.uid() REFERENCES auth.users(id),
  updated_by uuid REFERENCES auth.users(id)
);

-- 2. Índices de rendimiento
CREATE INDEX IF NOT EXISTS idx_air_waybills_awb_number ON public.air_waybills(awb_number);
CREATE INDEX IF NOT EXISTS idx_air_waybills_do_number ON public.air_waybills(do_number);
CREATE INDEX IF NOT EXISTS idx_air_waybills_status ON public.air_waybills(status);
CREATE INDEX IF NOT EXISTS idx_air_waybills_estado ON public.air_waybills(estado);
CREATE INDEX IF NOT EXISTS idx_air_waybills_created_at ON public.air_waybills(created_at DESC);

-- 3. Trigger inteligente de auditoría y compatibilidad de estado
CREATE OR REPLACE FUNCTION public.handle_air_waybill_status_and_audit()
RETURNS TRIGGER AS $$
BEGIN
  -- Si el payload envió el estado de ciclo de vida ('borrador', 'emitida', 'anulada') en la columna status
  IF NEW.status IN ('borrador', 'emitida', 'anulada') THEN
    NEW.estado := NEW.status;
    NEW.status := 'active';
  END IF;

  -- Asegurar que status solo sea 'active' o 'inactive'
  IF NEW.status IS NULL OR NEW.status NOT IN ('active', 'inactive') THEN
    NEW.status := 'active';
  END IF;

  -- Timestamp y usuario de auditoría
  NEW.updated_at := now();
  IF auth.uid() IS NOT NULL THEN
    NEW.updated_by := auth.uid();
    IF TG_OP = 'INSERT' AND NEW.created_by IS NULL THEN
      NEW.created_by := auth.uid();
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_air_waybills_audit ON public.air_waybills;
CREATE TRIGGER trg_air_waybills_audit
BEFORE INSERT OR UPDATE ON public.air_waybills
FOR EACH ROW EXECUTE FUNCTION public.handle_air_waybill_status_and_audit();

-- 4. Habilitar Seguridad RLS
ALTER TABLE public.air_waybills ENABLE ROW LEVEL SECURITY;

-- 5. Políticas RLS (Exclusivo para operadores internos activos de Ingelox)
DROP POLICY IF EXISTS "Operadores internos gestionan guias aereas" ON public.air_waybills;
CREATE POLICY "Operadores internos gestionan guias aereas"
ON public.air_waybills
FOR ALL 
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE id = auth.uid() 
      AND is_internal = true 
      AND (status IS NULL OR status = 'active')
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE id = auth.uid() 
      AND is_internal = true 
      AND (status IS NULL OR status = 'active')
  )
);
