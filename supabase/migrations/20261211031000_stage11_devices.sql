BEGIN;

CREATE SCHEMA stage11_private;

REVOKE ALL ON SCHEMA stage11_private
FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE stage11_private.devices (
    device_id text PRIMARY KEY
        CHECK (device_id ~ '^[0-9a-f]{64}$'),

    owner_id uuid NOT NULL,
    public_key text NOT NULL,

    status text NOT NULL DEFAULT 'pending'
        CHECK (status IN (
            'pending', 'approved', 'revoked'
        )),

    requested_at timestamptz NOT NULL DEFAULT now(),
    approved_at timestamptz,
    expires_at timestamptz NOT NULL
        DEFAULT (now() + interval '8 hours')
);

CREATE TABLE stage11_private.used_nonces (
    device_id text NOT NULL
        REFERENCES stage11_private.devices(device_id),

    nonce uuid NOT NULL,
    used_at timestamptz NOT NULL DEFAULT now(),

    PRIMARY KEY (device_id, nonce)
);

ALTER TABLE stage11_private.devices
ENABLE ROW LEVEL SECURITY;

ALTER TABLE stage11_private.used_nonces
ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE
    stage11_private.devices,
    stage11_private.used_nonces
FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION public.stage11_request_device(
    p_owner_id uuid,
    p_public_key text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
    fingerprint text;
    d stage11_private.devices%ROWTYPE;
BEGIN
    IF p_owner_id IS NULL
       OR p_public_key IS NULL
       OR p_public_key !~ '^[A-Za-z0-9_-]{100,200}$'
    THEN
        RAISE EXCEPTION 'INVALID_DEVICE_REQUEST';
    END IF;

    fingerprint := encode(
        sha256(convert_to(p_public_key, 'UTF8')),
        'hex'
    );

    INSERT INTO stage11_private.devices (
        device_id,
        owner_id,
        public_key
    )
    VALUES (
        fingerprint,
        p_owner_id,
        p_public_key
    )
    ON CONFLICT (device_id) DO NOTHING;

    SELECT *
    INTO d
    FROM stage11_private.devices
    WHERE device_id = fingerprint
      AND owner_id = p_owner_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'DEVICE_DENIED'
            USING ERRCODE = '42501';
    END IF;

    RETURN jsonb_build_object(
        'deviceId', d.device_id,
        'status',
            CASE
                WHEN d.expires_at <= now()
                THEN 'expired'
                ELSE d.status
            END,
        'expiresAt', d.expires_at
    );
END;
$$;

CREATE FUNCTION public.stage11_lookup_device(
    p_owner_id uuid,
    p_device_id text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
    d stage11_private.devices%ROWTYPE;
BEGIN
    SELECT *
    INTO d
    FROM stage11_private.devices
    WHERE device_id = p_device_id
      AND owner_id = p_owner_id;

    IF NOT FOUND THEN
        RETURN NULL;
    END IF;

    RETURN jsonb_build_object(
        'deviceId', d.device_id,
        'publicKey', d.public_key,
        'status',
            CASE
                WHEN d.expires_at <= now()
                THEN 'expired'
                ELSE d.status
            END,
        'expiresAt', d.expires_at
    );
END;
$$;

CREATE FUNCTION public.stage11_consume_nonce(
    p_owner_id uuid,
    p_device_id text,
    p_nonce uuid,
    p_signed_at timestamptz
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
BEGIN
    IF p_nonce IS NULL
       OR p_signed_at IS NULL
       OR abs(extract(
           epoch FROM (clock_timestamp() - p_signed_at)
       )) > 60
    THEN
        RETURN false;
    END IF;

    PERFORM 1
    FROM stage11_private.devices
    WHERE device_id = p_device_id
      AND owner_id = p_owner_id
      AND status = 'approved'
      AND approved_at IS NOT NULL
      AND expires_at > clock_timestamp()
    FOR SHARE;

    IF NOT FOUND THEN
        RETURN false;
    END IF;

    INSERT INTO stage11_private.used_nonces (
        device_id,
        nonce
    )
    VALUES (
        p_device_id,
        p_nonce
    )
    ON CONFLICT DO NOTHING;

    RETURN FOUND;
END;
$$;

REVOKE ALL ON FUNCTION
    public.stage11_request_device(uuid, text),
    public.stage11_lookup_device(uuid, text),
    public.stage11_consume_nonce(uuid, text, uuid, timestamptz)
FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION
    public.stage11_request_device(uuid, text),
    public.stage11_lookup_device(uuid, text),
    public.stage11_consume_nonce(uuid, text, uuid, timestamptz)
TO service_role;

COMMIT;
