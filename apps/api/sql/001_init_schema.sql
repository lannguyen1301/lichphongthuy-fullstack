-- ============================================================================
-- apps/api/sql/001_init_schema.sql
-- Khởi tạo Schema PostgreSQL 18 cho Lịch Phong Thủy Full-stack (v2)
-- Đồng bộ 1:1 với docs/database.dbml (5 Enums, 8 Tables, Indexes & Triggers)
-- ============================================================================

-- 1. ENUMS (Idempotent)
DO $$ BEGIN
    CREATE TYPE user_role AS ENUM ('user', 'admin');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE gender_type AS ENUM ('male', 'female');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE element_type AS ENUM ('wood', 'fire', 'earth', 'metal', 'water');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE feature_type AS ENUM ('sim', 'kymon', 'phitinh', 'bazi', 'tuvi', 'iching');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE ai_role AS ENUM ('system', 'user', 'assistant', 'tool');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- 2. TRIGGER FUNCTION TỰ ĐỘNG CẬP NHẬT updated_at
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 3. BẢNG users
CREATE TABLE IF NOT EXISTS users (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    email varchar(255) UNIQUE NOT NULL CONSTRAINT chk_users_email_lower CHECK (email = lower(email)),
    password_hash varchar(255) NOT NULL,
    full_name varchar(120) NOT NULL,
    avatar_url text,
    role user_role NOT NULL DEFAULT 'user',
    is_verified boolean NOT NULL DEFAULT false,
    theme_element element_type NOT NULL DEFAULT 'earth',
    birth_date date,
    birth_hour_known boolean NOT NULL DEFAULT false,
    birth_hour_key varchar(20),
    gender gender_type,
    vegan_schedule jsonb,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_users_updated_at ON users;
CREATE TRIGGER trg_users_updated_at
BEFORE UPDATE ON users
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

-- 4. BẢNG refresh_tokens (hỗ trợ Rotation & phát hiện Reuse bất thường)
CREATE TABLE IF NOT EXISTS refresh_tokens (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash varchar(255) UNIQUE NOT NULL,
    replaced_by_token_hash varchar(255),
    user_agent text,
    ip_address varchar(64),
    is_revoked boolean NOT NULL DEFAULT false,
    revoked_at timestamptz,
    expires_at timestamptz NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user_id ON refresh_tokens(user_id);
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_expires_at ON refresh_tokens(expires_at);

-- 5. BẢNG email_verifications
CREATE TABLE IF NOT EXISTS email_verifications (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash varchar(255) UNIQUE NOT NULL,
    purpose varchar(40) NOT NULL DEFAULT 'verify_email',
    expires_at timestamptz NOT NULL,
    used_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_email_verifications_user_id ON email_verifications(user_id);

-- 6. BẢNG family_members
CREATE TABLE IF NOT EXISTS family_members (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    full_name varchar(120) NOT NULL,
    relation varchar(60) NOT NULL,
    birth_date date NOT NULL,
    birth_hour_known boolean NOT NULL DEFAULT false,
    birth_hour_key varchar(20),
    gender gender_type NOT NULL,
    note text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_family_members_user_id ON family_members(user_id);

DROP TRIGGER IF EXISTS trg_family_members_updated_at ON family_members;
CREATE TRIGGER trg_family_members_updated_at
BEFORE UPDATE ON family_members
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

-- 7. BẢNG saved_readings
CREATE TABLE IF NOT EXISTS saved_readings (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    feature feature_type NOT NULL,
    title varchar(180) NOT NULL,
    input_payload jsonb NOT NULL,
    result_snapshot jsonb NOT NULL,
    is_pinned boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_saved_readings_user_feature_created
    ON saved_readings(user_id, feature, created_at);

-- 8. BẢNG ai_sessions
CREATE TABLE IF NOT EXISTS ai_sessions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid REFERENCES users(id) ON DELETE SET NULL,
    feature feature_type NOT NULL,
    title varchar(200) NOT NULL,
    context_snapshot jsonb NOT NULL,
    provider varchar(40) NOT NULL,
    model_name varchar(80) NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ai_sessions_user_created
    ON ai_sessions(user_id, created_at);

DROP TRIGGER IF EXISTS trg_ai_sessions_updated_at ON ai_sessions;
CREATE TRIGGER trg_ai_sessions_updated_at
BEFORE UPDATE ON ai_sessions
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

-- 9. BẢNG ai_messages
CREATE TABLE IF NOT EXISTS ai_messages (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id uuid NOT NULL REFERENCES ai_sessions(id) ON DELETE CASCADE,
    role ai_role NOT NULL,
    content text NOT NULL,
    prompt_tokens int DEFAULT 0,
    completion_tokens int DEFAULT 0,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ai_messages_session_created
    ON ai_messages(session_id, created_at);

-- 10. BẢNG ai_response_cache
CREATE TABLE IF NOT EXISTS ai_response_cache (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    feature feature_type NOT NULL,
    input_hash varchar(64) UNIQUE NOT NULL,
    response_text text NOT NULL,
    model_name varchar(80) NOT NULL,
    hit_count int NOT NULL DEFAULT 1,
    expires_at timestamptz NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ai_response_cache_expires_at
    ON ai_response_cache(expires_at);
