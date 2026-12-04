CREATE TABLE cors_allowed_origins (
    id          BIGSERIAL PRIMARY KEY,
    origin      VARCHAR(512) NOT NULL UNIQUE,
    enabled     BOOLEAN     NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO cors_allowed_origins (origin, enabled) VALUES
    ('http://localhost:5173',   TRUE),
    ('http://127.0.0.1:5173',   TRUE),
    ('http://localhost:5174',   TRUE),
    ('http://127.0.0.1:5174',   TRUE);
