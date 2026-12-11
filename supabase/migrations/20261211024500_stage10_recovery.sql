BEGIN;

CREATE SCHEMA IF NOT EXISTS stage10_private;

REVOKE ALL ON SCHEMA stage10_private
FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE IF NOT EXISTS stage10_private.memo_backup (
    id uuid PRIMARY KEY,
    owner_id uuid NOT NULL,
    title text NOT NULL,
    content text NOT NULL,
    created_at timestamptz NOT NULL,
    content_sha256 text NOT NULL,
    row_sha256 text NOT NULL,
    backed_up_at timestamptz NOT NULL DEFAULT now(),

    CHECK (
        id = '8ec6ca59-94b9-4c8a-a308-266accfe879d'::uuid
    ),

    CHECK (content_sha256 ~ '^[0-9a-f]{64}$'),
    CHECK (row_sha256 ~ '^[0-9a-f]{64}$')
);

ALTER TABLE stage10_private.memo_backup
ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE stage10_private.memo_backup
FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE IF NOT EXISTS stage10_private.recovery_audit (
    audit_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    restored_at timestamptz NOT NULL DEFAULT now(),
    memo_id uuid NOT NULL,
    action text NOT NULL,
    content_sha256 text NOT NULL
);

ALTER TABLE stage10_private.recovery_audit
ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE stage10_private.recovery_audit
FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.restore_stage10_memo(
    p_memo_id uuid,
    p_owner_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
    backup_row stage10_private.memo_backup%ROWTYPE;
    restored_row public.training_memos%ROWTYPE;
    verified_hash text;
    verified_row_hash text;
BEGIN
    IF p_memo_id IS DISTINCT FROM
        '8ec6ca59-94b9-4c8a-a308-266accfe879d'::uuid
        OR p_owner_id IS NULL
    THEN
        RAISE EXCEPTION 'RECOVERY_DENIED'
            USING ERRCODE = '42501';
    END IF;

    SELECT *
    INTO backup_row
    FROM stage10_private.memo_backup
    WHERE id = p_memo_id
      AND owner_id = p_owner_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'RECOVERY_DENIED'
            USING ERRCODE = '42501';
    END IF;

    verified_hash := encode(
        sha256(convert_to(
            jsonb_build_array(
                backup_row.title,
                backup_row.content
            )::text,
            'UTF8'
        )), 'hex'
    );

    verified_row_hash := encode(
        sha256(convert_to(
            jsonb_build_array(
                backup_row.id,
                backup_row.owner_id,
                backup_row.title,
                backup_row.content,
                extract(epoch FROM backup_row.created_at)
            )::text,
            'UTF8'
        )), 'hex'
    );

    IF verified_hash IS DISTINCT FROM
        backup_row.content_sha256
        OR verified_row_hash IS DISTINCT FROM
        backup_row.row_sha256
    THEN
        RAISE EXCEPTION 'BACKUP_INTEGRITY_FAILED';
    END IF;

    INSERT INTO public.training_memos AS m (
        id,
        owner_id,
        title,
        content,
        created_at
    )
    VALUES (
        backup_row.id,
        backup_row.owner_id,
        backup_row.title,
        backup_row.content,
        backup_row.created_at
    )
    ON CONFLICT (id) DO UPDATE
    SET
        title = EXCLUDED.title,
        content = EXCLUDED.content,
        created_at = EXCLUDED.created_at
    WHERE m.owner_id = EXCLUDED.owner_id
    RETURNING * INTO restored_row;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'RECOVERY_OWNER_CONFLICT'
            USING ERRCODE = '42501';
    END IF;

    IF restored_row.id IS DISTINCT FROM backup_row.id
        OR restored_row.owner_id IS DISTINCT FROM backup_row.owner_id
        OR restored_row.title IS DISTINCT FROM backup_row.title
        OR restored_row.content IS DISTINCT FROM backup_row.content
        OR restored_row.created_at IS DISTINCT FROM backup_row.created_at
    THEN
        RAISE EXCEPTION 'RESTORE_VERIFICATION_FAILED';
    END IF;

    INSERT INTO stage10_private.recovery_audit (
        memo_id,
        action,
        content_sha256
    )
    VALUES (
        backup_row.id,
        'restore_verified',
        verified_hash
    );

    RETURN jsonb_build_object(
        'id', restored_row.id,
        'restored', true
    );
END;
$$;

REVOKE ALL ON FUNCTION
    public.restore_stage10_memo(uuid, uuid)
FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION
    public.restore_stage10_memo(uuid, uuid)
TO service_role;

COMMIT;
