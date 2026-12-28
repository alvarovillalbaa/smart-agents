ALTER TABLE agents DROP CONSTRAINT agents_provider_check;
ALTER TABLE agents ADD CONSTRAINT agents_provider_check
  CHECK (provider IN ('hermes', 'openclaw', 'claude', 'codex'));
