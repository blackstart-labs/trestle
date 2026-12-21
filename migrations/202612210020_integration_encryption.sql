-- Existing plaintext credentials remain valid while the operator enables
-- encryption. The larger bound accommodates a versioned AES-GCM envelope for
-- the existing 512-byte plaintext maximum, including nonce/tag and base64.
ALTER TABLE project_integrations DROP CONSTRAINT project_integrations_secret_check;
ALTER TABLE project_integrations ADD CONSTRAINT project_integrations_secret_check
  CHECK (length(secret) BETWEEN 1 AND CASE WHEN starts_with(secret, 'trestle:enc:') THEN 1024 ELSE 512 END);
