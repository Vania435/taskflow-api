-- Додаткове завдання 2: обмеження частоти спроб входу.
-- key_hash = SHA-256 від пари "email + IP".
CREATE TABLE login_attempts (
  key_hash TEXT PRIMARY KEY,
  attempts INTEGER NOT NULL,
  reset_at INTEGER NOT NULL
);

CREATE INDEX idx_login_attempts_reset ON login_attempts(reset_at);
